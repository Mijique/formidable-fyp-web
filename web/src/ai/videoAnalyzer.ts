import type { PoseEngine } from './pose';
import type { PoseFrame } from './types';

export class VideoError extends Error {}

export const MAX_VIDEO_SECONDS = 180;

function once(el: HTMLVideoElement, event: string, timeoutMs = 8000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new VideoError('The video took too long to load.'));
    }, timeoutMs);
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new VideoError('This video format is not supported by your browser. Try an MP4 recorded with your phone camera.'));
    };
    const cleanup = () => {
      clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener('error', fail);
    };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener('error', fail, { once: true });
  });
}

/**
 * Runs the pose engine over a recorded video, frame by frame, by seeking (same result every time,
 * so two raters can compare against it). Calls onFrame in time order with a canvas showing that frame.
 */
export async function analyseVideo(
  file: File,
  engine: PoseEngine,
  onFrame: (frame: PoseFrame, canvas: HTMLCanvasElement) => void,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
  sampleFps = 10,
): Promise<void> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await once(video, 'loadeddata');
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) throw new VideoError('Could not read the video length.');
    if (duration > MAX_VIDEO_SECONDS) throw new VideoError('Use a video of one set, shorter than 3 minutes.');

    // Downscale to at most 640 px on the long side: same as the live camera, and much faster.
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: false })!;

    const step = 1 / sampleFps;
    for (let t = 0; t <= duration; t += step) {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      video.currentTime = Math.min(t, duration - 0.001);
      await once(video, 'seeked');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = await engine.detect(canvas, Math.round(t * 1000));
      onFrame(frame, canvas);
      onProgress(Math.min(1, t / duration));
      // Let the page repaint between frames.
      await new Promise((r) => setTimeout(r, 0));
    }
    onProgress(1);
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
