import { describe, expect, it } from 'vitest';
import { benchFirst, repsCsv, shortName, type SetOutcome } from './shared';

describe('shortName', () => {
  it('drops the equipment and keeps one style', () => {
    expect(shortName('Flat Dumbbell Bench Press, Dumbbell Shoulder Press')).toBe('Flat bench press, Shoulder press');
    expect(shortName('Lean-Away Lateral Raise')).toBe('Lateral raise');
    expect(shortName('Barbell Back Squat')).toBe('Back squat');
  });
});

describe('benchFirst', () => {
  it('puts flat, incline and decline before the others', () => {
    const names = ['Decline Dumbbell Bench Press', 'Dumbbell Shoulder Press', 'Flat Dumbbell Bench Press', 'Incline Dumbbell Bench Press'];
    expect(benchFirst(names.map((name) => ({ name }))).map((e) => e.name.split(' ')[0])).toEqual(['Flat', 'Incline', 'Decline', 'Dumbbell']);
  });
});

describe('repsCsv', () => {
  it('writes one quoted row per rep with an empty label', () => {
    const o = {
      source: 'VIDEO', camera: 'A_SIDE', weight: 14, setScore: 80, topMistake: null, fileName: 'p01, flat.mp4',
      exercise: { exerciseId: 'flat_db_press' },
      reps: [{ repNo: 1, score: 81.26, mistakes: ['SHALLOW_DEPTH', 'NO_LOCKOUT'], metrics: { minElbowAngle: 95.04, maxElbowAngle: 158, eccentricSec: 1.234, maxFlareAngle: null } }],
    } as unknown as SetOutcome;
    const lines = repsCsv(o).trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe('"p01, flat.mp4","flat_db_press","A_SIDE","14","1","95.0","158.0","1.23","","81.3","SHALLOW_DEPTH|NO_LOCKOUT",""');
  });
});
