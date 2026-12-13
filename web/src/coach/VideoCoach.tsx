import { useEffect, useRef, useState } from 'react';
import { FileWarning, X } from 'lucide-react';
import { PoseEngine } from '@/ai/pose';
import { FeedbackManager } from '@/ai/feedback';
import { analyseVideo, VideoError } from '@/ai/videoAnalyzer';
import type { CameraPosition } from '@/ai/types';
import type { Exercise, Profile } from '@/lib/api';
import { Button, Card, ProgressBar, Spinner } from '@/components/ui';
import { buildSession, drawSkeleton, outcomeOf, sizeCanvas, type SetOutcome } from './shared';

/** Analyses a recorded set from the gallery with the same AI as Live Coach (silent, no voice). */
export function VideoCoach({
  file,
  exercise,
  camera,
  weight,
  profile,
  onDone,
  onCancel,
}: {
  file: File;
  exercise: Exercise;
  camera: CameraPosition;
  weight: number;
  profile: Profile;
  onDone: (outcome: SetOutcome) => void;
  onCancel: () => void;
}) {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'analysing' | 'error'>('loading');
  const [progress, setProgress] = useState(0);
  const [reps, setReps] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    let engine: PoseEngine | null = null;
    (async () => {
      try {
        engine = await PoseEngine.load();
        if (abort.signal.aborted) return;
        setStatus('analysing');
        // Feedback timing follows the video's own clock, not the wall clock.
        let videoMs = 0;
        const session = buildSession(exercise, camera, { ...profile, voiceOn: false }, new FeedbackManager(null, () => videoMs));
        await analyseVideo(
          file,
          engine,
          (frame, source) => {
            videoMs = frame.timestampMs;
            const state = session.onFrame(frame);
            setReps(state.reps);
            const canvas = previewRef.current;
            if (!canvas) return;
            sizeCanvas(canvas, source.width, source.height);
            const ctx = canvas.getContext('2d')!;
            ctx.drawImage(source, 0, 0);
            drawSkeleton(ctx, frame.points, state.showMistake);
          },
          setProgress,
          abort.signal,
        );
        if (!abort.signal.aborted) onDone({ ...outcomeOf(session, 'VIDEO', exercise, weight), fileName: file.name });
      } catch (e) {
        if (abort.signal.aborted || (e as Error).name === 'AbortError') return;
        console.error(e);
        setError(e instanceof VideoError ? e.message : 'Could not analyse this video. Try another one.');
        setStatus('error');
      }
    })();
    return () => {
      abort.abort();
      engine?.close();
    };
    // Runs once per chosen file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  return (
    <div className="space-y-4">
      <div className="pt-safe flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Analysing video</h1>
          <p className="text-sm text-muted">{exercise.name} · {file.name}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onCancel} aria-label="Cancel">
          <X className="h-5 w-5" />
        </Button>
      </div>

      {status === 'error' ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <FileWarning className="h-10 w-10 text-orange" />
          <p className="font-semibold">{error}</p>
          <Button variant="secondary" onClick={onCancel}>
            Choose another video
          </Button>
        </Card>
      ) : (
        <>
          <div className="relative aspect-[9/16] max-h-[60dvh] w-full overflow-hidden rounded-3xl border border-line bg-surface">
            <canvas ref={previewRef} className="h-full w-full object-contain" />
            {status === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <Spinner className="h-8 w-8" />
                <p className="text-sm font-semibold">Loading AI model…</p>
              </div>
            )}
            <div className="absolute left-3 top-3 rounded-2xl bg-black/60 px-3 py-2 backdrop-blur">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/60">Reps</p>
              <p className="text-3xl font-black tabular-nums text-lime">{reps}</p>
            </div>
          </div>
          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-muted">Checking every frame</span>
              <span className="font-semibold tabular-nums">{Math.round(progress * 100)}%</span>
            </div>
            <ProgressBar value={progress} />
          </div>
        </>
      )}
    </div>
  );
}
