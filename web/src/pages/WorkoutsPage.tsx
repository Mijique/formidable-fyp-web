import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useCatalog, type Exercise, type SplitDay } from '@/lib/api';
import { todayDayOfWeek } from '@/lib/dates';
import { Card, cn, PageHeader, RowCard, Section, Segmented, Spinner } from '@/components/ui';
import { ExercisePicture } from '@/components/ExercisePicture';
import { benchFirst, shortName } from '@/coach/shared';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SPLIT_NAME = { PUSH: 'Push', PULL: 'Pull', LEG: 'Legs', REST: 'Rest' } as const;

export default function WorkoutsPage() {
  const { data: catalog, isLoading, error } = useCatalog();
  const today = todayDayOfWeek();
  const todaySplit = catalog?.schedule.find((d) => d.dayOfWeek === today)?.splitDay;
  const [chosen, setSplit] = useState<SplitDay | null>(null);
  // Default to today's split once the schedule has loaded.
  const split: SplitDay = chosen ?? (todaySplit && todaySplit !== 'REST' ? todaySplit : 'PUSH');

  if (isLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;
  const list = benchFirst(catalog!.exercises.filter((e) => e.splitDay === split));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Exercises" />
      <Segmented
        value={split}
        onChange={setSplit}
        options={[
          { value: 'PUSH', label: 'Push' },
          { value: 'PULL', label: 'Pull' },
          { value: 'LEG', label: 'Legs' },
        ]}
      />

      <RowCard>
        {list.map((e) => (
          <ExerciseRow key={e.exerciseId} exercise={e} />
        ))}
      </RowCard>
      {!list.some((e) => e.liveCoach) && <p className="text-[15px] text-muted">Guide only. The coach does not watch these yet.</p>}

      <Section title="Your week">
        <Card className="p-2">
          <ul className="grid grid-cols-7 text-center">
            {catalog!.schedule.map((d) => (
              <li
                key={d.dayOfWeek}
                aria-current={d.dayOfWeek === today ? 'date' : undefined}
                className={cn('rounded-[10px] py-2 text-sm', d.dayOfWeek === today ? 'bg-lime-soft font-semibold text-lime' : 'text-muted')}
              >
                {DAY_NAMES[d.dayOfWeek - 1]}
                <span className={cn('block font-semibold', d.dayOfWeek !== today && d.splitDay !== 'REST' && 'text-ink')}>{SPLIT_NAME[d.splitDay]}</span>
              </li>
            ))}
          </ul>
        </Card>
      </Section>
    </div>
  );
}

/** Picture, name and muscles of an exercise, linking to its guide. */
export function ExerciseRow({ exercise: e }: { exercise: Exercise }) {
  return (
    <Link to={`/workouts/${e.exerciseId}`} className="flex min-h-[68px] items-center gap-3 py-2">
      <ExercisePicture exerciseId={e.exerciseId} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{shortName(e.name)}</span>
        <span className="block text-sm text-muted">{e.muscles}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}
