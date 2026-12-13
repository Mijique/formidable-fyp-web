import { describe, expect, it } from 'vitest';
import { angleAt, torsoInclineDeg } from './geometry';
import { RepCounter, type RepEvent } from './repCounter';
import { RuleEngine } from './rules';
import { repScore, suggestNextWeight } from './scoring';
import { FeedbackManager } from './feedback';
import { streak } from '../lib/dates';
import { RuleMetric, type FormRule } from './types';

const p = (x: number, y: number) => ({ x, y, visibility: 1 });

describe('geometry', () => {
  it('measures a right angle and a straight line', () => {
    expect(angleAt(p(0, 1), p(0, 0), p(1, 0))).toBeCloseTo(90, 2);
    expect(angleAt(p(-1, 0), p(0, 0), p(1, 0))).toBeCloseTo(180, 2);
  });
  it('measures torso incline (image y grows downwards)', () => {
    expect(torsoInclineDeg(p(100 - 86.6, 50), p(100, 100))).toBeCloseTo(30, 1);
    expect(torsoInclineDeg(p(0, 100), p(100, 100))).toBeCloseTo(0, 2);
  });
});

describe('RepCounter', () => {
  /** Feeds angles at 10 frames per second. */
  const feed = (c: RepCounter, angles: number[]) => angles.flatMap((a, i) => c.onFrame(i * 100, a));
  const lower = (from: number, to: number, frames: number) => Array.from({ length: frames + 1 }, (_, i) => from + ((to - from) * i) / frames);

  it('counts a full rep and measures the lowering time', () => {
    const c = new RepCounter();
    const events = feed(c, [170, 170, ...lower(170, 80, 20), ...lower(80, 170, 10), 170]);
    expect(c.repCount).toBe(1);
    const bottom = events.find((e) => e.type === 'bottom') as Extract<RepEvent, { type: 'bottom' }>;
    expect(bottom.minElbowAngle).toBeCloseTo(80, 2);
    // Timer starts when the angle drops below 155°, so ~1.6 s of the 2.0 s lowering is measured.
    expect(bottom.eccentricSec).toBeCloseTo(1.6, 1);
    const done = c.finish().find((e) => e.type === 'completed') as Extract<RepEvent, { type: 'completed' }>;
    expect(done.metrics.maxElbowAngle).toBeGreaterThanOrEqual(170);
  });

  it('still counts a partial rep without lockout', () => {
    const c = new RepCounter();
    const events = feed(c, [170, ...lower(170, 85, 10), ...lower(85, 140, 6), ...lower(140, 85, 6)]);
    const completed = events.filter((e) => e.type === 'completed') as Extract<RepEvent, { type: 'completed' }>[];
    expect(completed).toHaveLength(1);
    expect(completed[0].metrics.maxElbowAngle).toBeLessThan(160);
    expect(c.repCount).toBe(1);
  });

  it('ignores movement before the arms are extended', () => {
    const c = new RepCounter();
    feed(c, [...lower(120, 80, 10), ...lower(80, 120, 10)]);
    expect(c.repCount).toBe(0);
  });
});

const rule = (metric: string, operator: FormRule['operator'], threshold: number, code: string, priority: number, tol = 0): FormRule => ({
  ruleId: `r_${code}`, exerciseId: 'flat', cameraPosition: 'BOTH', mistakeCode: code, metric, operator, threshold,
  beginnerTolerance: tol, priority, message: `msg ${code}`, source: 'test',
});
const rules = [
  rule(RuleMetric.MIN_ELBOW_ANGLE, '>', 90, 'SHALLOW_DEPTH', 2, 10),
  rule(RuleMetric.ECCENTRIC_SEC, '<', 1.5, 'FAST_ECCENTRIC', 3),
  rule(RuleMetric.MAX_ELBOW_ANGLE, '<', 160, 'NO_LOCKOUT', 4),
  rule(RuleMetric.TORSO_ANGLE_RANGE, 'range', 0, 'WRONG_BENCH_ANGLE', 5),
];
const bottom = (minElbowAngle: number, eccentricSec: number) =>
  ({ type: 'bottom', repIndex: 1, minElbowAngle, eccentricSec, maxFlareAngle: null }) as const;

describe('RuleEngine', () => {
  it('fires bottom rules in priority order', () => {
    const v = new RuleEngine(rules, false).evaluateBottom(bottom(110, 0.8));
    expect(v.map((x) => x.rule.mistakeCode)).toEqual(['SHALLOW_DEPTH', 'FAST_ECCENTRIC']);
  });
  it('gives beginners extra tolerance', () => {
    expect(new RuleEngine(rules, false).evaluateBottom(bottom(95, 2))).toHaveLength(1);
    expect(new RuleEngine(rules, true).evaluateBottom(bottom(95, 2))).toHaveLength(0);
  });
  it('judges lockout at completion', () => {
    const v = new RuleEngine(rules, false).evaluateCompletion({ minElbowAngle: 85, maxElbowAngle: 150, eccentricSec: 2, maxFlareAngle: null });
    expect(v.map((x) => x.rule.mistakeCode)).toEqual(['NO_LOCKOUT']);
  });
  it('checks the bench angle range', () => {
    const e = new RuleEngine(rules, false);
    expect(e.checkBenchAngle(30, 25, 50)).toBeNull();
    expect(e.checkBenchAngle(5, 25, 50)?.rule.mistakeCode).toBe('WRONG_BENCH_ANGLE');
  });
});

describe('scoring', () => {
  it('gives a perfect rep 100', () => {
    expect(repScore({ minElbowAngle: 85, maxElbowAngle: 170, eccentricSec: 2.5, maxFlareAngle: null }, 'A_SIDE')).toBeCloseTo(100);
  });
  it('scores a shallow, fast rep low', () => {
    expect(repScore({ minElbowAngle: 125, maxElbowAngle: 170, eccentricSec: 0.5, maxFlareAngle: null }, 'A_SIDE')).toBeLessThan(30);
  });
  it('counts flare only from the foot end camera', () => {
    const m = { minElbowAngle: 85, maxElbowAngle: 170, eccentricSec: 2.5, maxFlareAngle: 85 };
    expect(repScore(m, 'A_SIDE')).toBeCloseTo(100);
    expect(repScore(m, 'B_FOOT_END')).toBeCloseTo(75);
  });
  it('suggests the next weight', () => {
    expect(suggestNextWeight(20, 10, 10, 90, 2)).toBe(22);
    expect(suggestNextWeight(20, 9, 10, 80, 2)).toBe(20);
    expect(suggestNextWeight(20, 10, 10, 60, 2)).toBe(18);
  });
});

describe('FeedbackManager', () => {
  it('sends one message at a time with a 3 s cooldown per mistake', () => {
    let now = 0;
    const spoken: string[] = [];
    const fm = new FeedbackManager((t) => spoken.push(t), () => now);
    const depth = rule(RuleMetric.MIN_ELBOW_ANGLE, '>', 90, 'SHALLOW_DEPTH', 2);
    const tempo = rule(RuleMetric.ECCENTRIC_SEC, '<', 1.5, 'FAST_ECCENTRIC', 3);
    const both = [{ rule: tempo, value: 1 }, { rule: depth, value: 100 }];

    expect(fm.offer(both)).toBe('msg SHALLOW_DEPTH'); // higher priority wins
    now = 1000;
    expect(fm.offer(both)).toBeNull(); // too soon after the last message
    now = 2000;
    expect(fm.offer(both)).toBe('msg FAST_ECCENTRIC'); // depth still cooling down
    now = 3500;
    expect(fm.offer(both)).toBe('msg SHALLOW_DEPTH');
    expect(spoken).toHaveLength(3);
  });
});

describe('streak', () => {
  it('counts consecutive training days', () => {
    const day = 86_400_000;
    const now = new Date(2026, 11, 12, 12).getTime();
    expect(streak([now, now - day, now - 2 * day, now - 4 * day], now)).toBe(3);
    expect(streak([now - day, now - 2 * day], now)).toBe(2); // trained yesterday, not yet today
    expect(streak([now - 3 * day], now)).toBe(0);
  });
});

describe('angleAt in 3D', () => {
  it('measures a right angle that is foreshortened in 2D', () => {
    // Forearm points straight at the camera: in 2D it has no length, in 3D the elbow is 90°.
    const a = { x: 0, y: -1, z: 0, visibility: 1 };
    const b = { x: 0, y: 0, z: 0, visibility: 1 };
    const c = { x: 0, y: 0, z: -1, visibility: 1 };
    expect(angleAt(a, b, c)).toBeCloseTo(90);
  });
});
