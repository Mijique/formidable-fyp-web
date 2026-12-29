import { Link } from 'react-router-dom';
import type { SplitDay } from '@/lib/api';
import { cn } from './ui';
import { ExerciseIcon } from './ExerciseIcon';
import { pictureOf } from './ExercisePicture';

export type TrainingDay = Exclude<SplitDay, 'REST'>;

export const DAY = {
  PUSH: { title: 'Push day', body: 'Chest, shoulders and triceps', picture: 'push', figure: 'flat_db_press' },
  PULL: { title: 'Pull day', body: 'Back and biceps', picture: 'pull', figure: 'db_bicep_curl' },
  LEG: { title: 'Leg day', body: 'Legs and glutes', picture: 'legs', figure: 'back_squat' },
} as const;

/** Wide photo of a training day with its name on a curved lime label. Opens the exercises of that day. */
export function DayCard({ split, note, left, heading: Heading = 'h2' }: { split: TrainingDay; note?: string; left?: boolean; heading?: 'h1' | 'h2' }) {
  const day = DAY[split];
  const url = pictureOf(day.picture);
  return (
    <Link to={`/workouts?day=${split}`} className="relative block h-[164px] overflow-hidden rounded-[18px] border border-lime/60 bg-surface">
      {url ? (
        <>
          <img src={url} alt="" className="h-full w-full object-cover object-top grayscale-[0.7]" />
          <span className="absolute inset-0 bg-lime/55 mix-blend-multiply" />
        </>
      ) : (
        <span aria-hidden="true" className={cn('absolute top-3', left ? 'right-8' : 'left-8')}>
          <ExerciseIcon exerciseId={day.figure} className="h-32 w-32" />
        </span>
      )}
      <svg aria-hidden="true" viewBox="0 0 230 100" preserveAspectRatio="none" className={cn('absolute bottom-0 h-[86px] w-[212px] text-lime', left ? 'left-0 -scale-x-100' : 'right-0')}>
        <path fill="currentColor" d="M0 100C34 98 40 78 46 52C54 16 84 0 128 0C180 0 212 14 230 44V100Z" />
      </svg>
      <span className={cn('absolute bottom-0 flex h-[86px] w-[160px] flex-col justify-center text-bg', left ? 'left-0 pl-5 pr-6' : 'right-0 pl-3 pr-6', !note && 'pt-3')}>
        <Heading className="text-[25px] font-extrabold leading-tight tracking-tight">{day.title}</Heading>
        {note && <span className="mt-0.5 text-sm font-semibold leading-snug">{note}</span>}
      </span>
    </Link>
  );
}
