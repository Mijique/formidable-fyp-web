import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Download, Lightbulb, RotateCcw, Timer } from 'lucide-react';
import { scoreLabel, suggestNextWeight, TARGET_REPS } from '@/ai/scoring';
import { speak } from '@/ai/speech';
import { CAMERA_LABEL } from '@/ai/types';
import { useCatalog, useSaveSet, type Profile } from '@/lib/api';
import { Badge, Button, Card, CardTitle, cn, ScoreRing } from '@/components/ui';
import { repsCsv, unitLabel, weightStep, type SetOutcome } from './shared';

const DEFAULT_TIP = 'Squeeze your shoulder blades together before every set.';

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
  const mistakeInfo = (code: string) => catalog?.mistakeTypes.find((m) => m.code === code);

  if (outcome.reps.length === 0) {
    return (
      <div className="pt-safe space-y-4">
        <h1 className="text-2xl font-extrabold">No reps detected</h1>
        <Card className="space-y-3 text-sm text-muted">
          <p>The coach could not see a full rep. Check that:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>{outcome.camera === 'A_SIDE' ? 'Your whole arm (shoulder, elbow, wrist) is in the frame.' : 'Both arms are in the frame.'}</li>
            <li>You start each set with your arms fully straight.</li>
            <li>The room is bright and the phone does not move.</li>
          </ul>
          <p>Nothing was saved, and your weight stays at {outcome.weight} {unit}.</p>
        </Card>
        <Button size="lg" className="w-full" onClick={onRetry}>
          <RotateCcw className="h-5 w-5" /> Try again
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

  return (
    <div className="pt-safe space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-lime">Set complete</p>
        <h1 className="text-2xl font-extrabold">{outcome.exercise.name}</h1>
        <p className="text-sm text-muted">
          {CAMERA_LABEL[outcome.camera]} · {outcome.source === 'VIDEO' ? 'From video' : 'Live'}
        </p>
      </div>

      <Card className="bg-hero flex items-center gap-5">
        <ScoreRing score={score} label="Form" />
        <div className="space-y-1">
          <p className="text-2xl font-extrabold">{scoreLabel(score)}</p>
          <p className="text-sm text-muted">
            {outcome.reps.length} reps × {outcome.weight} {unit}
          </p>
          <WeightAdvice current={outcome.weight} next={next} unit={unit} />
        </div>
      </Card>

      <Card>
        <CardTitle icon={<Lightbulb className="h-4 w-4 text-lime" />}>Focus for next set</CardTitle>
        <p className="font-semibold">{top ? top.label : 'Clean set, no mistakes found'}</p>
        <p className="mt-1 text-sm text-muted">{top?.tip ?? DEFAULT_TIP}</p>
      </Card>

      <Card>
        <CardTitle>Rep by rep</CardTitle>
        <ul className="divide-y divide-line/70">
          {outcome.reps.map((r) => (
            <li key={r.repNo} className="flex items-center gap-3 py-2.5">
              <span className="w-7 text-sm font-semibold text-muted">#{r.repNo}</span>
              <div className="flex flex-1 flex-wrap gap-1">
                {r.mistakes.length === 0 ? (
                  <Badge tone="lime">Good rep</Badge>
                ) : (
                  r.mistakes.map((m) => (
                    <Badge key={m} tone="danger">
                      {mistakeInfo(m)?.label ?? m}
                    </Badge>
                  ))
                )}
              </div>
              <span className={cn('w-10 text-right text-lg font-bold tabular-nums', r.score >= 75 ? 'text-lime' : r.score >= 50 ? 'text-orange' : 'text-danger')}>
                {Math.round(r.score)}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {outcome.source === 'VIDEO' && outcome.reps.length > 0 && (
        <Button variant="outline" className="w-full" onClick={() => downloadCsv(outcome)}>
          <Download className="h-4 w-4" /> Export reps CSV
        </Button>
      )}

      {save.isError && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{(save.error as Error).message}</p>}

      {!saved ? (
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button variant="secondary" size="lg" onClick={onRetry} disabled={save.isPending}>
            Discard
          </Button>
          <Button size="lg" onClick={doSave} loading={save.isPending}>
            Save set
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-lime">
            <CheckCircle2 className="h-4 w-4" /> Saved to your history
          </p>
          <RestTimer seconds={profile.restSec} voice={profile.voiceOn} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" onClick={onFinish}>
              Finish workout
            </Button>
            <Button size="lg" onClick={() => onNext(next)}>
              Next set <ArrowRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function WeightAdvice({ current, next, unit }: { current: number; next: number; unit: string }) {
  if (next > current)
    return (
      <Badge tone="lime">
        <ArrowUp className="h-3 w-3" /> Go up to {next} {unit}
      </Badge>
    );
  if (next < current)
    return (
      <Badge tone="orange">
        <ArrowDown className="h-3 w-3" /> Drop to {next} {unit}
      </Badge>
    );
  return (
    <Badge>
      Stay at {current} {unit}
    </Badge>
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
    <Card className="flex items-center justify-between py-3">
      <span className="flex items-center gap-2 text-sm text-muted">
        <Timer className="h-4 w-4" /> {left > 0 ? 'Rest' : 'Rest over'}
      </span>
      <span className={cn('text-2xl font-extrabold tabular-nums', left <= 0 && 'text-lime')}>
        {mm}:{ss}
      </span>
      <Button variant="ghost" size="sm" onClick={() => setLeft(left > 0 ? 0 : seconds)}>
        {left > 0 ? 'Skip' : 'Restart'}
      </Button>
    </Card>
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
