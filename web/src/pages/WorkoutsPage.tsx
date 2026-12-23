import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useCatalog, type SplitDay } from '@/lib/api';
import { todayDayOfWeek } from '@/lib/dates';
import { Card, cn, PageHeader, Segmented, Spinner } from '@/components/ui';
import { shortName } from '@/coach/shared';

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
  const list = catalog!.exercises.filter((e) => e.splitDay === split);

  return (
    <div className="flex flex-col gap-6">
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

      <ul>
        {list.map((e) => (
          <li key={e.exerciseId} className="border-b border-line">
            <Link to={`/workouts/${e.exerciseId}`} className="flex min-h-[84px] items-center justify-between gap-4 py-3">
              <span>
                <span className="block text-[17px] font-semibold">{shortName(e.name)}</span>
                <span className="block text-sm text-muted">{e.muscles}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-[15px] text-muted">{list.some((e) => e.liveCoach) ? 'The coach can watch these.' : 'Guide only. The coach watches push exercises for now.'}</p>

      <section>
        <h2 className="font-semibold">Your week</h2>
        <ul className="mt-2.5 grid grid-cols-7 text-center">
          {catalog!.schedule.map((d) => (
            <li key={d.dayOfWeek} aria-current={d.dayOfWeek === today ? 'date' : undefined} className={cn('text-sm', d.dayOfWeek === today ? 'font-bold text-lime' : 'text-muted')}>
              {DAY_NAMES[d.dayOfWeek - 1]}
              <span className={cn('mt-1 block', d.dayOfWeek !== today && d.splitDay !== 'REST' && 'text-ink')}>{SPLIT_NAME[d.splitDay]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
