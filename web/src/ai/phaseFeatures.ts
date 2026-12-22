import { angleAt } from './geometry';
import { LM, type PoseFrame, type PosePoint } from './types';

/** Inputs of the rep phase model, in this order. The Colab notebook trains on the same columns. */
export const PHASE_FEATURES = ['elbow3d', 'elbow2d', 'reach3d', 'reach2d', 'wrist_shoulder_hip', 'elbow_shoulder_hip'] as const;

const dist = (a: PosePoint, b: PosePoint) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

/**
 * Describes how extended the arms are in one frame. Each value is the average of both arms, weighted by
 * how well each arm is seen, and is an angle (as a fraction of 180°) or a ratio, so body size does not matter.
 */
export function phaseFeatures(frame: PoseFrame): number[] | null {
  const p = frame.points;
  const w = frame.world;
  if (!w || p.length <= LM.RIGHT_HIP || w.length <= LM.RIGHT_HIP) return null;
  const arm = (s: number, e: number, wr: number, h: number) => ({
    weight: Math.min(p[s].visibility, p[e].visibility, p[wr].visibility) ** 2,
    values: [
      angleAt(w[s], w[e], w[wr]) / 180,
      angleAt(p[s], p[e], p[wr]) / 180,
      dist(w[s], w[wr]) / (dist(w[s], w[e]) + dist(w[e], w[wr])),
      dist(p[s], p[wr]) / (dist(p[s], p[h]) + 1),
      angleAt(w[h], w[s], w[wr]) / 180,
      angleAt(w[h], w[s], w[e]) / 180,
    ],
  });
  const l = arm(LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST, LM.LEFT_HIP);
  const r = arm(LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST, LM.RIGHT_HIP);
  const total = l.weight + r.weight;
  if (total === 0) return null;
  const out = l.values.map((v, i) => (v * l.weight + r.values[i] * r.weight) / total);
  return out.every(Number.isFinite) ? out : null;
}
