import { useState } from 'react';
import { ChartLine, ChevronDown, Dumbbell, Flame, Gauge, Repeat, type LucideIcon } from 'lucide-react';
import { useProfile, useSessions, useStats, useStreak } from '@/lib/api';
import { scoreLabel } from '@/ai/scoring';
import { Card, cn, EmptyState, FixCard, PageHeader, RowCard, ScorePill, Section } from '@/components/ui';
import { MistakeIcon } from '@/components/MistakeIcon';
import { Loading } from '@/components/Loading';
import { LongList } from '@/components/LongList';
import { PeakLine } from '@/components/PeakLine';
import { WorkoutRows } from '@/components/WorkoutRows';
import { shortName, unitLabel } from '@/coach/shared';

export default function ProgressPage() {
  const statsQuery = useStats();
  const sessionsQuery = useSessions();
  const stats = statsQuery.data;
  const { data: profile } = useProfile();
  const { data: streak } = useStreak();
  const unit = unitLabel(profile);

  if (!sessionsQuery.data || !stats) return <Loading queries={[sessionsQuery, statsQuery]} />;

  const history = sessionsQuery.data;
  const scores = history.filter((s) => s.avgScore != null).slice(0, 12).reverse().map((s) => Math.round(s.avgScore!));
  const first = scores[0];
  const latest = scores[scores.length - 1];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Progress" subtitle={scores.length > 1 && latest > first ? 'Your form is improving' : undefined} />

      {history.length === 0 ? (
        <EmptyState icon={<ChartLine className="h-10 w-10" />} title="No workouts yet">
          Save a set with the coach and your progress shows here.
        </EmptyState>
      ) : (
        <>
          {scores.length > 0 && (
            <Card className="peak-card">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold leading-snug">Form score</h2>
                <ScorePill score={latest}>{scoreLabel(latest)}</ScorePill>
              </div>
              {scores.length > 1 && <PeakLine name="Form score" values={scores} minRange={30} />}
              <div className="mt-4 pb-5 text-center">
                <p className="text-sm font-medium text-muted">Latest workout</p>
                <p className="mt-1 text-[56px] font-bold leading-none tracking-tight">{latest}</p>
                {scores.length > 1 && (
                  <p className="mt-2 text-[15px] text-muted">
                    {latest > first ? 'Up' : latest < first ? 'Down' : 'Same as'} {latest === first ? 'your first' : `from ${first}`} over {scores.length} workouts
                  </p>
                )}
              </div>
            </Card>
          )}

          {stats && stats.topMistakes.length > 0 && (
            <FixCard icon={<MistakeIcon code={stats.topMistakes[0].code} className="h-6 w-6" />} label="Most common mistake" title={stats.topMistakes[0].label}>
              Found in {stats.topMistakes[0].count} rep{stats.topMistakes[0].count === 1 ? '' : 's'}.
              {stats.topMistakes[1] && ` Next: ${stats.topMistakes[1].label.toLowerCase()}, ${stats.topMistakes[1].count} rep${stats.topMistakes[1].count === 1 ? '' : 's'}.`}
            </FixCard>
          )}

          <Section title="Past workouts">
            <LongList total={history.length}>{(limit) => <WorkoutRows sessions={history.slice(0, limit)} />}</LongList>
          </Section>

          <Section title="This week">
            <RowCard>
              {stats?.avgScore7d != null && <Fact icon={Gauge} name="Average form" value={Math.round(stats.avgScore7d)} />}
              <Fact icon={Repeat} name="Sets and reps" value={`${stats?.week.sets ?? 0} sets, ${stats?.week.reps ?? 0} reps`} />
              <Fact icon={Dumbbell} name="Weight lifted" value={`${Math.round(stats?.week.volume ?? 0).toLocaleString()} ${unit}`} />
              <Fact icon={Flame} name="Day streak" value={streak?.days ?? 0} />
            </RowCard>
          </Section>

          {stats && stats.records.length > 0 && (
            <Section title="Strength progress">
              <LongList total={stats.records.length}>
                {(limit) =>
                  stats.records
                    .slice(0, limit)
                    .map((r) => <StrengthRow key={r.exerciseId} name={shortName(r.name)} best={r.bestWeight} history={r.history ?? []} unit={unit} />)
                }
              </LongList>
            </Section>
          )}
        </>
      )}
    </div>
  );
}

function Fact({ name, value, icon: Icon }: { name: string; value: React.ReactNode; icon?: LucideIcon }) {
  return (
    <p className="flex min-h-[50px] items-center justify-between gap-4">
      <span className="flex items-center gap-3 text-[15px] text-muted">
        {Icon && <Icon aria-hidden="true" className="h-5 w-5 text-lime" />}
        {name}
      </span>
      <span className="text-right font-semibold">{value}</span>
    </p>
  );
}

/** Heaviest weight of one exercise. Opens to show how it changed from workout to workout. */
function StrengthRow({ name, best, history, unit }: { name: string; best: number; history: { date: string; weight: number }[]; unit: string }) {
  const [open, setOpen] = useState(false);
  const gain = history.length > 0 ? Math.round((best - history[0].weight) * 100) / 100 : 0;
  const shown = history.slice(-12);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{name}</span>
          {history.length > 0 && (
            <span className="block text-sm text-muted">
              {gain > 0 && <span className="font-semibold text-lime">+{gain} {unit} </span>}
              {gain > 0 ? 'since' : history.length > 1 ? 'No increase since' : 'First workout'} {shortDate(history[0].date)}
            </span>
          )}
        </span>
        <span className="font-bold">
          {best} {unit}
        </span>
        <ChevronDown aria-hidden="true" className={cn('h-5 w-5 shrink-0 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="pb-4">
          {shown.length > 1 ? (
            <>
              <PeakLine name={`Heaviest ${name.toLowerCase()} in ${unit}`} values={shown.map((p) => p.weight)} unit={` ${unit}`} minRange={10} />
              <p className="flex justify-between text-sm text-muted">
                <span>{shortDate(shown[0].date)}</span>
                <span>{shortDate(shown[shown.length - 1].date)}</span>
              </p>
            </>
          ) : (
            <p className="text-[15px] text-muted">Save this exercise in another workout to see your progress.</p>
          )}
        </div>
      )}
    </div>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
