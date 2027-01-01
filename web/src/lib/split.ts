import { benchFirst } from '@/coach/shared';
import type { Catalog, Exercise, PlanDay, Profile } from './api';
import { todayDayOfWeek } from './dates';

/** Ready-made weeks, Monday first. */
export const SPLITS: Record<string, { name: string; week: PlanDay[] }> = {
  PPL_THU: { name: 'Push / Pull / Legs, rest Thu', week: ['PUSH', 'PULL', 'LEG', 'REST', 'PUSH', 'PULL', 'LEG'] },
  PPL_SUN: { name: 'Push / Pull / Legs, rest Sun', week: ['PUSH', 'PULL', 'LEG', 'PUSH', 'PULL', 'LEG', 'REST'] },
  PPL_UL: { name: 'PPL + Upper / Lower, 5 days', week: ['PUSH', 'PULL', 'LEG', 'REST', 'UPPER', 'LOWER', 'REST'] },
  UL: { name: 'Upper / Lower, 4 days', week: ['UPPER', 'LOWER', 'REST', 'UPPER', 'LOWER', 'REST', 'REST'] },
  TL: { name: 'Torso / Limbs, 4 days', week: ['TORSO', 'LIMBS', 'REST', 'TORSO', 'LIMBS', 'REST', 'REST'] },
  FULL: { name: 'Full body, 3 days', week: ['FULL', 'REST', 'FULL', 'REST', 'FULL', 'REST', 'REST'] },
};

/** The ready-made split with exactly these days, or CUSTOM. */
export const splitOf = (week: PlanDay[]) => Object.keys(SPLITS).find((k) => SPLITS[k].week.join() === week.join()) ?? 'CUSTOM';

/** The week of the user, or the standard one without an own plan. */
export const scheduleOf = (profile: Profile, catalog: Catalog) => profile.weekPlan?.map((splitDay, i) => ({ dayOfWeek: i + 1, splitDay })) ?? catalog.schedule;

export const todaySplit = (schedule: Catalog['schedule']) => schedule.find((d) => d.dayOfWeek === todayDayOfWeek())?.splitDay ?? 'PUSH';

/** Curls and triceps exercises: their first muscle is an arm muscle. */
const isArm = (e: Pick<Exercise, 'muscles'>) => /^(biceps|triceps)/i.test(e.muscles);

export function trainsOn(day: PlanDay, e: Pick<Exercise, 'splitDay' | 'muscles'>) {
  const leg = e.splitDay === 'LEG';
  switch (day) {
    case 'REST': return false;
    case 'FULL': return true;
    case 'UPPER': return !leg;
    case 'LOWER': return leg;
    case 'TORSO': return !leg && !isArm(e);
    case 'LIMBS': return leg || isArm(e);
    default: return e.splitDay === day;
  }
}

/** The exercises of a day. Mixed days take turns between push, pull and legs, so the first few are not all bench presses. */
export function exercisesOn(day: PlanDay, all: Exercise[]) {
  const list = benchFirst(all.filter((e) => trainsOn(day, e)));
  const turn = (e: Exercise) => list.filter((x) => x.splitDay === e.splitDay).indexOf(e);
  return [...list].sort((a, b) => turn(a) - turn(b));
}

/** What can be chosen on the set up screen: today's workout, or the workout of an exercise opened from another day. A rest day without one offers all. */
export function workoutOf(today: PlanDay, all: Exercise[], opened?: Exercise) {
  if (opened && !trainsOn(today, opened)) return exercisesOn(opened.splitDay, all);
  return exercisesOn(today === 'REST' ? 'FULL' : today, all);
}
