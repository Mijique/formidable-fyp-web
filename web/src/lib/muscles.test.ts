import { describe, expect, it } from 'vitest';
import seed from '../../../server/src/db/seed/knowledge_base.json';
import type { Catalog, Exercise } from './api';
import { musclesWorked, muscleWeek } from './muscles';

const exercises = seed.exercises as unknown as Exercise[];
const nameOf = (id: string) => exercises.find((e) => e.exerciseId === id)!.name;
const thursday = new Date(2026, 11, 31, 12);
const on = (day: number, ...ids: string[]) => ({ startedAt: new Date(2026, 11, day, 9).toISOString(), exercises: ids.map(nameOf).join(', ') });
const days = (...sessions: ReturnType<typeof on>[]) => muscleWeek(exercises, seed.schedule as Catalog['schedule'], sessions, [], thursday);
const trainedGroups = (exerciseId: string) => days(on(28, exerciseId)).filter((m) => m.done > 0).map((m) => m.name);

describe('muscleWeek', () => {
  it('counts a set once for every group it works', () => {
    const trained = [{ exerciseId: 'flat_db_press', sets: 3 }, { exerciseId: 'barbell_row', sets: 1 }];
    expect(muscleWeek(exercises, [], [], trained).map((m) => m.sets)).toEqual([3, 1, 3, 4, 0, 0]);
  });
  it('shows one of two push days as half of the chest plan', () => {
    expect(days(on(28, 'flat_db_press', 'incline_db_press')).map((m) => `${m.name} ${m.done}/${m.planned}`)).toEqual(['Chest 1/2', 'Back 0/2', 'Shoulders 1/4', 'Arms 1/4', 'Abs 0/0', 'Legs 0/2']);
  });
  it('counts a day once, and leaves out last week', () => {
    expect(days(on(28, 'flat_db_press'), on(28, 'incline_db_press'), on(27, 'flat_db_press'))[0].done).toBe(1);
    expect(days(on(28, 'flat_db_press'), on(31, 'flat_db_press'))[0].done).toBe(2);
  });
  it('places all fifteen exercises in a group', () => {
    for (const e of seed.exercises) expect(trainedGroups(e.exerciseId), e.exerciseId).not.toEqual([]);
    expect(trainedGroups('back_squat')).toEqual(['Legs']);
    expect(trainedGroups('rear_delt_row')).toEqual(['Back', 'Shoulders']);
  });
});

describe('musclesWorked', () => {
  const pictures = Object.keys(import.meta.glob('../assets/muscles/*.webp'));
  it('has a picture for every muscle of all fifteen exercises', () => {
    for (const e of seed.exercises)
      for (const m of musclesWorked(e.muscles)) {
        expect(m.layers, `${e.exerciseId}: ${m.name}`).not.toEqual([]);
        for (const file of m.layers) expect(pictures).toContain(`../assets/muscles/${file}.webp`);
      }
  });
  it('keeps the main muscle first and splits combined shoulders', () => {
    expect(musclesWorked('Chest (mid), front shoulders, triceps').map((m) => m.name)).toEqual(['Chest (mid)', 'Front shoulders', 'Triceps']);
    expect(musclesWorked('Front and side shoulders')[0].layers).toEqual(['front-front-shoulders', 'front-side-shoulders', 'back-side-shoulders']);
  });
});
