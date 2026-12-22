import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { unlockSpeech } from '@/ai/speech';
import type { CameraPosition } from '@/ai/types';
import { useCatalog, useProfile, useStats, type Profile } from '@/lib/api';
import { Button, Card, cn, PageHeader, Segmented, Spinner } from '@/components/ui';
import { PhonePlacement } from '@/components/Lifter';
import { LiveCoach } from '@/coach/LiveCoach';
import { VideoCoach } from '@/coach/VideoCoach';
import { SetSummary } from '@/coach/SetSummary';
import { unitLabel, weightStep, type SetOutcome } from '@/coach/shared';

type Stage = { kind: 'setup' } | { kind: 'live' } | { kind: 'video'; file: File } | { kind: 'summary'; outcome: SetOutcome };

const CAMERAS: { value: CameraPosition; label: string; hint: string }[] = [
  { value: 'A_SIDE', label: 'Beside the bench', hint: 'About 2 m away, at bench height. Also checks your elbows and bench angle.' },
  { value: 'B_FOOT_END', label: 'At the foot end', hint: 'Raised above your knees, facing your chest. Checks both arms.' },
];

export default function CoachPage() {
  const catalog = useCatalog();
  const profile = useProfile();
  if (catalog.isError || profile.isError) {
    return (
      <div className="pt-safe">
        <Card className="mt-6 text-center text-sm text-danger">{((catalog.error ?? profile.error) as Error).message}</Card>
      </div>
    );
  }
  if (!catalog.data || !profile.data) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }
  return <Coach profile={profile.data} />;
}

function Coach({ profile }: { profile: Profile }) {
  const { data: catalog } = useCatalog();
  const { data: stats } = useStats();
  const [params] = useSearchParams();
  const ORDER = ['flat', 'incline', 'decline'];
  const rank = (name: string) => {
    const i = ORDER.indexOf(name.split(' ')[0].toLowerCase());
    return i < 0 ? ORDER.length : i;
  };
  const exercises = catalog!.exercises.filter((e) => e.liveCoach).sort((a, b) => rank(a.name) - rank(b.name));
  const [exerciseId, setExerciseId] = useState(() => exercises.find((e) => e.exerciseId === params.get('exercise'))?.exerciseId ?? exercises[0]?.exerciseId);
  const [camera, setCamera] = useState<CameraPosition>('A_SIDE');
  const [weight, setWeight] = useState<number | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'setup' });
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionSource, setSessionSource] = useState<'LIVE' | 'VIDEO' | null>(null);
  const [setsDone, setSetsDone] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const exercise = exercises.find((e) => e.exerciseId === exerciseId)!;
  const unit = unitLabel(profile);

  // Start from the weight used last time for this exercise.
  const lastWeight = stats?.records.find((r) => r.exerciseId === exerciseId)?.lastWeight;
  const shownWeight = weight ?? lastWeight ?? (profile.unit === 'LB' ? 20 : 10);
  useEffect(() => setWeight(null), [exerciseId]);

  if (!exercise) return <PageHeader title="Coach" subtitle="No exercises available for Live Coach." />;

  /** A workout groups sets of one kind; switching between live and video starts a new one. */
  const sessionFor = (source: 'LIVE' | 'VIDEO') => (sessionSource === source ? sessionId : null);
  const endWorkout = () => {
    setSessionId(null);
    setSessionSource(null);
    setSetsDone(0);
    setStage({ kind: 'setup' });
  };

  if (stage.kind === 'live') {
    return (
      <LiveCoach
        exercise={exercise}
        camera={camera}
        weight={shownWeight}
        profile={profile}
        onDone={(outcome) => setStage({ kind: 'summary', outcome })}
        onCancel={() => setStage({ kind: 'setup' })}
      />
    );
  }
  if (stage.kind === 'video') {
    return (
      <VideoCoach
        file={stage.file}
        exercise={exercise}
        camera={camera}
        weight={shownWeight}
        profile={profile}
        onDone={(outcome) => setStage({ kind: 'summary', outcome })}
        onCancel={() => setStage({ kind: 'setup' })}
      />
    );
  }
  if (stage.kind === 'summary') {
    const source = stage.outcome.source;
    return (
      <SetSummary
        outcome={stage.outcome}
        profile={profile}
        sessionId={sessionFor(source)}
        onSaved={(id) => {
          setSessionId(id);
          setSessionSource(source);
          setSetsDone((n) => (sessionFor(source) ? n + 1 : 1));
        }}
        onNext={(next) => {
          setWeight(next);
          setStage({ kind: 'setup' });
        }}
        onFinish={endWorkout}
        onRetry={() => setStage({ kind: 'setup' })}
      />
    );
  }

  const changeWeight = (delta: number) => setWeight(Math.max(0, Math.round((shownWeight + delta) * 10) / 10));

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Set up"
        back={{ to: '/', label: 'Back to Today' }}
        right={setsDone > 0 ? <span className="font-semibold text-lime">{setsDone} set{setsDone > 1 ? 's' : ''} saved</span> : undefined}
      />

      <section>
        <h2 className="mb-2.5 font-semibold">Bench</h2>
        <Segmented
          value={exerciseId}
          onChange={setExerciseId}
          options={exercises.map((e) => ({ value: e.exerciseId, label: e.name.split(' ')[0] }))}
        />
      </section>

      <section>
        <h2 className="mb-2.5 font-semibold">Where is your phone?</h2>
        <div className="grid grid-cols-2 gap-3">
          {CAMERAS.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={camera === c.value}
              onClick={() => setCamera(c.value)}
              className={cn('rounded-[14px] border-2 bg-surface px-2 py-3 text-[15px] font-semibold', camera === c.value ? 'border-lime' : 'border-line')}
            >
              <PhonePlacement side={c.value === 'A_SIDE'} />
              <span className="mt-1.5 block">{c.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-[15px] text-muted">{CAMERAS.find((c) => c.value === camera)!.hint}</p>
      </section>

      <section>
        <h2 className="mb-2.5 font-semibold">Weight of each dumbbell</h2>
        <div className="flex items-center justify-between gap-3">
          <Button variant="secondary" size="icon" className="h-14 w-14" onClick={() => changeWeight(-weightStep(profile))} aria-label="Less weight">
            <Minus className="h-6 w-6" />
          </Button>
          <label className="flex items-baseline justify-center gap-2 text-4xl font-bold tracking-tight">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.5"
              aria-label={`Weight of each dumbbell in ${unit}`}
              className="rounded-lg bg-transparent text-right"
              style={{ width: `${String(shownWeight).length + 0.5}ch` }}
              value={shownWeight}
              onChange={(e) => setWeight(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
            />
            {unit}
          </label>
          <Button variant="secondary" size="icon" className="h-14 w-14" onClick={() => changeWeight(weightStep(profile))} aria-label="More weight">
            <Plus className="h-6 w-6" />
          </Button>
        </div>
      </section>

      <div className="mt-auto flex flex-col gap-1">
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            if (profile.voiceOn) unlockSpeech('Get ready'); // iOS: speech must start from a tap
            setStage({ kind: 'live' });
          }}
        >
          Start set
        </Button>
        <Button variant="link" className="w-full" onClick={() => fileRef.current?.click()}>
          Use a recorded video
        </Button>
        {sessionId != null && (
          <Button variant="ghost" className="w-full" onClick={endWorkout}>
            Finish workout
          </Button>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) setStage({ kind: 'video', file });
        }}
      />
    </div>
  );
}
