import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useCatalog, type Exercise } from '@/lib/api';
import { PageHeader } from '@/components/ui';
import { DAY, DayCard, type TrainingDay } from '@/components/DayCard';
import { ExercisePicture } from '@/components/ExercisePicture';
import { Loading } from '@/components/Loading';
import { shortName } from '@/coach/shared';
import { exercisesOn } from '@/lib/split';

const DAYS: TrainingDay[] = ['PUSH', 'PULL', 'LEG'];

/** The three kinds of exercises, or the exercises of one day of the weekly plan when ?day= is set. */
export default function WorkoutsPage() {
  const query = useCatalog();
  const catalog = query.data;
  const [params] = useSearchParams();
  const day = (Object.keys(DAY) as TrainingDay[]).find((d) => d === params.get('day'));

  if (!catalog) return <Loading queries={[query]} />;

  if (day) {
    const list = exercisesOn(day, catalog.exercises);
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
        {DAYS.map((d, i) => (
          <DayCard key={d} split={d} left={i % 2 === 1} />
        ))}
      </div>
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
