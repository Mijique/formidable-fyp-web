import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { useCatalog, useSessions, useStats } from '@/lib/api';
import { formatDate, todayDayOfWeek } from '@/lib/dates';
import { scoreLabel } from '@/ai/scoring';
import { buttonVariants, cn, PageHeader, scoreText } from '@/components/ui';
import { Lifter } from '@/components/Lifter';
import { shortName } from '@/coach/shared';

const DAY = {
  PUSH: { title: 'Push day', body: null },
  PULL: { title: 'Pull day', body: 'Back and biceps today. The coach only watches push exercises.' },
  LEG: { title: 'Leg day', body: 'Legs today. The coach only watches push exercises.' },
  REST: { title: 'Rest day', body: 'Recovery is training too.' },
} as const;

export default function HomePage() {
  const { data: catalog } = useCatalog();
  const { data: stats } = useStats();
  const { data: sessions } = useSessions();

  const today = DAY[catalog?.schedule.find((d) => d.dayOfWeek === todayDayOfWeek())?.splitDay ?? 'PUSH'];
  const focus = stats?.topMistakes[0];
  const last = sessions?.[0];

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={today.title}
        subtitle={today.body}
        right={
          <Link to="/profile" aria-label="Profile" className="-mr-2 flex h-11 w-11 items-center justify-center">
            <UserRound className="h-6 w-6" />
          </Link>
        }
      />
      <Lifter label="Bench press seen from the side" className="mx-auto max-w-[310px]" />
      <Link to="/coach" className={cn(buttonVariants({ size: 'lg' }), 'h-16 text-xl')}>
        Start coaching
      </Link>

      <section>
        <h2 className="font-semibold">{focus ? 'Work on this' : 'Your first set'}</h2>
        <p className="mt-1.5 text-[22px] font-bold leading-tight">{focus ? focus.label : 'Let the coach watch you lift'}</p>
        <p className="mt-1.5 text-muted">{focus ? focus.tip : 'It counts your reps, scores your form and tells you what to fix.'}</p>
      </section>

      {last && (
        <Link to="/progress" className="mt-auto flex min-h-16 items-center justify-between gap-4 border-t border-line pt-3">
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold">Last workout</span>
            <span className="block truncate text-sm text-muted">
              {shortName(last.exercises ?? 'Workout')}, {formatDate(last.startedAt)}
            </span>
          </span>
          {last.avgScore != null && (
            <span className={cn('shrink-0 text-[17px] font-bold', scoreText(last.avgScore))}>
              {Math.round(last.avgScore)} {scoreLabel(last.avgScore)}
            </span>
          )}
        </Link>
      )}
    </div>
  );
}
