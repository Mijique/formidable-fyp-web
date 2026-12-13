import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, ChevronDown, ListOrdered, ScanLine } from 'lucide-react';
import { CAMERA_LABEL } from '@/ai/types';
import { useCatalog, type Exercise, type SplitDay } from '@/lib/api';
import { todayDayOfWeek } from '@/lib/dates';
import { Badge, Button, Card, cn, PageHeader, Segmented, Spinner } from '@/components/ui';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function WorkoutsPage() {
  const { data: catalog, isLoading, error } = useCatalog();
  const todaySplit = catalog?.schedule.find((d) => d.dayOfWeek === todayDayOfWeek())?.splitDay;
  const [chosen, setSplit] = useState<SplitDay | null>(null);
  // Default to today's split once the schedule has loaded.
  const split: SplitDay = chosen ?? (todaySplit && todaySplit !== 'REST' ? todaySplit : 'PUSH');
  const [open, setOpen] = useState<string | null>(null);

  if (isLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;
  const list = catalog!.exercises.filter((e) => e.splitDay === split);

  return (
    <div className="space-y-4">
      <PageHeader title="Workouts" subtitle="Push / Pull / Legs, six days a week." />

      <div className="grid grid-cols-7 gap-1.5">
        {catalog!.schedule.map((d) => (
          <div
            key={d.dayOfWeek}
            className={cn(
              'rounded-2xl border py-2 text-center',
              d.dayOfWeek === todayDayOfWeek() ? 'border-lime bg-lime-soft' : 'border-line/70 bg-surface',
            )}
          >
            <p className="text-[10px] font-semibold text-muted">{DAY_NAMES[d.dayOfWeek - 1]}</p>
            <p className={cn('text-[11px] font-bold', d.splitDay === 'REST' ? 'text-muted' : 'text-ink')}>{d.splitDay === 'REST' ? 'Rest' : d.splitDay[0] + d.splitDay.slice(1).toLowerCase()}</p>
          </div>
        ))}
      </div>

      <Segmented
        value={split}
        onChange={(v) => {
          setSplit(v);
          setOpen(null);
        }}
        options={[
          { value: 'PUSH', label: 'Push' },
          { value: 'PULL', label: 'Pull' },
          { value: 'LEG', label: 'Legs' },
        ]}
      />

      <div className="space-y-3">
        {list.map((e) => (
          <ExerciseCard key={e.exerciseId} exercise={e} open={open === e.exerciseId} onToggle={() => setOpen(open === e.exerciseId ? null : e.exerciseId)} />
        ))}
      </div>
    </div>
  );
}

function ExerciseCard({ exercise: e, open, onToggle }: { exercise: Exercise; open: boolean; onToggle: () => void }) {
  return (
    <Card className="p-0">
      <button className="flex w-full items-center gap-3 p-4 text-left" onClick={onToggle} aria-expanded={open}>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold">{e.name}</p>
            {e.liveCoach && (
              <Badge tone="lime">
                <ScanLine className="h-3 w-3" /> Live Coach
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted">{e.muscles}</p>
        </div>
        <ChevronDown className={cn('h-5 w-5 text-muted transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="space-y-4 border-t border-line/70 p-4">
          {e.benchAngleMin != null && e.benchAngleMax != null && (
            <p className="text-sm">
              <span className="text-muted">Bench angle:</span> <span className="font-semibold">{e.benchAngleMin}° to {e.benchAngleMax}°</span>
            </p>
          )}

          {e.steps.length > 0 && (
            <Section icon={<ListOrdered className="h-4 w-4" />} title="How to do it">
              <ol className="space-y-2">
                {e.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-lime">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          {e.commonMistakes.length > 0 && (
            <Section icon={<AlertTriangle className="h-4 w-4" />} title="Common mistakes">
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                {e.commonMistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </Section>
          )}

          {e.rules.length > 0 && (
            <Section icon={<BookOpen className="h-4 w-4" />} title="What the AI checks">
              <ul className="space-y-2">
                {e.rules.map((r) => (
                  <li key={r.ruleId} className="rounded-2xl bg-surface-2 p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">{r.message}</p>
                      <Badge className="shrink-0">{r.cameraPosition === 'BOTH' ? 'Any camera' : CAMERA_LABEL[r.cameraPosition]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">Source: {r.source}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {e.liveCoach && (
            <Link to={`/coach?exercise=${e.exerciseId}`}>
              <Button className="w-full">
                <ScanLine className="h-5 w-5" /> Coach me on this
              </Button>
            </Link>
          )}
        </div>
      )}
    </Card>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}
