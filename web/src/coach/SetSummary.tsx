import { useEffect, useState } from 'react';
import { Check, ChevronRight, CircleCheck, Equal, ThumbsUp, Timer, TrendingDown, TrendingUp } from 'lucide-react';
import { scoreLabel, suggestNextWeight, TARGET_REPS } from '@/ai/scoring';
import { speak } from '@/ai/speech';
import { useCatalog, useEditWeight, useSaveSet, type Profile } from '@/lib/api';
import { Button, Card, cn, FixCard, PageHeader, RowCard, ScorePill, scoreText, Section } from '@/components/ui';
import { MistakeIcon } from '@/components/MistakeIcon';
import { WeightEdit } from '@/components/WeightEdit';
import { rememberVideo, shortName, unitLabel, weightStep, type SetOutcome } from './shared';
import { isBench, setupOf } from './setup';

const BENCH_TIP = 'Squeeze your shoulder blades together before every set.';
const OTHER_TIP = 'Keep the same steady pace on every rep.';

export function SetSummary({
  outcome,
  profile,
  sessionId,
  onSaved,
  onWeight,
  onNext,
  onFinish,
  onRetry,
}: {
  outcome: SetOutcome;
  profile: Profile;
  sessionId: number | null;
  onSaved: (sessionId: number) => void;
  onWeight: (weight: number) => void;
  onNext: (nextWeight: number) => void;
  onFinish: () => void;
  onRetry: () => void;
}) {
  const { data: catalog } = useCatalog();
  const save = useSaveSet();
  const editWeight = useEditWeight();
  const [saved, setSaved] = useState<{ setId: number; setNo: number } | null>(null);
  const [showReps, setShowReps] = useState(false);
  useEffect(() => {
    if (outcome.source === 'VIDEO' && outcome.reps.length > 0) rememberVideo(outcome);
  }, [outcome]);
  const unit = unitLabel(profile);
  const setup = setupOf(outcome.exercise.exerciseId);
  const mistakeInfo = (code: string) => catalog?.mistakeTypes.find((m) => m.code === code);

  if (outcome.reps.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        <PageHeader title="No reps found" subtitle={`Nothing was saved. Your weight stays at ${outcome.weight} ${unit}.`} />
        <Section title="Check these, then try again">
          <RowCard>
            {[
              setup.legs ? 'Your whole body is in view, from head to feet.' : outcome.camera === 'A_SIDE' || setup.oneArm ? 'Your whole arm is in view: shoulder, elbow and wrist.' : 'Both arms are in view.',
              setup.startCheck,
              'The room is bright and the phone does not move.',
            ].map((check) => (
              <p key={check} className="flex min-h-16 items-center gap-3 py-2">
                <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-lime" />
                {check}
              </p>
            ))}
          </RowCard>
        </Section>
        <Button size="lg" className="mt-auto w-full" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  const score = outcome.setScore ?? 0;
  const next = suggestNextWeight(outcome.weight, outcome.reps.length, TARGET_REPS, score, weightStep(profile));
  const top = outcome.topMistake ? mistakeInfo(outcome.topMistake) : null;

  async function doSave() {
    const result = await save.mutateAsync({
      sessionId: sessionId ?? undefined,
      source: outcome.source,
      exerciseId: outcome.exercise.exerciseId,
      camera: outcome.camera,
      weight: outcome.weight,
      setScore: outcome.setScore,
      reps: outcome.reps.map((r) => ({
        repNo: r.repNo,
        score: r.score,
        minElbowAngle: r.metrics.minElbowAngle,
        maxElbowAngle: r.metrics.maxElbowAngle,
        eccentricSec: r.metrics.eccentricSec,
        maxFlareAngle: r.metrics.maxFlareAngle,
        mistakes: r.mistakes,
      })),
    });
    setSaved(result);
    onSaved(result.sessionId);
  }

  const advice = next > outcome.weight ? `Go up to ${next} ${unit}` : next < outcome.weight ? `Drop to ${next} ${unit}` : `Stay at ${next} ${unit}`;
  const AdviceIcon = next > outcome.weight ? TrendingUp : next < outcome.weight ? TrendingDown : Equal;
  const name = shortName(outcome.exercise.name);
  const repCount = `${outcome.reps.length} rep${outcome.reps.length > 1 ? 's' : ''}`;

  if (showReps) {
    return (
      <div className={cn('flex flex-1 flex-col gap-5', !saved && 'keep-set')}>
        <PageHeader title="Each rep" subtitle={`${name}, ${repCount}`} back={{ label: 'Back to summary', onClick: () => setShowReps(false) }} />
        <RowCard>
          {outcome.reps.map((r) => (
            <div key={r.repNo} className="flex min-h-[60px] items-center gap-3 py-2">
              <span className="w-14 shrink-0 font-semibold">Rep {r.repNo}</span>
              <span className="flex-1 text-[15px] text-muted">{r.mistakes.length === 0 ? 'No mistakes found' : r.mistakes.map((m) => mistakeInfo(m)?.label ?? m).join(', ')}</span>
              <ScorePill score={r.score} />
            </div>
          ))}
        </RowCard>
        <Button variant="secondary" size="lg" className="mt-auto w-full" onClick={() => setShowReps(false)}>
          Back to summary
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-1 flex-col gap-[18px]', !saved && 'keep-set')}>
      <PageHeader title={saved ? 'Set saved' : 'Set finished'} subtitle={name} right={saved ? <CircleCheck aria-hidden="true" className="h-9 w-9 shrink-0 text-lime" /> : undefined} />

      <Card className="flex gap-4">
        <div className="flex flex-[1.2] flex-col items-start gap-2">
          <h2 className="text-sm font-medium text-muted">Form score</h2>
          <p className="text-[60px] font-bold leading-[0.95] tracking-tighter">{Math.round(score)}</p>
          <ScorePill score={score}>{scoreLabel(score)}</ScorePill>
        </div>
        <div className="w-px bg-line" />
        <dl className="flex flex-1 flex-col justify-center gap-3">
          <div>
            <dt className="text-sm font-medium text-muted">Reps</dt>
            <dd className="text-[22px] font-bold leading-tight">{outcome.reps.length}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-muted">Weight</dt>
            <dd className="text-[22px] font-bold leading-tight">
              <WeightEdit
                weight={outcome.weight}
                disabled={save.isPending}
                onSave={async (weight) => {
                  if (saved) await editWeight.mutateAsync({ setId: saved.setId, weight });
                  onWeight(weight);
                }}
              />
            </dd>
          </div>
        </dl>
      </Card>

      {saved ? (
        <>
          <RestTimer seconds={profile.restSec} voice={profile.voiceOn} />
          <Card className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium text-muted">Next set</h2>
              <p className="mt-0.5 flex items-center gap-2 text-xl font-bold">
                <AdviceIcon aria-hidden="true" className="h-6 w-6 text-lime" />
                {advice}
              </p>
            </div>
            <span className="rounded-[10px] bg-surface-2 px-2.5 py-1 text-sm font-bold">Set {saved.setNo + 1}</span>
          </Card>
          <div className="mt-auto flex flex-col gap-1">
            <Button size="lg" className="w-full" onClick={() => onNext(next)}>
              Next set
            </Button>
            <Button variant="link" className="w-full" onClick={onFinish}>
              Finish workout
            </Button>
          </div>
        </>
      ) : (
        <>
          <FixCard
            good={!top}
            icon={top ? <MistakeIcon code={top.code} className="h-6 w-6" /> : <ThumbsUp aria-hidden="true" className="h-6 w-6" />}
            label={top ? 'Fix this next set' : 'Keep it up'} title={top ? top.label : 'No mistakes found'}>
            {top?.tip ?? (isBench(outcome.exercise.exerciseId) ? BENCH_TIP : OTHER_TIP)}
          </FixCard>
          <Section title="Score per rep">
            <Card className="pb-1">
              <RepBars scores={outcome.reps.map((r) => r.score)} />
              <button type="button" className="mt-3.5 flex min-h-12 w-full items-center justify-between border-t border-line text-left font-semibold" onClick={() => setShowReps(true)}>
                Show mistakes in each rep
                <ChevronRight aria-hidden="true" className="h-5 w-5 text-muted" />
              </button>
            </Card>
          </Section>
          <div className="mt-auto flex flex-col gap-1">
            <p className="pb-2 text-center text-muted">
              Next set: <span className="font-semibold text-ink">{advice.toLowerCase()}</span>
            </p>
            {save.isError && <p role="alert" className="mb-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{(save.error as Error).message}</p>}
            <Button size="lg" className="w-full" onClick={doSave} loading={save.isPending}>
              Save set
            </Button>
            <Button variant="ghost" className="w-full" onClick={onRetry} disabled={save.isPending}>
              Discard
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function RepBars({ scores }: { scores: number[] }) {
  const roomy = scores.length <= 12; // numbers only fit above wider bars
  return (
    <div
      role="img"
      aria-label={`Score of each rep: ${scores.map(Math.round).join(', ')}`}
      className="grid h-[124px] items-end"
      style={{ gridTemplateColumns: `repeat(${Math.max(scores.length, 5)}, minmax(0, 1fr))`, gap: roomy ? 6 : 2 }}
    >
      {scores.map((v, i) => (
        <div key={i} className={cn('flex flex-col items-center gap-1 text-sm font-semibold tabular-nums', scoreText(v))}>
          {roomy && <span className={v >= 75 ? 'text-ink' : undefined}>{Math.round(v)}</span>}
          <span className="w-full rounded-md bg-current" style={{ height: Math.max(4, v) }} />
        </div>
      ))}
    </div>
  );
}

function RestTimer({ seconds, voice }: { seconds: number; voice: boolean }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) {
      if (voice) speak('Rest is over. Next set.');
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, voice]);
  const mm = Math.floor(Math.max(0, left) / 60);
  const ss = String(Math.max(0, left) % 60).padStart(2, '0');
  return (
    <Card className="flex flex-col items-center gap-1.5 pt-5">
      <p className="flex items-center gap-2 font-semibold text-muted">
        <Timer aria-hidden="true" className="h-5 w-5" />
        {left > 0 ? 'Rest' : 'Rest over'}
      </p>
      <p className="text-[88px] font-bold leading-none tracking-tighter text-lime">
        {mm}:{ss}
      </p>
      <Button variant="secondary" size="lg" className="mt-3 w-full" onClick={() => setLeft(left > 0 ? 0 : seconds)}>
        {left > 0 ? 'Skip rest' : 'Restart rest'}
      </Button>
    </Card>
  );
}
