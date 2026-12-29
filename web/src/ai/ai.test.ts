import { describe, expect, it } from 'vitest';
import { angleAt, torsoInclineDeg } from './geometry';
import { RepCounter, type RepEvent } from './repCounter';
import { RaiseCounter } from './raiseCounter';
import { handsRaised, legsAsArms, movementOf, oneArm } from './movements';
import model from './phaseModel.json';
import { PHASE_FEATURES } from './phaseFeatures';
import { PHASE_MODELS, topProbability } from './phaseModel';
import { RuleEngine } from './rules';
import { repScore, suggestNextWeight } from './scoring';
import { FeedbackManager } from './feedback';
import { sameDay, streak, weekDate } from '../lib/dates';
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
  /** Feeds angles at 10 frames per second. The model is sure of "top" above 130° and of "bottom" below it. */
  const feed = (c: RepCounter, angles: number[]) => angles.flatMap((a, i) => c.onFrame(i * 100, a > 130 ? 1 : 0, a, 200 - a));
  const move = (from: number, to: number, frames: number) => Array.from({ length: frames + 1 }, (_, i) => from + ((to - from) * i) / frames);

  it('counts a full rep and measures it', () => {
    const c = new RepCounter();
    const events = feed(c, [150, 150, ...move(150, 80, 20), 80, 80, 80, ...move(80, 150, 10), 150, 150]);
    expect(c.repCount).toBe(1);
    const bottom = events.find((e) => e.type === 'bottom') as Extract<RepEvent, { type: 'bottom' }>;
    expect(bottom.minElbowAngle).toBeCloseTo(80, 2);
    expect(bottom.eccentricSec).toBeCloseTo(2, 0); // the pause at the bottom is not counted
    expect(bottom.maxFlareAngle).toBeCloseTo(120, 2);
    const done = c.finish().find((e) => e.type === 'completed') as Extract<RepEvent, { type: 'completed' }>;
    expect(done.metrics.maxElbowAngle).toBe(150);
  });

  it('does not count the first press from the chest', () => {
    const c = new RepCounter();
    feed(c, [80, 80, ...move(80, 150, 10), 150]);
    expect(c.repCount).toBe(0);
  });

  it('counts one rep when the model wavers at the top, and keeps the best lockout', () => {
    const c = new RepCounter();
    const events = feed(c, [150, 150, ...move(150, 80, 15), ...move(80, 135, 8), 135, 135, 120, 120, 120, 120, 150, 150, 150, 150]);
    expect(c.repCount).toBe(1);
    events.push(...c.finish());
    const done = events.filter((e) => e.type === 'completed') as Extract<RepEvent, { type: 'completed' }>[];
    expect(done.map((d) => d.metrics.maxElbowAngle)).toEqual([150]);
  });

  it('times the lowering of a curl after the arm bends, not before', () => {
    const c = new RepCounter(undefined, undefined, undefined, undefined, true);
    const events = feed(c, [160, 160, ...move(160, 70, 5), 70, 70, ...move(70, 160, 20), 160, 160]);
    expect(c.repCount).toBe(1);
    const bottom = events.find((e) => e.type === 'bottom') as Extract<RepEvent, { type: 'bottom' }>;
    expect(bottom.eccentricSec).toBeGreaterThan(1.2); // 2 s down, cut short when the rep is counted at 130°
  });

  it('counts two real reps', () => {
    const c = new RepCounter();
    const rep = [...move(150, 80, 8), ...move(80, 150, 8)];
    feed(c, [150, 150, ...rep, 150, 150, ...rep, 150, 150]);
    expect(c.repCount).toBe(2);
  });

  it('ignores one wrong frame from the model', () => {
    const c = new RepCounter();
    feed(c, [150, 150, 150, 100, 150, 150, 150]);
    expect(c.repCount).toBe(0);
  });
});

describe('phase model', () => {
  it('tells straight arms from bent arms', () => {
    expect(PHASE_FEATURES).toEqual(model.features);
    expect(topProbability([0.85, 0.95, 0.99, 1.0, 0.5, 0.5])).toBeGreaterThan(0.6);
    expect(topProbability([0.5, 0.3, 0.7, 0.25, 0.4, 0.3])).toBeLessThan(0.4);
  });
});

describe('RaiseCounter', () => {
  const move = (from: number, to: number, frames: number) => Array.from({ length: frames + 1 }, (_, i) => from + ((to - from) * i) / frames);
  const feed = (c: RaiseCounter, raise: number[], elbow = 150) => raise.flatMap((a, i) => c.onFrame(i * 100, a > 60 ? 1 : 0, elbow, a));

  it('counts a raise once the arm is down again, and times only the lowering', () => {
    const c = new RaiseCounter();
    const events = feed(c, [20, 20, 20, 20, ...move(20, 90, 5), 90, 90, 90, ...move(90, 20, 15), 20, 20, 20]);
    expect(c.repCount).toBe(1);
    expect(events.map((e) => e.type)).toEqual(['bottom', 'completed']);
    const done = events[1] as Extract<RepEvent, { type: 'completed' }>;
    expect(done.metrics.maxFlareAngle).toBeCloseTo(90, 2);
    expect(done.metrics.eccentricSec).toBeCloseTo(1.5, 0);
    expect(done.metrics.minElbowAngle).toBe(150);
  });
  it('does not count when the set starts with the arm up', () => {
    const c = new RaiseCounter();
    feed(c, [90, 90, 90, ...move(90, 20, 10), 20, 20, 20]);
    expect(c.repCount).toBe(0);
  });
  it('still reports a counted rep when the set ends straight away', () => {
    const c = new RaiseCounter();
    const events = feed(c, [20, 20, 20, 20, ...move(20, 90, 5), 90, 90, ...move(90, 40, 5)]);
    expect(c.repCount).toBe(1);
    expect([...events, ...c.finish()].filter((e) => e.type === 'completed')).toHaveLength(1);
    expect(c.finish()).toEqual([]);
  });
});

describe('movements', () => {
  it('gives each exercise its own model, and every model the same inputs', () => {
    expect(movementOf('incline_db_press').model).toBe(PHASE_MODELS.bench);
    expect(movementOf('lean_away_lateral_raise').model).toBe(PHASE_MODELS.lateralRaise);
    for (const m of Object.values(PHASE_MODELS)) {
      expect(m.features).toEqual(PHASE_FEATURES);
      expect(m.trees).toHaveLength(60);
    }
  });
  it('scores a full, slow raise 100 and a low, fast one far lower', () => {
    const { score } = movementOf('lean_away_lateral_raise');
    expect(score({ minElbowAngle: 150, maxElbowAngle: 155, eccentricSec: 1.2, maxFlareAngle: 90 }, 'B_FOOT_END')).toBeCloseTo(100);
    expect(score({ minElbowAngle: 150, maxElbowAngle: 155, eccentricSec: 0.3, maxFlareAngle: 55 }, 'B_FOOT_END')).toBeLessThan(40);
  });
  it('knows when the hands are below the shoulders, as with dumbbells on the thighs', () => {
    const at = (wristY: number) => ({ timestampMs: 0, width: 1, height: 1, points: Array.from({ length: 33 }, (_, i) => p(0, i === 15 || i === 16 ? wristY : 100)) });
    expect(handsRaised(at(50))).toBe(true);
    expect(handsRaised(at(180))).toBe(false);
  });
  it('hides only the arm that holds the post', () => {
    const points = Array.from({ length: 33 }, () => p(0, 0));
    const f = oneArm({ timestampMs: 0, points, width: 1, height: 1 }, 'LEFT');
    expect(f.points.flatMap((q, i) => (q.visibility === 0 ? [i] : []))).toEqual([12, 14, 16]);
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
  it('flags a raise that is too low', () => {
    const e = new RuleEngine([rule(RuleMetric.MAX_FLARE_ANGLE, '<', 75, 'LOW_RAISE', 1, 5)], false);
    expect(e.evaluateBottom({ type: 'bottom', repIndex: 1, minElbowAngle: 150, eccentricSec: 1, maxFlareAngle: 60 })).toHaveLength(1);
    expect(e.evaluateBottom({ type: 'bottom', repIndex: 1, minElbowAngle: 150, eccentricSec: 1, maxFlareAngle: 90 })).toHaveLength(0);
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
    expect(repScore({ minElbowAngle: 140, maxElbowAngle: 170, eccentricSec: 0.4, maxFlareAngle: null }, 'A_SIDE')).toBeLessThan(30);
  });
  it('counts flare only from the side camera', () => {
    const m = { minElbowAngle: 85, maxElbowAngle: 170, eccentricSec: 2.5, maxFlareAngle: 85 };
    expect(repScore(m, 'A_SIDE')).toBeCloseTo(75);
    expect(repScore(m, 'B_FOOT_END')).toBeCloseTo(100);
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

describe('leg extension', () => {
  it('counts a rep that starts and ends with bent knees, and keeps how straight the legs got', () => {
    const c = movementOf('leg_extension').newCounter();
    let t = 0;
    const reps = [];
    for (const [p, knee] of [[0, 95], [1, 150], [0, 95], [1, 150], [0, 95]]) {
      for (let i = 0; i < 10; i++, t += 100) {
        for (const e of c.onFrame(t, p, knee, null)) if (e.type === 'completed') reps.push(e);
      }
    }
    expect(reps).toHaveLength(2);
    expect(reps[0].metrics.maxFlareAngle).toBeCloseTo(150);
  });
});

describe('legsAsArms', () => {
  it('measures the knee where the elbow is expected, and leaves the input alone', () => {
    const points = Array.from({ length: 33 }, (_, i) => p(i, 0));
    const out = legsAsArms({ timestampMs: 0, points, width: 1, height: 1 }).points;
    expect([11, 13, 15, 23, 12, 14, 16, 24].map((i) => out[i].x)).toEqual([23, 25, 27, 11, 24, 26, 28, 12]);
    expect(points[11].x).toBe(11);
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

describe('week days', () => {
  it('finds the dates of the current week, also over a new year and on a Sunday', () => {
    const wed = new Date(2026, 11, 30, 23, 30);
    expect([1, 3, 7].map((d) => weekDate(d, wed).toDateString())).toEqual(['Mon Dec 28 2026', 'Wed Dec 30 2026', 'Sun Jan 03 2027']);
    expect(weekDate(1, new Date(2027, 0, 3)).toDateString()).toBe('Mon Dec 28 2026');
    expect(sameDay(new Date(2026, 11, 30, 0, 1).toISOString(), weekDate(3, wed))).toBe(true);
    expect(sameDay(new Date(2026, 11, 29, 23, 59).toISOString(), weekDate(3, wed))).toBe(false);
  });
});
