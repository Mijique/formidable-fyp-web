import { Link } from 'react-router-dom';
import { Gauge, Repeat, UserRound, Video } from 'lucide-react';
import { useCatalog, useProfile, useSessions, useStats } from '@/lib/api';
import { scoreLabel } from '@/ai/scoring';
import { buttonVariants, Card, FixCard, Section, Stat } from '@/components/ui';
import { DayCard } from '@/components/DayCard';
import { Loading } from '@/components/Loading';
import { MuscleChart } from '@/components/MuscleChart';
import { PunchCard, StreakEnded } from '@/components/Streak';
import { WeekCard } from '@/components/WeekCard';
import { muscleWeek } from '@/lib/muscles';
import { exercisesOn, scheduleOf, todaySplit } from '@/lib/split';
import { ExerciseRow } from './WorkoutsPage';

export default function HomePage() {
  const catalogQuery = useCatalog();
  const catalog = catalogQuery.data;
  const profileQuery = useProfile();
  const profile = profileQuery.data;
  const { data: stats } = useStats();
  const { data: sessions } = useSessions();

  const top = (
    <div className="pt-safe flex items-center justify-between">
      <img src="/logo.svg" alt="Formidable" className="h-9 w-auto" />
      <Link to="/profile" aria-label="Profile" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-2">
        <UserRound className="h-6 w-6 text-lime" />
      </Link>
    </div>
  );
  if (!catalog || !profile) {
    return (
      <div className="flex flex-1 flex-col">
        {top}
        <Loading queries={[catalogQuery, profileQuery]} />
      </div>
    );
  }

  const schedule = scheduleOf(profile, catalog);
  const split = todaySplit(schedule);
  const list = exercisesOn(split, catalog.exercises);
  const score = stats?.avgScore7d;

  return (
    <div className="flex flex-1 flex-col gap-5">
      {top}
      <WeekCard schedule={schedule} />
      <StreakEnded />
      {split === 'REST' ? (
        <PunchCard />
      ) : (
        <DayCard split={split} heading="h1" />
      )}
      <Link to={list[0] ? `/coach?exercise=${list[0].exerciseId}` : '/coach'} className={buttonVariants({ size: 'lg', variant: split === 'REST' ? 'secondary' : 'primary' })}>
        <Video aria-hidden="true" className="h-6 w-6" />
        Start coaching
      </Link>

      {score != null && stats && (
        <Card className="flex gap-4">
          <Stat icon={Gauge} label="Form this week" value={Math.round(score)} note={scoreLabel(score)} />
          <div className="w-px bg-line" />
          <Stat icon={Repeat} label="Sets this week" value={stats.week.sets} note={`${stats.week.reps} reps`} />
        </Card>
      )}

      {stats?.trained && sessions && sessions.length > 0 && <MuscleChart muscles={muscleWeek(catalog.exercises, schedule, sessions, stats.trained)} />}

      {sessions?.length === 0 && (
        <FixCard good icon={<Video aria-hidden="true" className="h-6 w-6" />} label="Your first set" title="Let the coach watch you lift">
          It counts your reps, scores your form and tells you what to fix.
        </FixCard>
      )}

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
