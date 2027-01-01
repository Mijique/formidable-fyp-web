import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, X } from 'lucide-react';
import { useSessions, useStreak, type Catalog } from '@/lib/api';
import { sameDay, todayDayOfWeek, weekDate } from '@/lib/dates';
import { buttonVariants, Card, cn, EmptyState, RowCard, Spinner, Stat } from '@/components/ui';
import { DAY } from '@/components/DayCard';
import { StreakFlame } from '@/components/Streak';
import { WorkoutRows } from '@/components/WorkoutRows';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SPLIT_NAME = { PUSH: 'Push', PULL: 'Pull', LEG: 'Legs', UPPER: 'Upper', LOWER: 'Lower', TORSO: 'Torso', LIMBS: 'Limbs', FULL: 'Full', REST: 'Rest' } as const;
type Schedule = Catalog['schedule'];
type Split = Schedule[number]['splitDay'];

/** This week's plan as capsules: a tick is a saved workout or a punch in, a small flame is a restored day. Today has a flame while the streak is live, otherwise a ring of the training days done this week. */
export function WeekCard({ schedule }: { schedule: Schedule }) {
  const { data: sessions } = useSessions();
  const { data: streak } = useStreak();
  const [day, setDay] = useState<Schedule[number] | null>(null);
  const today = todayDayOfWeek();
  const isTrained = (d: Schedule[number]) => !!sessions?.some((s) => sameDay(s.startedAt, weekDate(d.dayOfWeek)));
  const planned = schedule.filter((d) => d.splitDay !== 'REST');
  const percent = (planned.filter(isTrained).length / planned.length) * 100;
  return (
    <>
      <ul className="grid grid-cols-7 gap-1.5 text-center">
        {schedule.map((d) => {
          const isToday = d.dayOfWeek === today;
          const trained = isTrained(d);
          const date = weekDate(d.dayOfWeek).getDate();
          const mark = streak?.marks.find((m) => sameDay(`${m.day}T00:00`, weekDate(d.dayOfWeek)))?.kind;
          return (
            <li key={d.dayOfWeek} aria-current={isToday ? 'date' : undefined}>
              <button type="button" aria-haspopup="dialog" onClick={() => setDay(d)} className="w-full text-[13px] font-semibold transition active:scale-95">
                <span className={cn('flex flex-col items-center gap-2 rounded-full border px-0.5 pb-1 pt-3', isToday ? 'border-lime bg-lime text-bg' : 'border-line bg-surface text-muted')}>
                  {DAY_NAMES[d.dayOfWeek - 1]}
                  <span className={cn('relative flex aspect-square w-full max-w-10 items-center justify-center rounded-full text-[15px] font-bold tabular-nums', !isToday && 'bg-surface-2 text-ink')}>
                    {isToday && streak?.live && <StreakFlame className="absolute inset-x-0 bottom-[4%]" />}
                    {isToday && !streak?.live && (
                      <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="3.5" className="absolute inset-0 -rotate-90">
                        <circle cx="20" cy="20" r="17" opacity="0.2" />
                        {percent > 0 && <circle cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${percent} 100`} strokeLinecap="round" />}
                      </svg>
                    )}
                    {!trained && mark === 'RESTORE' ? <StreakFlame className="h-5 w-auto" /> : trained || mark ? <Check aria-hidden="true" className={cn('relative h-[18px] w-[18px]', !isToday && 'text-lime')} strokeWidth={3} /> : <span className={cn('relative', isToday && streak?.live && 'text-lime')}>{date}</span>}
                  </span>
                </span>
                {(trained || mark) && <span className="sr-only">{date}, {trained ? 'workout saved' : mark === 'PUNCH' ? 'punched in' : 'streak restored'}, </span>}
                {isToday && streak?.live && <span className="sr-only">, {streak.days} day streak, </span>}
                <span className={cn('mt-1.5 block max-[359px]:text-[11px]', isToday ? 'text-lime' : d.splitDay === 'REST' ? 'text-muted' : 'text-ink')}>{SPLIT_NAME[d.splitDay]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {day && <DaySheet dayOfWeek={day.dayOfWeek} split={day.splitDay} onClosed={() => setDay(null)} />}
    </>
  );
}

/** Card that slides up from the bottom with the workouts of one day. */
function DaySheet({ dayOfWeek, split, onClosed }: { dayOfWeek: number; split: Split; onClosed: () => void }) {
  const { data: sessions, isLoading, error } = useSessions();
  const [closing, setClosing] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const date = weekDate(dayOfWeek);
  const when = dayOfWeek - todayDayOfWeek(); // below 0 past, 0 today, above 0 future
  const list = (sessions ?? []).filter((s) => sameDay(s.startedAt, date));

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    sheet.current?.focus({ preventScroll: true });
    // The delete question has its own Escape, so leave the key to it while it is open.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !sheet.current?.querySelector('[role=dialog]') && setClosing(true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus({ preventScroll: true });
    };
  }, []);

  const scored = list.filter((s) => s.avgScore != null);
  const sum = (pick: 'sets' | 'reps') => list.reduce((n, s) => n + s[pick], 0);
  const empty =
    when > 0
      ? { title: 'No progress yet', text: split === 'REST' ? 'This is a rest day. Let your muscles recover.' : 'This day has not come yet. Save a set on the day and it shows here.' }
      : when === 0
        ? { title: 'No progress yet today', text: split === 'REST' ? 'Today is a rest day. Let your muscles recover.' : 'Save a set with the coach and it shows here.' }
        : { title: 'No workout on this day', text: split === 'REST' ? 'It was a rest day.' : 'No sets were saved.' };

  return (
    <div className={cn('fixed inset-0 z-40 flex items-end justify-center bg-black/70', closing ? 'fade-out' : 'fade-in')} onClick={() => setClosing(true)}>
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => closing && e.target === sheet.current && onClosed()}
        className={cn('pb-safe max-h-[80dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-line bg-bg px-[18px] pt-5 text-left outline-none', closing ? 'sheet-out' : 'sheet-in')}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="day-title" className="text-[22px] font-bold leading-tight tracking-tight">
              {date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
            <p className="mt-0.5 text-[15px] text-muted">{split === 'REST' ? 'Rest day' : DAY[split].title}</p>
          </div>
          <button type="button" aria-label="Close" onClick={() => setClosing(true)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 py-5">
          {isLoading ? (
            <Spinner className="mx-auto my-10" />
          ) : error ? (
            <p role="alert" className="py-8 text-center text-danger">{(error as Error).message}</p>
          ) : list.length > 0 ? (
            <>
              <Card className="flex gap-4">
                {scored.length > 0 && <Stat label="Form" value={Math.round(scored.reduce((n, s) => n + s.avgScore!, 0) / scored.length)} />}
                <Stat label="Sets" value={sum('sets')} />
                <Stat label="Reps" value={sum('reps')} />
              </Card>
              <RowCard>
                <WorkoutRows sessions={list} timeOnly />
              </RowCard>
            </>
          ) : (
            <>
              <EmptyState icon={<CalendarDays className="h-10 w-10" />} title={empty.title}>
                {empty.text}
              </EmptyState>
              {when >= 0 && split !== 'REST' && (
                <Link to={`/workouts?day=${split}`} className={cn(buttonVariants({ variant: when === 0 ? 'primary' : 'secondary', size: 'lg' }), 'w-full')}>
                  See {DAY[split].title.toLowerCase()} exercises
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
