import { expect, it } from 'vitest';
import { lidAt, shell } from './dobbyModel';

it('shuts the eyes faster than it opens them', () => {
  expect([lidAt(-1), lidAt(0), lidAt(100), lidAt(301)]).toEqual([1, 1, 0, 1]);
  expect(lidAt(40)).toBeGreaterThan(0.5);
  expect(lidAt(160)).toBeLessThan(0.9);
});

it('builds a closed head without broken points', () => {
  const g = shell();
  expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
  g.computeBoundingBox();
  expect(g.boundingBox!.max.x).toBeCloseTo(1.16, 1);
  expect(g.boundingBox!.min.z).toBeCloseTo(-1, 2);
});
