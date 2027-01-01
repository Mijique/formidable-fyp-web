import { useEffect, useRef, useState } from 'react';
import { FileWarning, X } from 'lucide-react';
import { PoseEngine } from '@/ai/pose';
import { FeedbackManager } from '@/ai/feedback';
import { analyseVideo, VideoError } from '@/ai/videoAnalyzer';
import type { Arm } from '@/ai/movements';
import type { CameraPosition } from '@/ai/types';
import type { Exercise, Profile } from '@/lib/api';
import { Button, Card, PageHeader, ProgressBar, Spinner } from '@/components/ui';
import { buildSession, drawSkeleton, outcomeOf, shortName, sizeCanvas, type SetOutcome } from './shared';
import { setupOf } from './setup';

/** Analyses a recorded set from the gallery with the same AI as Live Coach (silent, no voice). */
export function VideoCoach({
  file,
  exercise,
  camera,
  arm,
  weight,
  profile,
  onDone,
  onCancel,
}: {
  file: File;
  exercise: Exercise;
  camera: CameraPosition;
  /** The arm holding the dumbbell, for one-arm exercises. */
  arm: Arm | null;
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
        const session = buildSession(exercise, camera, { ...profile, voiceOn: false }, new FeedbackManager(null, () => videoMs), arm);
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
            drawSkeleton(ctx, frame.points, state.showMistake, setupOf(exercise.exerciseId).legs);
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
    <div className="keep-set flex flex-1 flex-col gap-5">
      <PageHeader
        title="Checking your video"
        subtitle={<span className="line-clamp-2 break-all">{shortName(exercise.name)}, {file.name}</span>}
        right={
          <Button variant="secondary" size="icon" className="shrink-0 rounded-[14px]" onClick={onCancel} aria-label="Cancel">
            <X className="h-6 w-6" />
          </Button>
        }
      />

      {status === 'error' ? (
        <div role="alert" className="flex flex-col items-center gap-4 py-10 text-center">
          <FileWarning className="h-10 w-10 text-orange" />
          <p className="font-semibold">{error}</p>
          <Button variant="secondary" onClick={onCancel}>
            Choose another video
          </Button>
        </div>
      ) : (
        <>
          <div className="relative aspect-[9/16] max-h-[56dvh] w-full overflow-hidden rounded-[20px] bg-surface">
            <canvas ref={previewRef} className="h-full w-full object-contain" />
            {status === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <Spinner className="h-8 w-8" />
                <p className="text-sm font-semibold">Loading AI model…</p>
              </div>
            )}
          </div>
          <Card className="space-y-3">
            <p className="flex items-center justify-between font-bold">
              <span className="flex items-baseline gap-2">
                <span className="text-[52px] leading-none">{reps}</span>
                <span className="text-lg text-muted">{reps === 1 ? 'rep' : 'reps'}</span>
              </span>
              <span className="text-xl tabular-nums">{Math.round(progress * 100)}%</span>
            </p>
            <ProgressBar value={progress} />
            <p className="text-[15px] text-muted">Checking every frame</p>
          </Card>
        </>
      )}
    </div>
  );
}
