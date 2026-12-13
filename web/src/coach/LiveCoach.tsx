import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraOff, X } from 'lucide-react';
import { PoseEngine } from '@/ai/pose';
import { FeedbackManager } from '@/ai/feedback';
import { speak, stopSpeech } from '@/ai/speech';
import { CAMERA_LABEL, type CameraPosition } from '@/ai/types';
import type { CoachSession, CoachState } from '@/ai/coachSession';
import type { Exercise, Profile } from '@/lib/api';
import { Button, cn, Spinner } from '@/components/ui';
import { buildSession, cameraErrorMessage, CoachError, drawSkeleton, outcomeOf, sizeCanvas, type SetOutcome } from './shared';

const COUNTDOWN_SEC = 10;

type Phase = 'starting' | 'countdown' | 'live' | 'error';

export function LiveCoach({
  exercise,
  camera,
  weight,
  profile,
  onDone,
  onCancel,
}: {
  exercise: Exercise;
  camera: CameraPosition;
  weight: number;
  profile: Profile;
  onDone: (outcome: SetOutcome) => void;
  onCancel: () => void;
}) {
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
      sessionRef.current = buildSession(exercise, camera, profile, feedback);
      if (profile.voiceOn) speak('Go. Start when your arms are straight.');
      setPhase('live');
      return;
    }
    if (profile.voiceOn && count <= 3) speak(String(count));
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, count, exercise, camera, profile]);

  // 3. Frame loop: pose → coach logic → skeleton + HUD.
  useEffect(() => {
    if (phase !== 'live') return;
    let alive = true;
    let busy = false;
    let raf = 0;
    const tick = async () => {
      const video = videoRef.current;
      const engine = engineRef.current;
      const session = sessionRef.current;
      if (alive && video && engine && session && !busy && video.readyState >= 2) {
        busy = true;
        try {
          const frame = await engine.detect(video, performance.now());
          if (!alive) return;
          const state = session.onFrame(frame);
          const canvas = canvasRef.current;
          if (canvas) {
            sizeCanvas(canvas, frame.width, frame.height);
            const ctx = canvas.getContext('2d')!;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawSkeleton(ctx, frame.points, state.showMistake);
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
  }, [phase]);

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

      {/* Top bar */}
      <div className="pt-safe absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/80 to-transparent px-4 pb-10">
        <div>
          <p className="text-lg font-bold">{exercise.name}</p>
          <p className="text-xs text-white/70">
            {CAMERA_LABEL[camera]} · {weight} {profile.unit.toLowerCase()}
          </p>
        </div>
        <Button variant="secondary" size="icon" className="bg-black/50 backdrop-blur" onClick={onCancel} aria-label="Close coach">
          <X className="h-5 w-5" />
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
          <p className="text-sm font-semibold uppercase tracking-widest text-lime">Get in position</p>
          <p key={count} className="animate-pop my-2 text-8xl font-black tabular-nums">
            {count}
          </p>
          <p className="max-w-xs text-center text-sm text-white/80">
            {camera === 'A_SIDE'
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
          <div className="absolute inset-x-0 top-24 flex justify-center px-4">
            {hud.message && (
              <div
                key={hud.message}
                className={cn(
                  'animate-pop max-w-sm rounded-2xl px-4 py-3 text-center text-base font-bold shadow-lg backdrop-blur',
                  !hud.armsVisible ? 'bg-orange/90 text-bg' : mistake ? 'bg-danger/90 text-white' : 'bg-black/60 text-white',
                )}
              >
                {hud.message}
              </div>
            )}
          </div>
          <div className="pb-safe absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-4 pt-16">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Reps</p>
                <p key={hud.reps} className="animate-pop text-7xl font-black leading-none tabular-nums text-lime">
                  {hud.reps}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Last rep</p>
                <p className="text-4xl font-extrabold tabular-nums">{hud.lastRepScore == null ? '--' : Math.round(hud.lastRepScore)}</p>
              </div>
            </div>
            <Button size="lg" variant="danger" className="w-full" onClick={endSet}>
              End set
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 px-6 backdrop-blur-sm">{children}</div>;
}
