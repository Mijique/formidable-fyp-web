import { Link } from 'react-router-dom';
import { UserRound, Video } from 'lucide-react';
import { useCatalog, useStats } from '@/lib/api';
import { todayDayOfWeek } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { buttonVariants, Card, cn, FixCard, RowCard, Section, Stat } from '@/components/ui';
import { MistakeIcon } from '@/components/MistakeIcon';
import { benchFirst } from '@/coach/shared';
import { ExerciseRow } from './WorkoutsPage';

const DAY = {
  PUSH: { title: 'Push day', body: 'Chest, shoulders and triceps' },
  PULL: { title: 'Pull day', body: 'Back and biceps' },
  LEG: { title: 'Leg day', body: 'Legs and glutes' },
  REST: { title: 'Rest day', body: 'Recovery is training too.' },
} as const;

export default function HomePage() {
  const { data: catalog } = useCatalog();
  const { data: stats } = useStats();

  const split = catalog?.schedule.find((d) => d.dayOfWeek === todayDayOfWeek())?.splitDay ?? 'PUSH';
  const list = benchFirst(catalog?.exercises.filter((e) => e.splitDay === split) ?? []);
  const focus = stats?.topMistakes[0];
  const score = stats?.avgScore7d;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="pt-safe flex items-center justify-between">
        <img src="/logo.svg" alt="Formidable" className="h-9 w-auto" />
        <Link to="/profile" aria-label="Profile" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-2">
          <UserRound className="h-6 w-6" />
        </Link>
      </div>
      <header>
        <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight">{DAY[split].title}</h1>
        <p className="mt-0.5 text-[15px] text-muted">{DAY[split].body}</p>
      </header>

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
          <RowCard>
            {list.slice(0, 3).map((e) => (
              <ExerciseRow key={e.exerciseId} exercise={e} />
            ))}
            {list.length > 3 && (
              <Link to="/workouts" className="flex min-h-12 items-center justify-center font-semibold text-lime">
                See all {list.length}
              </Link>
            )}
          </RowCard>
        </Section>
      )}

      <Link to={list[0] ? `/coach?exercise=${list[0].exerciseId}` : '/coach'} className={cn(buttonVariants({ size: 'lg' }), 'mt-auto')}>
        <Video aria-hidden="true" className="h-6 w-6" />
        Start coaching
      </Link>
    </div>
  );
}
