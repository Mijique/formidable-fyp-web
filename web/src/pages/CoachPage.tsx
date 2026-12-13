import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, Film, Info, Minus, Plus } from 'lucide-react';
import { unlockSpeech } from '@/ai/speech';
import { CAMERA_LABEL, type CameraPosition } from '@/ai/types';
import { useCatalog, useProfile, useStats, type Profile } from '@/lib/api';
import { Badge, Button, Card, Input, Label, PageHeader, Segmented, Spinner } from '@/components/ui';
import { LiveCoach } from '@/coach/LiveCoach';
import { VideoCoach } from '@/coach/VideoCoach';
import { SetSummary } from '@/coach/SetSummary';
import { unitLabel, weightStep, type SetOutcome } from '@/coach/shared';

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
    <div className="space-y-4">
      <PageHeader
        title="Live Coach"
        subtitle="Set up, place your phone, and lift."
        right={setsDone > 0 ? <Badge tone="lime">{setsDone} set{setsDone > 1 ? 's' : ''} saved</Badge> : undefined}
      />

      <Card>
        <Label>Exercise</Label>
        <Segmented
          value={exerciseId}
          onChange={setExerciseId}
          options={exercises.map((e) => ({ value: e.exerciseId, label: e.name.split(' ')[0] }))}
        />
        <p className="mt-3 text-sm text-muted">
          {exercise.name}
          {exercise.benchAngleMin != null && exercise.benchAngleMax != null && (
            <> · bench {exercise.benchAngleMin}° to {exercise.benchAngleMax}°</>
          )}
        </p>
      </Card>

      <Card>
        <Label hint={camera === 'A_SIDE' ? '+ bench angle check' : '+ elbow flare check'}>Phone position</Label>
        <Segmented
          value={camera}
          onChange={setCamera}
          options={(['A_SIDE', 'B_FOOT_END'] as CameraPosition[]).map((c) => ({ value: c, label: CAMERA_LABEL[c] }))}
        />
        <div className="mt-3 flex gap-2 rounded-2xl bg-surface-2 p-3 text-sm text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-lime" />
          <span>
            {camera === 'A_SIDE'
              ? 'Prop the phone in landscape or portrait at the side of the bench, about 2 m away and at bench height.'
              : 'Prop the phone at the foot end, raised above your knees and pointing at your chest.'}
          </span>
        </div>
      </Card>

      <Card>
        <Label hint={lastWeight != null && weight == null ? 'From your last set' : undefined}>Weight per dumbbell</Label>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" className="h-12 w-12" onClick={() => changeWeight(-weightStep(profile))} aria-label="Less weight">
            <Minus className="h-5 w-5" />
          </Button>
          <div className="relative flex-1">
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.5"
              className="text-center text-xl font-bold"
              value={shownWeight}
              onChange={(e) => setWeight(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">{unit}</span>
          </div>
          <Button variant="secondary" size="icon" className="h-12 w-12" onClick={() => changeWeight(weightStep(profile))} aria-label="More weight">
            <Plus className="h-5 w-5" />
          </Button>
        </div>
      </Card>

      <Button
        size="lg"
        className="h-16 w-full text-lg"
        onClick={() => {
          if (profile.voiceOn) unlockSpeech('Get ready'); // iOS: speech must start from a tap
          setStage({ kind: 'live' });
        }}
      >
        <Camera className="h-6 w-6" /> Start Live Coach
      </Button>
      <Button variant="outline" size="lg" className="w-full" onClick={() => fileRef.current?.click()}>
        <Film className="h-5 w-5" /> Analyse a recorded video
      </Button>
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
      {sessionId != null && (
        <Button variant="ghost" className="w-full" onClick={endWorkout}>
          Finish this workout
        </Button>
      )}
    </div>
  );
}
