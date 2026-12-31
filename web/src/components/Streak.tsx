import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useRestoreStreak, usePunchIn, useStreak, type Streak } from '@/lib/api';
import { Button, cn, ConfirmDialog } from './ui';

const FLAME = 'M21 0C23 8 35 13 36 26C37 37 30 44 20 44C10 44 3 37 4 27C5 20 9 17 9 10C12 12 14 15 15 18C19 14 21 8 21 0Z';
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function StreakFlame({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 44" className={cn('text-magenta', className)}>
      <path fill="currentColor" d={FLAME} />
      <path fill="#fff" opacity="0.4" d={FLAME} transform="translate(6.5 14.5) scale(0.66)" />
    </svg>
  );
}

/** The rest day ticket unfolds once each time the app is opened, not on every visit to Today. */
let opened = false;

/** Rest day ticket. Punching in keeps the streak on a day without a workout. */
export function PunchCard() {
  const { data: streak, isPending } = useStreak();
  const punch = usePunchIn();
  const [flip] = useState(() => !opened);
  useEffect(() => {
    if (streak) opened = true;
  }, [streak]);
  const hasStub = isPending || !!streak;
  return (
    <section className="[perspective:900px]">
      <div className={cn('rounded-t-[18px] bg-surface p-4', !hasStub && 'rounded-b-[18px]')}>
        <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight">Rest day</h1>
        <p className="mt-0.5 text-[15px] text-muted">{streak && !streak.activeToday ? 'Punch in to make today count.' : 'Recovery is training too.'}</p>
      </div>
      {hasStub && (
        <>
          <div aria-hidden="true" className="relative z-10 bg-surface px-4">
            <div className="border-t-2 border-dashed border-line" />
            <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-bg" />
            <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-bg" />
          </div>
          <div className={cn('relative origin-top [transform-style:preserve-3d]', flip && (streak ? 'ticket-open' : 'ticket-folded'))}>
            <div className="rounded-b-[18px] bg-surface [backface-visibility:hidden]">
              <div className="flex min-h-[76px] items-center justify-between gap-3 p-4">
                {streak && (
                  <>
                    <div aria-live="polite" className="flex items-center gap-2.5 font-semibold">
                      {streak.live ? (
                        <>
                          <StreakFlame className="h-8 w-auto" />
                          {streak.days} day streak
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true" className="flex gap-1.5">
                            {[1, 2, 3].map((n) => (
                              <span key={n} className={cn('flex h-6 w-6 items-center justify-center rounded-full border-2', n <= streak.days ? 'border-lime bg-lime text-bg' : 'border-line')}>
                                {n <= streak.days && <Check className="h-4 w-4" strokeWidth={3.5} />}
                              </span>
                            ))}
                          </span>
                          {streak.days} of 3 days
                        </>
                      )}
                    </div>
                    {streak.activeToday ? (
                      <span className="animate-pop shrink-0 -rotate-6 rounded-lg border-2 border-lime px-2.5 py-1 text-sm font-bold text-lime">
                        {streak.marks.some((m) => m.day === streak.today) ? 'Punched in' : 'Trained today'}
                      </span>
                    ) : (
                      <Button className="shrink-0" onClick={() => punch.mutate()} loading={punch.isPending}>
                        Punch in
                      </Button>
                    )}
                  </>
                )}
              </div>
              {punch.error && <p role="alert" className="px-4 pb-4 text-sm text-danger">{punch.error.message}</p>}
            </div>
            {flip && <div aria-hidden="true" className="absolute inset-0 rounded-t-[18px] bg-lime [backface-visibility:hidden] [transform:rotateX(180deg)]" />}
          </div>
        </>
      )}
    </section>
  );
}

/** Asks again the next day while the streak can be restored, and tells it once when it cannot. */
const askedKey = ({ today, ended }: Streak) => `${ended!.lastDay} ${ended!.canRestore ? today : 'over'}`;

export function StreakEnded() {
  const { data: streak } = useStreak();
  const restore = useRestoreStreak();
  const [asked, setAsked] = useState(() => localStorage.getItem('streak-ended'));
  if (!streak?.ended || asked === askedKey(streak)) return null;
  const { days, missed, chancesLeft, canRestore } = streak.ended;
  const close = () => {
    localStorage.setItem('streak-ended', askedKey(streak));
    setAsked(askedKey(streak));
  };
  return (
    <ConfirmDialog
      open
      icon={<StreakFlame className="mb-3 h-16 w-auto grayscale" />}
      title="No! Your streak has ended."
      body={
        <>
          <p className="text-base font-semibold text-ink">{canRestore ? `${plural(chancesLeft, 'chance')} left to restore.` : chancesLeft > 0 ? 'Too many missed days to restore it.' : 'No chances left to restore.'}</p>
          <p className="mt-1.5">
            You missed {plural(missed.length, 'day')} after a {days} day streak.{' '}
            {canRestore
              ? `Restoring it uses ${plural(missed.length, 'chance')}, one for each missed day.`
              : 'Three days in a row start a new one, with 2 new chances.'}
          </p>
          {restore.error && <p role="alert" className="mt-2 text-danger">{restore.error.message}</p>}
        </>
      }
      confirmLabel={canRestore ? 'Restore streak' : undefined}
      confirmVariant="primary"
      cancelLabel={canRestore ? 'Not now' : 'Start a new streak'}
      onConfirm={() => restore.mutate()}
      onCancel={close}
      loading={restore.isPending}
    />
  );
}
