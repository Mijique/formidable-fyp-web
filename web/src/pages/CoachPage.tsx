import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Film, Minus, Plus, Video } from 'lucide-react';
import { unlockSpeech } from '@/ai/speech';
import type { Arm } from '@/ai/movements';
import type { CameraPosition } from '@/ai/types';
import { useCatalog, useProfile, useStats, type Profile } from '@/lib/api';
import { Button, Card, cn, PageHeader, Section, Segmented, Spinner } from '@/components/ui';
import { ExercisePicture } from '@/components/ExercisePicture';
import { PhonePlacement } from '@/components/Lifter';
import { LiveCoach } from '@/coach/LiveCoach';
import { VideoCoach } from '@/coach/VideoCoach';
import { SetSummary } from '@/coach/SetSummary';
import { isBench, setupOf } from '@/coach/setup';
import { benchFirst, shortName, unitLabel, weightStep, type SetOutcome } from '@/coach/shared';

type Stage = { kind: 'setup' } | { kind: 'live' } | { kind: 'video'; file: File } | { kind: 'summary'; outcome: SetOutcome };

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
  const exercises = benchFirst(catalog!.exercises.filter((e) => e.liveCoach));
  const [exerciseId, setExerciseId] = useState(() => exercises.find((e) => e.exerciseId === params.get('exercise'))?.exerciseId ?? exercises[0]?.exerciseId);
  const [chosenCamera, setCamera] = useState<CameraPosition>('A_SIDE');
  const [chosenArm, setArm] = useState<Arm>('RIGHT');
  const [weight, setWeight] = useState<number | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'setup' });
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionSource, setSessionSource] = useState<'LIVE' | 'VIDEO' | null>(null);
  const [setsDone, setSetsDone] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const exercise = exercises.find((e) => e.exerciseId === exerciseId)!;
  const unit = unitLabel(profile);
  const setup = setupOf(exerciseId);
  // Not every exercise can be judged from both places.
  const place = setup.cameras.find((c) => c.value === chosenCamera) ?? setup.cameras[0];
  const camera = place.value;
  const arm = setup.oneArm ? chosenArm : null;
  const weightLabel = setup.weightLabel ?? (setup.oneArm ? 'Weight of the dumbbell' : 'Weight of each dumbbell');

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
        arm={arm}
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
        arm={arm}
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
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        title="Set up"
        back={{ to: '/', label: 'Back to Today' }}
        right={setsDone > 0 ? <span className="rounded-[10px] bg-lime-soft px-2.5 py-1 text-sm font-bold text-lime">{setsDone} set{setsDone > 1 ? 's' : ''} saved</span> : undefined}
      />

      <Section title="Exercise">
        {/* The whole card opens the phone's own list: the real select lies on top, invisible. */}
        <Card className="relative flex min-h-[72px] items-center gap-3 px-3.5 py-2.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
          <ExercisePicture exerciseId={exerciseId} className="h-[60px] w-20" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{shortName(exercise.name)}</span>
            <span className="block text-sm text-muted">{exercise.muscles}</span>
          </span>
          <span className="text-[15px] font-semibold text-lime">Change</span>
          <select aria-label="Exercise" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer bg-surface text-base text-ink opacity-0">
            {exercises.map((e) => (
              <option key={e.exerciseId} value={e.exerciseId}>
                {shortName(e.name)}
              </option>
            ))}
          </select>
        </Card>
        {setup.note && <p className="mt-2.5 text-[15px] text-orange">{setup.note}</p>}
      </Section>

      {setup.oneArm && (
        <Section title="Which arm lifts?">
          <Segmented
            value={chosenArm}
            onChange={setArm}
            options={[
              { value: 'LEFT', label: 'Left arm' },
              { value: 'RIGHT', label: 'Right arm' },
            ]}
          />
        </Section>
      )}

      <Section title="Where is your phone?">
        <div className="grid grid-cols-2 gap-3">
          {setup.cameras.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={camera === c.value}
              onClick={() => setCamera(c.value)}
              className={cn('min-h-14 rounded-[18px] border-2 bg-surface px-2 py-3 text-[15px] font-semibold', camera === c.value ? 'border-lime' : 'border-surface')}
            >
              {isBench(exerciseId) && <PhonePlacement side={c.value === 'A_SIDE'} />}
              <span className={cn('block', isBench(exerciseId) && 'mt-1.5')}>{c.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-[15px] text-muted">{place.hint}</p>
      </Section>

      <Section title={weightLabel}>
        <Card className="flex items-center justify-between gap-3 p-3.5">
          <Button variant="secondary" size="icon" className="h-14 w-14" onClick={() => changeWeight(-weightStep(profile))} aria-label="Less weight">
            <Minus className="h-6 w-6" />
          </Button>
          <label className="flex items-baseline justify-center gap-2 text-3xl font-bold tracking-tight">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.5"
              aria-label={`${weightLabel} in ${unit}`}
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
        </Card>
      </Section>

      <div className="mt-auto flex flex-col gap-1">
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            if (profile.voiceOn) unlockSpeech('Get ready'); // iOS: speech must start from a tap
            setStage({ kind: 'live' });
          }}
        >
          <Video aria-hidden="true" className="h-6 w-6" />
          Start set
        </Button>
        <Button variant="link" className="w-full" onClick={() => fileRef.current?.click()}>
          <Film aria-hidden="true" className="h-5 w-5" />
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
