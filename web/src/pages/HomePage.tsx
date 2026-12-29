import { Link } from 'react-router-dom';
import { UserRound, Video } from 'lucide-react';
import { useCatalog, useStats } from '@/lib/api';
import { todayDayOfWeek } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { buttonVariants, Card, FixCard, Section, Stat } from '@/components/ui';
import { DAY, DayCard } from '@/components/DayCard';
import { Loading } from '@/components/Loading';
import { MistakeIcon } from '@/components/MistakeIcon';
import { benchFirst } from '@/coach/shared';
import { ExerciseRow } from './WorkoutsPage';

export default function HomePage() {
  const catalogQuery = useCatalog();
  const catalog = catalogQuery.data;
  const { data: stats } = useStats();

  const top = (
    <div className="pt-safe flex items-center justify-between">
      <img src="/logo.svg" alt="Formidable" className="h-9 w-auto" />
      <Link to="/profile" aria-label="Profile" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-2">
        <UserRound className="h-6 w-6 text-lime" />
      </Link>
    </div>
  );
  if (!catalog) {
    return (
      <div className="flex flex-1 flex-col">
        {top}
        <Loading queries={[catalogQuery]} />
      </div>
    );
  }

  const split = catalog.schedule.find((d) => d.dayOfWeek === todayDayOfWeek())?.splitDay ?? 'PUSH';
  const list = benchFirst(catalog.exercises.filter((e) => e.splitDay === split));
  const focus = stats?.topMistakes[0];
  const score = stats?.avgScore7d;

  return (
    <div className="flex flex-1 flex-col gap-5">
      {top}
      {split === 'REST' ? (
        <header>
          <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight">Rest day</h1>
          <p className="mt-0.5 text-[15px] text-muted">Recovery is training too.</p>
        </header>
      ) : (
        <DayCard split={split} note={DAY[split].body} heading="h1" />
      )}
      <Link to={list[0] ? `/coach?exercise=${list[0].exerciseId}` : '/coach'} className={buttonVariants({ size: 'lg' })}>
        <Video aria-hidden="true" className="h-6 w-6" />
        Start coaching
      </Link>

      {score != null && stats && (
        <Card className="flex gap-4">
          <Stat label="Form this week" value={Math.round(score)} note={scoreLabel(score)} />
          <div className="w-px bg-line" />
          <Stat label="This week" value={`${stats.week.sets} set${stats.week.sets === 1 ? '' : 's'}`} note={`${stats.week.reps} reps`} />
        </Card>
      )}

      <FixCard
        good={!focus}
        icon={focus ? <MistakeIcon code={focus.code} className="h-6 w-6" /> : <Video aria-hidden="true" className="h-6 w-6" />}
        label={focus ? 'Fix this next' : 'Your first set'}
        title={focus ? focus.label : 'Let the coach watch you lift'}>
        {focus ? focus.tip : 'It counts your reps, scores your form and tells you what to fix.'}
      </FixCard>

      {list.length > 0 && (
        <Section title="Today's exercises">
          <div className="space-y-3">
            {list.slice(0, 3).map((e) => (
              <ExerciseRow key={e.exerciseId} exercise={e} />
            ))}
            {list.length > 3 && (
              <Link to={`/workouts?day=${split}`} className="flex min-h-12 items-center justify-center font-semibold text-lime">
                See all {list.length}
              </Link>
            )}
          </div>
        </Section>
      )}
    </div>
  );
}
