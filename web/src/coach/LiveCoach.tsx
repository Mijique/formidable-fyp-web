import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraOff, X } from 'lucide-react';
import { PoseEngine } from '@/ai/pose';
import { FeedbackManager } from '@/ai/feedback';
import { speak, stopSpeech } from '@/ai/speech';
import type { Arm } from '@/ai/movements';
import type { CameraPosition } from '@/ai/types';
import type { CoachSession, CoachState } from '@/ai/coachSession';
import type { Exercise, Profile } from '@/lib/api';
import { Button, cn, Spinner } from '@/components/ui';
import { buildSession, cameraErrorMessage, CoachError, drawSkeleton, outcomeOf, shortName, sizeCanvas, unitLabel, type SetOutcome } from './shared';
import { isBench, setupOf } from './setup';

const COUNTDOWN_SEC = 10;

type Phase = 'starting' | 'countdown' | 'live' | 'error';

export function LiveCoach({
  exercise,
  camera,
  arm,
  weight,
  profile,
  onDone,
  onCancel,
}: {
  exercise: Exercise;
  camera: CameraPosition;
  /** The arm holding the dumbbell, for one-arm exercises. */
  arm: Arm | null;
  weight: number;
  profile: Profile;
  onDone: (outcome: SetOutcome) => void;
  onCancel: () => void;
}) {
  const setup = setupOf(exercise.exerciseId);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PoseEngine | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<CoachSession | null>(null);
  const [phase, setPhase] = useState<Phase>('starting');
  const [loadingText, setLoadingText] = useState('Starting camera…');
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(COUNTDOWN_SEC);
  const [hud, setHud] = useState<CoachState | null>(null);
  const [speed, setSpeed] = useState<{ fps: number; ms: number } | null>(null);

  // 1. Camera, AI model and screen wake lock.
  useEffect(() => {
    let cancelled = false;
    let wake: WakeLockSentinel | null = null;
    (async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new CoachError('The camera only works over a secure (https) connection. Open the app from its https link.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (cancelled) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setLoadingText('Loading AI model…');
        const engine = await PoseEngine.load();
        if (cancelled) {
          engine.close();
          return;
        }
        engineRef.current = engine;
        wake = await navigator.wakeLock?.request('screen').catch(() => null);
        setPhase('countdown');
      } catch (e) {
        if (!cancelled) {
          setError(cameraErrorMessage(e));
          setPhase('error');
        }
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      engineRef.current?.close();
      engineRef.current = null;
      void wake?.release().catch(() => undefined);
      stopSpeech();
    };
  }, []);

  // 2. Countdown so the user can lie down and pick up the dumbbells.
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count <= 0) {
      const feedback = new FeedbackManager(speak, () => performance.now());
      sessionRef.current = buildSession(exercise, camera, profile, feedback, arm);
      if (profile.voiceOn) speak(`Go. ${setup.startCue}`);
      setPhase('live');
      return;
    }
    if (profile.voiceOn && count <= 3) speak(String(count));
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, count, exercise, camera, arm, profile, setup]);

  // 3. Frame loop: pose → coach logic → skeleton + HUD.
  useEffect(() => {
    if (phase !== 'live') return;
    let alive = true;
    let busy = false;
    let raf = 0;
    // Measured AI speed, refreshed every second: frames analysed per second and time per frame.
    let since = performance.now();
    let frames = 0;
    let spent = 0;
    const tick = async () => {
      const video = videoRef.current;
      const engine = engineRef.current;
      const session = sessionRef.current;
      if (alive && video && engine && session && !busy && video.readyState >= 2) {
        busy = true;
        try {
          const start = performance.now();
          const frame = await engine.detect(video, start);
          if (!alive) return;
          const now = performance.now();
          frames++;
          spent += now - start;
          if (now - since >= 1000) {
            setSpeed({ fps: Math.round((frames * 1000) / (now - since)), ms: Math.round(spent / frames) });
            since = now;
            frames = 0;
            spent = 0;
          }
          const state = session.onFrame(frame);
          const canvas = canvasRef.current;
          if (canvas) {
            sizeCanvas(canvas, frame.width, frame.height);
            const ctx = canvas.getContext('2d')!;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawSkeleton(ctx, frame.points, state.showMistake, setup.legs);
          }
          setHud(state);
        } catch (e) {
          console.error(e);
        } finally {
          busy = false;
        }
      }
      if (alive) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [phase, setup]);

  const endSet = useCallback(() => {
    const session = sessionRef.current;
    stopSpeech();
    if (!session) return onCancel();
    onDone(outcomeOf(session, 'LIVE', exercise, weight));
  }, [exercise, weight, onDone, onCancel]);

  const mistake = hud?.showMistake ?? false;
  return (
    <div className="fixed inset-0 z-40 bg-black">
      <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted autoPlay />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      <div className={cn('pointer-events-none absolute inset-0 transition', mistake && 'shadow-[inset_0_0_0_6px_#FF4D5E]')} />

      <div className="pt-safe absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-6 pb-10">
        <p>
          {shortName(exercise.name)}, {weight} {unitLabel(profile)}
          {phase === 'live' && speed && (
            <span className="block text-sm tabular-nums text-white/80">
              {speed.fps} FPS, {speed.ms} ms per frame
            </span>
          )}
        </p>
        <Button variant="ghost" size="icon" className="-mr-2.5 text-ink" onClick={onCancel} aria-label="Stop and go back">
          <X className="h-6 w-6" />
        </Button>
      </div>

      {phase === 'starting' && (
        <Overlay>
          <Spinner className="h-10 w-10" />
          <p className="mt-4 font-semibold">{loadingText}</p>
        </Overlay>
      )}

      {phase === 'error' && (
        <Overlay>
          <CameraOff className="h-10 w-10 text-danger" />
          <p className="mt-4 max-w-xs text-center font-semibold">{error}</p>
          <Button className="mt-6" variant="secondary" onClick={onCancel}>
            Back
          </Button>
        </Overlay>
      )}

      {phase === 'countdown' && (
        <Overlay>
          <p className="text-2xl font-bold">Get in position</p>
          <p key={count} className="animate-pop my-2 text-[128px] font-bold leading-none tabular-nums text-lime">
            {count}
          </p>
          <p className="max-w-xs text-center text-white/80">
            {!isBench(exercise.exerciseId)
              ? `${setup.cameras.find((c) => c.value === camera)?.hint} ${setup.startCue}`
              : camera === 'A_SIDE'
              ? 'Phone at the side of the bench, about 2 m away, at bench height. Your whole arm must be in view.'
              : 'Phone at the foot end of the bench, raised above your knees, facing your chest. Both arms must be in view.'}
          </p>
          <Button variant="secondary" className="mt-6" onClick={() => setCount(0)}>
            Skip countdown
          </Button>
        </Overlay>
      )}

      {phase === 'live' && hud && (
        <>
          <div className="absolute inset-x-0 top-24 px-6">
            {hud.message && (
              <div
                key={hud.message}
                className={cn(
                  'animate-pop mx-auto flex min-h-[104px] max-w-lg items-center justify-center rounded-[14px] p-4 text-center text-[32px] font-bold leading-[1.1]',
                  !hud.armsVisible ? 'bg-orange text-bg' : mistake ? 'bg-danger text-bg' : 'bg-black/60 text-white',
                )}
              >
                {hud.message}
              </div>
            )}
          </div>
          <div className="pb-safe absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-6 pt-16">
            <div className="mx-auto max-w-lg">
              <p className="mb-5 flex items-baseline justify-center gap-3 font-bold">
                <span key={hud.reps} className="animate-pop text-[128px] leading-[0.9] tracking-tighter tabular-nums">
                  {hud.reps}
                </span>
                <span className="text-2xl font-semibold text-white/80">
                  {hud.reps === 1 ? 'rep' : 'reps'}
                  {hud.lastRepScore != null && <span className="block text-base">last scored {Math.round(hud.lastRepScore)}</span>}
                </span>
              </p>
              <Button size="lg" className="h-16 w-full bg-ink text-xl text-bg" onClick={endSet}>
                End set
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 px-6 backdrop-blur-sm">{children}</div>;
}
