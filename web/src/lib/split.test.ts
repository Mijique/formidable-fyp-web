import { describe, expect, it } from 'vitest';
import seed from '../../../server/src/db/seed/knowledge_base.json';
import type { Exercise } from './api';
import { exercisesOn, SPLITS, splitOf, workoutOf } from './split';

const all = seed.exercises as unknown as Exercise[];
const ids = (day: Parameters<typeof exercisesOn>[0]) => exercisesOn(day, all).map((e) => e.exerciseId);

describe('splits', () => {
  it('has seven days in every ready-made week, and knows each one again', () => {
    for (const [key, { week }] of Object.entries(SPLITS)) {
      expect(week, key).toHaveLength(7);
      expect(splitOf(week)).toBe(key);
    }
    expect(splitOf(SPLITS.UL.week.with(2, 'PUSH'))).toBe('CUSTOM');
    expect(splitOf(seed.schedule.map((d) => d.splitDay) as (typeof SPLITS)['UL']['week'])).toBe('PPL_THU');
  });

  it('shares all fifteen exercises between the two days of a split, each once', () => {
    for (const [a, b] of [['UPPER', 'LOWER'], ['TORSO', 'LIMBS']] as const) expect([...ids(a), ...ids(b)].sort()).toEqual(ids('FULL').sort());
    expect(ids('FULL')).toHaveLength(15);
    expect(ids('REST')).toEqual([]);
  });

  it('puts arms with the legs on a limbs day', () => {
    expect(ids('LIMBS').sort()).toEqual(['back_squat', 'db_bicep_curl', 'leg_extension', 'leg_press', 'lying_leg_curl', 'overhead_extension']);
  });

  it('offers only the exercises of one workout on the set up screen', () => {
    const squat = all.find((e) => e.exerciseId === 'back_squat')!;
    expect(workoutOf('PUSH', all)).toEqual(exercisesOn('PUSH', all));
    expect(workoutOf('PUSH', all, squat)).toEqual(exercisesOn('LEG', all));
    expect(workoutOf('LIMBS', all, squat)).toEqual(exercisesOn('LIMBS', all));
    expect(workoutOf('REST', all, squat)).toEqual(exercisesOn('LEG', all));
    expect(workoutOf('REST', all)).toHaveLength(15);
  });

  it('starts a full body day with one exercise of each kind', () => {
    expect(exercisesOn('FULL', all).slice(0, 3).map((e) => e.splitDay).sort()).toEqual(['LEG', 'PULL', 'PUSH']);
  });
});
