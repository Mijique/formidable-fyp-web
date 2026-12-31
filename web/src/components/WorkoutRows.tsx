import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useCatalog, useDeleteSession, useEditWeight, useProfile, useSession, type SessionSummary } from '@/lib/api';
import { formatDate, formatTime } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { Button, cn, ConfirmDialog, ScorePill, scoreText, Spinner } from '@/components/ui';
import { WeightEdit } from '@/components/WeightEdit';
import { shortName, unitLabel } from '@/coach/shared';

/** Saved workouts that open to show their sets, for inside a RowCard. */
export function WorkoutRows({ sessions, timeOnly }: { sessions: SessionSummary[]; timeOnly?: boolean }) {
  const del = useDeleteSession();
  const [toDelete, setToDelete] = useState<SessionSummary | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {sessions.map((s) => (
        <SessionRow
          key={s.sessionId}
          session={s}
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
  timeOnly,
  open,
  onToggle,
  onDelete,
}: {
  session: SessionSummary;
  timeOnly?: boolean;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { data: detail, isLoading } = useSession(open ? s.sessionId : null);
  const { data: catalog } = useCatalog();
  const { data: profile } = useProfile();
  const editWeight = useEditWeight();
  const label = (code: string) => catalog?.mistakeTypes.find((m) => m.code === code)?.label ?? code;
  // One workout can hold more than one exercise. Then each set also says which one it is.
  const mixed = new Set(detail?.sets.map((set) => set.exerciseName)).size > 1;
  return (
    <div>
      <button className="flex min-h-16 w-full items-center gap-3 py-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{shortName(s.exercises ?? 'Workout')}</span>
          <span className="block text-sm text-muted">
            {timeOnly ? formatTime(s.startedAt) : formatDate(s.startedAt)} · {s.sets}&nbsp;set{s.sets === 1 ? '' : 's'} · {s.reps}&nbsp;rep{s.reps === 1 ? '' : 's'}
            {s.source === 'VIDEO' && ' · From\u00a0video'}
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
        <div className="space-y-2 border-t border-line pb-2 pt-4">
          {isLoading && <Spinner className="mx-auto" />}
          {detail && (
            <ul className="space-y-2">
              {detail.sets.map((set, i) => {
                const mistakes = [...new Set(set.reps.flatMap((r) => r.mistakes))];
                return (
                  <li key={set.setId} className="flex items-center gap-1 rounded-xl bg-surface-2/60 py-3 pl-3.5 pr-1">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        Set {i + 1} · {set.repsCount} rep{set.repsCount === 1 ? '' : 's'} at {set.weight}&nbsp;{unitLabel(profile)}
                      </p>
                      <p className="text-sm text-muted">
                        {mixed && `${shortName(set.exerciseName)} · `}
                        {mistakes.length === 0 ? 'No mistakes' : mistakes.map(label).join(', ')}
                      </p>
                    </div>
                    {set.setScore != null && <span className={cn('text-lg font-bold tabular-nums', scoreText(set.setScore))}>{Math.round(set.setScore)}</span>}
                    <WeightEdit iconOnly weight={set.weight} onSave={(weight) => editWeight.mutateAsync({ setId: set.setId, weight })} />
                  </li>
                );
              })}
            </ul>
          )}
          <Button variant="ghost" size="sm" className="mx-auto flex font-semibold text-danger hover:text-danger" onClick={onDelete}>
            Delete workout
          </Button>
        </div>
      )}
    </div>
  );
}
