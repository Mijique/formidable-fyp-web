import { useState } from 'react';
import { BarChart3, ChevronDown, Film, ScanLine, Trash2, Trophy, TriangleAlert } from 'lucide-react';
import { useCatalog, useDeleteSession, useProfile, useSession, useSessions, useStats, type SessionSummary } from '@/lib/api';
import { formatDate, formatTime } from '@/lib/dates';
import { Badge, Button, Card, CardTitle, cn, ConfirmDialog, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { unitLabel } from '@/coach/shared';

export default function ProgressPage() {
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: sessions, isLoading, error } = useSessions();
  const { data: profile } = useProfile();
  const del = useDeleteSession();
  const [toDelete, setToDelete] = useState<SessionSummary | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const unit = unitLabel(profile);

  if (isLoading || statsLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;

  const history = sessions ?? [];
  const chart = history.filter((s) => s.avgScore != null).slice(0, 12).reverse();

  return (
    <div className="space-y-4">
      <PageHeader title="Progress" subtitle="Your form, strength and history." />

      {history.length === 0 ? (
        <EmptyState icon={<BarChart3 className="h-10 w-10" />} title="No workouts yet">
          Finish and save a set in Live Coach to start tracking.
        </EmptyState>
      ) : (
        <>
          <Card>
            <CardTitle icon={<BarChart3 className="h-4 w-4 text-lime" />}>Form score per workout</CardTitle>
            <ScoreBars data={chart} />
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card className="p-3">
              <p className="text-[11px] font-medium text-muted">This week</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{stats?.week.reps ?? 0}</p>
              <p className="text-[11px] text-muted">reps in {stats?.week.sets ?? 0} sets</p>
            </Card>
            <Card className="p-3">
              <p className="text-[11px] font-medium text-muted">Volume, 7 days</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{Math.round(stats?.week.volume ?? 0).toLocaleString()}</p>
              <p className="text-[11px] text-muted">{unit} × reps, per dumbbell</p>
            </Card>
          </div>

          {stats && stats.records.length > 0 && (
            <Card>
              <CardTitle icon={<Trophy className="h-4 w-4 text-lime" />}>Personal records</CardTitle>
              <ul className="divide-y divide-line/70">
                {stats.records.map((r) => (
                  <li key={r.exerciseId} className="flex items-center justify-between py-2.5">
                    <span className="text-sm font-medium">{r.name}</span>
                    <span className="text-right">
                      <span className="font-bold tabular-nums">
                        {r.bestWeight} {unit}
                      </span>
                      {r.bestScore != null && <span className="ml-2 text-xs text-muted">best form {Math.round(r.bestScore)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {stats && stats.topMistakes.length > 0 && (
            <Card>
              <CardTitle icon={<TriangleAlert className="h-4 w-4 text-orange" />}>Mistakes to work on</CardTitle>
              <ul className="space-y-3">
                {stats.topMistakes.map((m) => (
                  <li key={m.code}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium">{m.label}</span>
                      <span className="tabular-nums text-muted">{m.count}×</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-orange" style={{ width: `${(m.count / stats.topMistakes[0].count) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div>
            <p className="mb-2 mt-2 text-xs font-semibold uppercase tracking-wider text-muted">History</p>
            <div className="space-y-2">
              {history.map((s) => (
                <SessionRow
                  key={s.sessionId}
                  session={s}
                  unit={unit}
                  open={open === s.sessionId}
                  onToggle={() => setOpen(open === s.sessionId ? null : s.sessionId)}
                  onDelete={() => setToDelete(s)}
                />
              ))}
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={toDelete != null}
        title="Delete this workout?"
        body={toDelete && `${formatDate(toDelete.startedAt)}: ${toDelete.sets} sets and all their reps will be removed. This cannot be undone.`}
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

function ScoreBars({ data }: { data: SessionSummary[] }) {
  if (data.length === 0) return <p className="text-sm text-muted">No scored sets yet.</p>;
  return (
    <div className="flex h-36 items-end gap-1.5">
      {data.map((s) => {
        const v = Math.round(s.avgScore ?? 0);
        return (
          <div key={s.sessionId} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] font-semibold tabular-nums text-muted">{v}</span>
            <div
              className={cn('w-full max-w-8 rounded-t-lg', v >= 75 ? 'bg-lime' : v >= 50 ? 'bg-orange' : 'bg-danger')}
              style={{ height: `${Math.max(4, v)}%` }}
              title={`${formatDate(s.startedAt)}: ${v}`}
            />
            <span className="text-[9px] text-muted">{new Date(s.startedAt).getDate()}</span>
          </div>
        );
      })}
    </div>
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
    <Card className="p-0">
      <button className="flex w-full items-center gap-3 p-4 text-left" onClick={onToggle} aria-expanded={open}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-muted">
          {s.source === 'VIDEO' ? <Film className="h-5 w-5" /> : <ScanLine className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{s.exercises ?? 'Workout'}</p>
          <p className="text-xs text-muted">
            {formatDate(s.startedAt)}, {formatTime(s.startedAt)} · {s.sets} sets · {s.reps} reps
            {s.maxWeight != null && ` · ${s.maxWeight} ${unit}`}
          </p>
        </div>
        <span className="text-xl font-extrabold tabular-nums text-lime">{s.avgScore == null ? '--' : Math.round(s.avgScore)}</span>
        <ChevronDown className={cn('h-4 w-4 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-line/70 p-4">
          {isLoading && <Spinner className="mx-auto" />}
          {detail?.sets.map((set) => (
            <div key={set.setId} className="rounded-2xl bg-surface-2 p-3">
              <div className="flex justify-between text-sm">
                <span className="font-semibold">
                  Set {set.setNo}: {set.repsCount} × {set.weight} {unit}
                </span>
                <span className="font-bold tabular-nums">{set.setScore == null ? '--' : Math.round(set.setScore)}</span>
              </div>
              <p className="text-xs text-muted">{set.exerciseName}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {[...new Set(set.reps.flatMap((r) => r.mistakes))].map((m) => (
                  <Badge key={m} tone="danger">
                    {label(m)}
                  </Badge>
                ))}
                {set.reps.every((r) => r.mistakes.length === 0) && <Badge tone="lime">No mistakes</Badge>}
              </div>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="text-danger hover:text-danger" onClick={onDelete}>
            <Trash2 className="h-4 w-4" /> Delete workout
          </Button>
        </div>
      )}
    </Card>
  );
}
