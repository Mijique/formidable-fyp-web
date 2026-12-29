import { useState } from 'react';
import { ChartLine, Dumbbell, Flame, Gauge, Repeat, type LucideIcon } from 'lucide-react';
import { useProfile, useSessions, useStats } from '@/lib/api';
import { streak } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { Card, EmptyState, FixCard, PageHeader, RowCard, ScorePill, Section } from '@/components/ui';
import { MistakeIcon } from '@/components/MistakeIcon';
import { Loading } from '@/components/Loading';
import { WorkoutRows } from '@/components/WorkoutRows';
import { shortName, unitLabel } from '@/coach/shared';

export default function ProgressPage() {
  const statsQuery = useStats();
  const sessionsQuery = useSessions();
  const stats = statsQuery.data;
  const { data: profile } = useProfile();
  const [showAll, setShowAll] = useState(false);
  const unit = unitLabel(profile);

  if (!sessionsQuery.data || !stats) return <Loading queries={[sessionsQuery, statsQuery]} />;

  const history = sessionsQuery.data;
  const scores = history.filter((s) => s.avgScore != null).slice(0, 12).reverse().map((s) => Math.round(s.avgScore!));
  const first = scores[0];
  const latest = scores[scores.length - 1];
  const days = streak(stats?.activity.map((a) => new Date(a).getTime()) ?? []);
  const shown = showAll ? history : history.slice(0, 3);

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
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-medium text-muted">Latest form score</h2>
                  <p className="mt-1 text-[44px] font-bold leading-none tracking-tight">{latest}</p>
                </div>
                <ScorePill score={latest}>{scoreLabel(latest)}</ScorePill>
              </div>
              {scores.length > 1 && (
                <>
                  <p className="mt-2 text-[15px] text-muted">
                    {latest > first ? 'Up' : latest < first ? 'Down' : 'Same as'} {latest === first ? 'your first' : `from ${first}`} over {scores.length} workouts
                  </p>
                  <ScoreLine scores={scores} />
                </>
              )}
            </Card>
          )}

          {stats && stats.topMistakes.length > 0 && (
            <FixCard icon={<MistakeIcon code={stats.topMistakes[0].code} className="h-6 w-6" />} label="Most common mistake" title={stats.topMistakes[0].label}>
              Found in {stats.topMistakes[0].count} rep{stats.topMistakes[0].count === 1 ? '' : 's'}.
              {stats.topMistakes[1] && ` Next: ${stats.topMistakes[1].label.toLowerCase()}, ${stats.topMistakes[1].count} rep${stats.topMistakes[1].count === 1 ? '' : 's'}.`}
            </FixCard>
          )}

          <Section title="Past workouts">
            <RowCard>
              <WorkoutRows sessions={shown} unit={unit} />
              {history.length > 3 && (
                <button type="button" className="min-h-12 w-full font-semibold text-lime" onClick={() => setShowAll(!showAll)}>
                  {showAll ? 'Show fewer' : `Show all ${history.length}`}
                </button>
              )}
            </RowCard>
          </Section>

          <Section title="Last 7 days">
            <RowCard>
              {stats?.avgScore7d != null && <Fact icon={Gauge} name="Average form" value={Math.round(stats.avgScore7d)} />}
              <Fact icon={Repeat} name="Sets and reps" value={`${stats?.week.sets ?? 0} sets, ${stats?.week.reps ?? 0} reps`} />
              <Fact icon={Dumbbell} name="Weight lifted" value={`${Math.round(stats?.week.volume ?? 0).toLocaleString()} ${unit}`} />
              <Fact icon={Flame} name="Day streak" value={days} />
            </RowCard>
          </Section>

          {stats && stats.records.length > 0 && (
            <Section title="Heaviest weights">
              <RowCard>
                {stats.records.map((r) => (
                  <Fact key={r.exerciseId} name={shortName(r.name)} value={`${r.bestWeight} ${unit}`} />
                ))}
              </RowCard>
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

/** Form score per workout, oldest to newest, on a fixed 0-100 scale. */
function ScoreLine({ scores }: { scores: number[] }) {
  const x = (i: number) => 14 + (i * 290) / (scores.length - 1);
  const y = (v: number) => 140 - v * 1.1;
  const last = scores.length - 1;
  return (
    <svg role="img" aria-label={`Form score per workout: ${scores.join(', ')}`} viewBox="0 0 318 150" className="block w-full" fill="none">
      <path d="M0 141H318" stroke="var(--color-line)" />
      <path d={`M${scores.map((v, i) => `${x(i)} ${y(v)}`).join('L')}`} stroke="var(--color-lime)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {scores.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r={i === last ? 7 : 4} fill="var(--color-lime)" />
      ))}
      <text x="4" y={y(scores[0]) - 14} fontSize="15" fontWeight="600" fill="var(--color-muted)">
        {scores[0]}
      </text>
    </svg>
  );
}
