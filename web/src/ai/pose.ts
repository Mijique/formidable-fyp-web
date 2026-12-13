import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import type { PoseFrame } from './types';

export const POSE_MODELS = {
  lite: '/models/pose_landmarker_lite.task',
  full: '/models/pose_landmarker_full.task',
} as const;

let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;

async function create(delegate: 'GPU' | 'CPU', modelPath: string) {
  fileset ??= await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelPath, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

/**
 * MediaPipe Pose Landmarker running on the phone (no server, no cost).
 * Tries the GPU (WebGL) first and falls back to CPU (WASM), also if the GPU fails mid-set.
 */
export class PoseEngine {
  private constructor(private landmarker: PoseLandmarker, public delegate: 'GPU' | 'CPU', private readonly modelPath: string) {}
  private lastTimestamp = -1;

  static async load(modelPath: string = POSE_MODELS.lite): Promise<PoseEngine> {
    try {
      return new PoseEngine(await create('GPU', modelPath), 'GPU', modelPath);
    } catch (e) {
      console.warn('GPU pose engine failed, using CPU', e);
      return new PoseEngine(await create('CPU', modelPath), 'CPU', modelPath);
    }
  }

  /** Detects the pose in the current frame of a <video> or canvas. timestampMs must increase. */
  async detect(source: HTMLVideoElement | HTMLCanvasElement, timestampMs: number): Promise<PoseFrame> {
    // MediaPipe rejects repeated or decreasing timestamps.
    const ts = Math.max(timestampMs, this.lastTimestamp + 1);
    this.lastTimestamp = ts;
    let result: PoseLandmarkerResult;
    try {
      result = this.landmarker.detectForVideo(source, ts);
    } catch (e) {
      if (this.delegate !== 'GPU') throw e;
      console.warn('GPU inference failed, switching to CPU', e);
      this.safeClose();
      this.landmarker = await create('CPU', this.modelPath);
      this.delegate = 'CPU';
      result = this.landmarker.detectForVideo(source, ts);
    }
    const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
    const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
    const pose = result.landmarks[0] ?? [];
    return {
      timestampMs: ts,
      width,
      height,
      points: pose.map((lm) => ({ x: lm.x * width, y: lm.y * height, visibility: lm.visibility ?? 0 })),
      world: result.worldLandmarks[0]?.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z, visibility: lm.visibility ?? 0 })),
    };
  }

  close() {
    this.safeClose();
  }

  private safeClose() {
    try {
      this.landmarker.close();
    } catch {
      // Closing a graph that already failed can throw; nothing else to clean up.
    }
  }
}
