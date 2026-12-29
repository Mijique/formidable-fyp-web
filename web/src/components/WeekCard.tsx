import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, X } from 'lucide-react';
import { useProfile, useSessions, type Catalog } from '@/lib/api';
import { sameDay, todayDayOfWeek, weekDate } from '@/lib/dates';
import { buttonVariants, Card, cn, EmptyState, RowCard, Spinner, Stat } from '@/components/ui';
import { DAY } from '@/components/DayCard';
import { WorkoutRows } from '@/components/WorkoutRows';
import { unitLabel } from '@/coach/shared';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SPLIT_NAME = { PUSH: 'Push', PULL: 'Pull', LEG: 'Legs', REST: 'Rest' } as const;
type Schedule = Catalog['schedule'];
type Split = Schedule[number]['splitDay'];

/** This week's plan. Tapping a day shows what was saved on it. */
export function WeekCard({ schedule }: { schedule: Schedule }) {
  const { data: sessions } = useSessions();
  const [day, setDay] = useState<Schedule[number] | null>(null);
  const today = todayDayOfWeek();
  return (
    <Card className="p-2">
      <ul className="grid grid-cols-7 text-center">
        {schedule.map((d) => {
          const isToday = d.dayOfWeek === today;
          const trained = sessions?.some((s) => sameDay(s.startedAt, weekDate(d.dayOfWeek)));
          return (
            <li key={d.dayOfWeek} aria-current={isToday ? 'date' : undefined}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setDay(d)}
                className={cn('w-full rounded-[10px] py-2 text-sm transition active:scale-95', isToday ? 'bg-lime-soft font-semibold text-lime' : 'text-muted hover:bg-surface-2')}
              >
                {DAY_NAMES[d.dayOfWeek - 1]}
                <span className={cn('block font-semibold', !isToday && d.splitDay !== 'REST' && 'text-ink')}>{SPLIT_NAME[d.splitDay]}</span>
                <span className={cn('mx-auto mt-1 block h-1.5 w-1.5 rounded-full', trained && 'bg-lime')} />
                {trained && <span className="sr-only">, workout saved</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {day && <DaySheet dayOfWeek={day.dayOfWeek} split={day.splitDay} onClosed={() => setDay(null)} />}
    </Card>
  );
}

/** Card that slides up from the bottom with the workouts of one day. */
function DaySheet({ dayOfWeek, split, onClosed }: { dayOfWeek: number; split: Split; onClosed: () => void }) {
  const { data: sessions, isLoading, error } = useSessions();
  const { data: profile } = useProfile();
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
            <p className="mt-0.5 text-[15px] text-muted">{split === 'REST' ? 'Rest day' : `${DAY[split].title}: ${DAY[split].body.toLowerCase()}`}</p>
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
                <WorkoutRows sessions={list} unit={unitLabel(profile)} timeOnly />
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
