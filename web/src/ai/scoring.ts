import type { CameraPosition, RepMetrics } from './types';

/** 1 at `good`, 0 at `bad`, linear in between. Works whether good is above or below bad. */
export function component(value: number, good: number, bad: number): number {
  return Math.min(1, Math.max(0, (bad - value) / (bad - good)));
}

/**
 * Form Score (0-100) for one rep. Elbow and time limits are calibrated on correct-form tutorial clips,
 * because MediaPipe reads straight arms as about 146°, not 180° (ml/README.md).
 */
export function repScore(m: RepMetrics, camera: CameraPosition): number {
  const depth = component(m.minElbowAngle, 100, 140);
  const lockout = component(m.maxElbowAngle, 150, 120);
  const tempo = component(m.eccentricSec, 1.5, 0.4);
  const flare = m.maxFlareAngle != null ? component(m.maxFlareAngle, 60, 85) : null;
  const score =
    camera === 'A_SIDE' && flare != null
      ? 0.3 * depth + 0.2 * lockout + 0.25 * tempo + 0.25 * flare
      : 0.35 * depth + 0.25 * lockout + 0.4 * tempo;
  return score * 100;
}

/** Weighted average of components, as 0-100. For exercises other than the bench press. */
export function weightedScore(parts: [weight: number, value: number, good: number, bad: number][]): number {
  const total = parts.reduce((s, [w]) => s + w, 0);
  return (parts.reduce((s, [w, value, good, bad]) => s + w * component(value, good, bad), 0) / total) * 100;
}

export function scoreLabel(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 50) return 'Needs work';
  return 'Redo';
}

/** [ASSUMED] Target reps per set for the weight suggestion. Open decision in the plan. */
export const TARGET_REPS = 10;

/**
 * Next-set weight. The project's own rule of thumb, not from literature:
 * all target reps and score ≥ 85 → up one step; score < 70 or 3+ reps short → down one step.
 */
export function suggestNextWeight(weight: number, repsDone: number, targetReps: number, setScore: number, step: number): number {
  if (repsDone >= targetReps && setScore >= 85) return weight + step;
  if (setScore < 70 || repsDone < targetReps - 2) return Math.max(0, weight - step);
  return weight;
}
