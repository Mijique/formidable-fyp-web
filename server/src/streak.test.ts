import { describe, expect, it } from 'vitest';
import { streakOf } from './streak.js';

const day = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;
/** Streak on 10 January. */
const on10 = (active: number[], restored: number[] = []) => streakOf(new Set(active.map(day)), new Set(restored.map(day)), day(10));

describe('streak', () => {
  it('starts after three days in a row, and today may still be open', () => {
    expect(on10([8, 9])).toEqual({ days: 2, live: false, ended: null });
    expect(on10([8, 9, 10])).toMatchObject({ days: 3, live: true });
    expect(on10([7, 8, 9])).toMatchObject({ days: 3, live: true, ended: null });
    expect(on10([])).toEqual({ days: 0, live: false, ended: null });
  });
  it('ends on a missed day, with two chances to restore', () => {
    expect(on10([6, 7, 8])).toEqual({ days: 0, live: false, ended: { days: 3, lastDay: day(8), missed: [day(9)], chancesLeft: 2, canRestore: true } });
    expect(on10([6, 7, 8, 10])).toMatchObject({ days: 1, live: false, ended: { days: 3 } }); // trained today before restoring
    expect(on10([7, 8])).toMatchObject({ ended: null }); // it was never live
  });
  it('uses one chance for each missed day', () => {
    expect(on10([5, 6, 7])).toMatchObject({ ended: { missed: [day(9), day(8)], canRestore: true } });
    expect(on10([4, 5, 6])).toMatchObject({ ended: { chancesLeft: 2, canRestore: false } });
    expect(on10([5, 6, 8], [7])).toMatchObject({ ended: { days: 3, chancesLeft: 1, canRestore: true } });
    expect(on10([3, 5, 7, 8], [4, 6])).toMatchObject({ ended: { chancesLeft: 0, canRestore: false } });
  });
  it('goes on after a restore, without counting the restored day', () => {
    expect(on10([6, 7, 8], [9])).toMatchObject({ days: 3, live: true, ended: null });
    expect(on10([6, 7, 8, 10], [9])).toMatchObject({ days: 4, live: true, ended: null });
  });
  it('gives a new streak two new chances', () => {
    expect(on10([1, 6, 7, 8], [2])).toMatchObject({ ended: { chancesLeft: 2 } });
  });
});
