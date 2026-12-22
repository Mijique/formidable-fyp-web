import { useState } from 'react';
import { ChartLine, ChevronDown } from 'lucide-react';
import { useCatalog, useDeleteSession, useProfile, useSession, useSessions, useStats, type SessionSummary } from '@/lib/api';
import { formatDate, formatTime, streak } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { Button, Card, cn, ConfirmDialog, EmptyState, PageHeader, scoreText, Spinner } from '@/components/ui';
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
    <div className="flex flex-col gap-7">
      <PageHeader
        title={scores.length > 1 && latest > first ? 'Your form is improving' : 'Progress'}
        subtitle={scores.length > 1 ? `From ${first} to ${latest} over ${scores.length} workouts.` : undefined}
      />

      {history.length === 0 ? (
        <EmptyState icon={<ChartLine className="h-10 w-10" />} title="No workouts yet">
          Save a set with the coach and your progress shows here.
        </EmptyState>
      ) : (
        <>
          {scores.length > 1 && <ScoreLine scores={scores} />}

          {stats && stats.topMistakes.length > 0 && (
            <section>
              <h2 className="font-semibold">Most common mistake</h2>
              <p className="mt-1 text-xl font-bold">{stats.topMistakes[0].label}</p>
              <ul className="mt-1 text-muted">
                {stats.topMistakes.map((m, i) => (
                  <li key={m.code}>{i === 0 ? `Found in ${m.count} reps` : `${m.label}: ${m.count} reps`}</li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="font-semibold">Past workouts</h2>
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
              <Button variant="link" className="w-full" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show fewer' : `Show all ${history.length}`}
              </Button>
            )}
          </section>

          <section>
            <h2 className="font-semibold">Last 7 days</h2>
            <dl>
              {stats?.avgScore7d != null && <Fact name="Average form" value={Math.round(stats.avgScore7d)} />}
              <Fact name="Sets and reps" value={`${stats?.week.sets ?? 0} sets, ${stats?.week.reps ?? 0} reps`} />
              <Fact name="Weight lifted per arm" value={`${Math.round(stats?.week.volume ?? 0).toLocaleString()} ${unit}`} />
              <Fact name="Day streak" value={days} />
            </dl>
          </section>

          {stats && stats.records.length > 0 && (
            <section>
              <h2 className="font-semibold">Heaviest dumbbells</h2>
              <dl>
                {stats.records.map((r) => (
                  <Fact key={r.exerciseId} name={shortName(r.name)} value={`${r.bestWeight} ${unit}${r.bestScore == null ? '' : `, best form ${Math.round(r.bestScore)}`}`} />
                ))}
              </dl>
            </section>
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

function Fact({ name, value }: { name: string; value: React.ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 border-b border-line">
      <dt className="text-muted">{name}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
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
      <text x="314" y={y(scores[last]) - 14} textAnchor="end" fontSize="20" fontWeight="700" fill="var(--color-ink)">
        {scores[last]}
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
    <div className="border-b border-line">
      <button className="flex min-h-16 w-full items-center gap-3 py-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold">{shortName(s.exercises ?? 'Workout')}</span>
          <span className="block text-sm text-muted">
            {formatDate(s.startedAt)}, {s.sets} set{s.sets === 1 ? '' : 's'}
            {s.source === 'VIDEO' && ', from video'}
          </span>
        </span>
        {s.avgScore != null && (
          <span className={cn('shrink-0 font-bold', scoreText(s.avgScore))}>
            {Math.round(s.avgScore)} {scoreLabel(s.avgScore)}
          </span>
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
