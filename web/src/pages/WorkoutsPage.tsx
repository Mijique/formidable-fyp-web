import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useCatalog, type Exercise } from '@/lib/api';
import { todayDayOfWeek } from '@/lib/dates';
import { Card, cn, PageHeader, Section, Spinner } from '@/components/ui';
import { DAY, DayCard, type TrainingDay } from '@/components/DayCard';
import { ExercisePicture } from '@/components/ExercisePicture';
import { benchFirst, shortName } from '@/coach/shared';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SPLIT_NAME = { PUSH: 'Push', PULL: 'Pull', LEG: 'Legs', REST: 'Rest' } as const;
const DAYS: TrainingDay[] = ['PUSH', 'PULL', 'LEG'];

/** The three training days, or the exercises of one day when ?day= is set. */
export default function WorkoutsPage() {
  const { data: catalog, isLoading, error } = useCatalog();
  const [params] = useSearchParams();
  const today = todayDayOfWeek();
  const day = DAYS.find((d) => d === params.get('day'));

  if (isLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;

  if (day) {
    const list = benchFirst(catalog!.exercises.filter((e) => e.splitDay === day));
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={DAY[day].title} subtitle={DAY[day].body} back={{ to: '/workouts', label: 'Back to Exercises' }} />
        <div className="space-y-3">
          {list.map((e) => (
            <ExerciseRow key={e.exerciseId} exercise={e} />
          ))}
        </div>
        {!list.some((e) => e.liveCoach) && <p className="text-[15px] text-muted">Guide only. The coach does not watch these yet.</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Exercises" />
      <div className="space-y-3.5">
        {DAYS.map((d, i) => {
          const count = catalog!.exercises.filter((e) => e.splitDay === d).length;
          return <DayCard key={d} split={d} left={i % 2 === 1} note={`${count} exercise${count === 1 ? '' : 's'}`} />;
        })}
      </div>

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
    <Link to={`/workouts/${e.exerciseId}`} className="flex items-center gap-3.5 rounded-[18px] bg-surface p-2.5 pr-3.5">
      <ExercisePicture exerciseId={e.exerciseId} />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-snug">{shortName(e.name)}</span>
        <span className="mt-0.5 block text-sm text-muted">{e.muscles}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}
