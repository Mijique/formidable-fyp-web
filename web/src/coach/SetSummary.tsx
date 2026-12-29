import { useEffect, useState } from 'react';
import { scoreLabel, suggestNextWeight, TARGET_REPS } from '@/ai/scoring';
import { speak } from '@/ai/speech';
import { useCatalog, useSaveSet, type Profile } from '@/lib/api';
import { Button, Card, cn, PageHeader, scoreText } from '@/components/ui';
import { repsCsv, shortName, unitLabel, weightStep, type SetOutcome } from './shared';
import { isBench, setupOf } from './setup';

const BENCH_TIP = 'Squeeze your shoulder blades together before every set.';
const OTHER_TIP = 'Keep the same steady pace on every rep.';

export function SetSummary({
  outcome,
  profile,
  sessionId,
  onSaved,
  onNext,
  onFinish,
  onRetry,
}: {
  outcome: SetOutcome;
  profile: Profile;
  sessionId: number | null;
  onSaved: (sessionId: number) => void;
  onNext: (nextWeight: number) => void;
  onFinish: () => void;
  onRetry: () => void;
}) {
  const { data: catalog } = useCatalog();
  const save = useSaveSet();
  const [saved, setSaved] = useState(false);
  const unit = unitLabel(profile);
  const setup = setupOf(outcome.exercise.exerciseId);
  const mistakeInfo = (code: string) => catalog?.mistakeTypes.find((m) => m.code === code);

  if (outcome.reps.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        <PageHeader title="No reps detected" subtitle={`Nothing was saved. Your weight stays at ${outcome.weight} ${unit}.`} />
        <section>
          <h2 className="font-semibold">Check these, then try again</h2>
          <ul className="mt-2.5 list-disc space-y-2 pl-5 text-muted">
            <li>{setup.legs ? 'Your hips, knees and feet are in the frame.' : outcome.camera === 'A_SIDE' || setup.oneArm ? 'Your whole arm (shoulder, elbow, wrist) is in the frame.' : 'Both arms are in the frame.'}</li>
            <li>{setup.startCheck}</li>
            <li>The room is bright and the phone does not move.</li>
          </ul>
        </section>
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
    setSaved(true);
    onSaved(result.sessionId);
  }

  const advice = next > outcome.weight ? `Go up to ${next} ${unit}` : next < outcome.weight ? `Drop to ${next} ${unit}` : `Stay at ${next} ${unit}`;
  const label = scoreLabel(score);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <header className="pt-7">
        <p className="text-muted">
          {shortName(outcome.exercise.name)}, {outcome.reps.length} rep{outcome.reps.length > 1 ? 's' : ''} at {outcome.weight} {unit}
        </p>
        <h1 className="mt-1 flex items-baseline gap-3.5">
          <span className="text-[88px] font-bold leading-none tracking-tighter">{Math.round(score)}</span>
          <span className={cn('text-[28px] font-bold', scoreText(score))}>{score >= 75 ? `${label} form` : label}</span>
        </h1>
      </header>

      <Card>
        <h2 className="font-semibold">{top ? 'Fix this next set' : 'Keep it up'}</h2>
        <p className="mt-1.5 text-[22px] font-bold leading-tight">{top ? top.label : 'No mistakes found'}</p>
        <p className="mt-1.5 text-muted">{top?.tip ?? (isBench(outcome.exercise.exerciseId) ? BENCH_TIP : OTHER_TIP)}</p>
      </Card>

      <section>
        <h2 className="font-semibold">Score per rep</h2>
        <RepBars scores={outcome.reps.map((r) => r.score)} />
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-lime">Show mistakes in each rep</summary>
          <ul className="divide-y divide-line">
            {outcome.reps.map((r) => (
              <li key={r.repNo} className="flex gap-4 py-3">
                <span className="w-14 shrink-0 font-semibold">Rep {r.repNo}</span>
                <span className="flex-1 text-muted">{r.mistakes.length === 0 ? 'Good rep' : r.mistakes.map((m) => mistakeInfo(m)?.label ?? m).join(', ')}</span>
                <span className={cn('font-bold tabular-nums', scoreText(r.score))}>{Math.round(r.score)}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <div className="mt-auto flex flex-col gap-2">
        <p className="text-muted">
          Next set: <span className="font-semibold text-ink">{advice.toLowerCase()}</span>
        </p>
        {save.isError && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{(save.error as Error).message}</p>}
        {!saved ? (
          <>
            <Button size="lg" className="w-full" onClick={doSave} loading={save.isPending}>
              Save set
            </Button>
            <Button variant="ghost" className="w-full" onClick={onRetry} disabled={save.isPending}>
              Discard
            </Button>
          </>
        ) : (
          <>
            <RestTimer seconds={profile.restSec} voice={profile.voiceOn} />
            <Button size="lg" className="w-full" onClick={() => onNext(next)}>
              Next set
            </Button>
            <Button variant="link" className="w-full" onClick={onFinish}>
              Finish workout
            </Button>
          </>
        )}
        {outcome.source === 'VIDEO' && (
          <Button variant="ghost" className="w-full" onClick={() => downloadCsv(outcome)}>
            Export reps CSV
          </Button>
        )}
      </div>
    </div>
  );
}

function RepBars({ scores }: { scores: number[] }) {
  const roomy = scores.length <= 12; // numbers only fit above wider bars
  return (
    <div
      role="img"
      aria-label={`Score of each rep: ${scores.map(Math.round).join(', ')}`}
      className="mt-3 grid h-[132px] items-end"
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
    <div className="flex items-center justify-between text-[17px] font-semibold">
      <span role="status" className="text-lime">Set saved</span>
      <span className="flex items-center">
        <span className="tabular-nums">{left > 0 ? `Rest ${mm}:${ss}` : 'Rest over'}</span>
        <Button variant="ghost" size="sm" onClick={() => setLeft(left > 0 ? 0 : seconds)}>
          {left > 0 ? 'Skip' : 'Restart'}
        </Button>
      </span>
    </div>
  );
}

function downloadCsv(outcome: SetOutcome) {
  const url = URL.createObjectURL(new Blob([repsCsv(outcome)], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = (outcome.fileName ?? 'set').replace(/\.[^.]+$/, '') + '_reps.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
