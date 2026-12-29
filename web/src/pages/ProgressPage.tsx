import { useState } from 'react';
import { ChartLine, ChevronDown, Dumbbell, Flame, Gauge, Repeat, type LucideIcon } from 'lucide-react';
import { useCatalog, useDeleteSession, useProfile, useSession, useSessions, useStats, type SessionSummary } from '@/lib/api';
import { formatDate, formatTime, streak } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { Button, Card, cn, ConfirmDialog, EmptyState, FixCard, PageHeader, RowCard, ScorePill, scoreText, Section, Spinner } from '@/components/ui';
import { MistakeIcon } from '@/components/MistakeIcon';
import { shortName, unitLabel } from '@/coach/shared';

export default function ProgressPage() {
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: sessions, isLoading, error } = useSessions();
  const { data: profile } = useProfile();
  const del = useDeleteSession();
  const [toDelete, setToDelete] = useState<SessionSummary | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const unit = unitLabel(profile);

  if (isLoading || statsLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;

  const history = sessions ?? [];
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
              {shown.map((s) => (
                <SessionRow
                  key={s.sessionId}
                  session={s}
                  unit={unit}
                  open={open === s.sessionId}
                  onToggle={() => setOpen(open === s.sessionId ? null : s.sessionId)}
                  onDelete={() => setToDelete(s)}
                />
              ))}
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

      <ConfirmDialog
        open={toDelete != null}
        title="Delete this workout?"
        body={toDelete && `${formatDate(toDelete.startedAt)}: ${toDelete.sets} set${toDelete.sets === 1 ? '' : 's'} and every rep will be removed. This cannot be undone.`}
        confirmLabel="Delete"
        loading={del.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await del.mutateAsync(toDelete.sessionId);
          setToDelete(null);
        }}
      />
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

function SessionRow({
  session: s,
  unit,
  open,
  onToggle,
  onDelete,
}: {
  session: SessionSummary;
  unit: string;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { data: detail, isLoading } = useSession(open ? s.sessionId : null);
  const { data: catalog } = useCatalog();
  const label = (code: string) => catalog?.mistakeTypes.find((m) => m.code === code)?.label ?? code;
  return (
    <div>
      <button className="flex min-h-16 w-full items-center gap-3 py-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{shortName(s.exercises ?? 'Workout')}</span>
          <span className="block text-sm text-muted">
            {formatDate(s.startedAt)}, {s.sets} set{s.sets === 1 ? '' : 's'}
            {s.source === 'VIDEO' && ', from video'}
          </span>
        </span>
        {s.avgScore != null && (
          <ScorePill score={s.avgScore}>
            {Math.round(s.avgScore)} {scoreLabel(s.avgScore)}
          </ScorePill>
        )}
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-4 pb-4">
          <p className="text-sm text-muted">
            Started {formatTime(s.startedAt)}, {s.reps} reps in total
          </p>
          {isLoading && <Spinner className="mx-auto" />}
          {detail?.sets.map((set) => {
            const mistakes = [...new Set(set.reps.flatMap((r) => r.mistakes))];
            return (
              <div key={set.setId}>
                <p className="flex justify-between gap-3 font-semibold">
                  <span>
                    {shortName(set.exerciseName)}, {set.repsCount} reps at {set.weight} {unit}
                  </span>
                  {set.setScore != null && <span className={cn('tabular-nums', scoreText(set.setScore))}>{Math.round(set.setScore)}</span>}
                </p>
                <p className="text-sm text-muted">{mistakes.length === 0 ? 'No mistakes' : mistakes.map(label).join(', ')}</p>
              </div>
            );
          })}
          <Button variant="ghost" size="sm" className="-ml-3 text-danger hover:text-danger" onClick={onDelete}>
            Delete workout
          </Button>
        </div>
      )}
    </div>
  );
}
