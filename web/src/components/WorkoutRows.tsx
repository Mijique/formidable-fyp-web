import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useCatalog, useDeleteSession, useSession, type SessionSummary } from '@/lib/api';
import { formatDate, formatTime } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { Button, cn, ConfirmDialog, ScorePill, scoreText, Spinner } from '@/components/ui';
import { shortName } from '@/coach/shared';

/** Saved workouts that open to show their sets, for inside a RowCard. */
export function WorkoutRows({ sessions, unit, timeOnly }: { sessions: SessionSummary[]; unit: string; timeOnly?: boolean }) {
  const del = useDeleteSession();
  const [toDelete, setToDelete] = useState<SessionSummary | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {sessions.map((s) => (
        <SessionRow
          key={s.sessionId}
          session={s}
          unit={unit}
          timeOnly={timeOnly}
          open={open === s.sessionId}
          onToggle={() => setOpen(open === s.sessionId ? null : s.sessionId)}
          onDelete={() => setToDelete(s)}
        />
      ))}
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
    </>
  );
}

function SessionRow({
  session: s,
  unit,
  timeOnly,
  open,
  onToggle,
  onDelete,
}: {
  session: SessionSummary;
  unit: string;
  timeOnly?: boolean;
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
            {timeOnly ? formatTime(s.startedAt) : formatDate(s.startedAt)}, {s.sets} set{s.sets === 1 ? '' : 's'}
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
