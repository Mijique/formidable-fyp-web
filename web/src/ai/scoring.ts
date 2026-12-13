import type { CameraPosition, RepMetrics } from './types';

/** 1 at `good`, 0 at `bad`, linear in between. Works whether good is above or below bad. */
export function component(value: number, good: number, bad: number): number {
  return Math.min(1, Math.max(0, (bad - value) / (bad - good)));
}

/**
 * Form Score (0-100) for one rep. Thresholds are starting estimates (planning doc 4.3)
 * and must be calibrated with recorded data.
 */
export function repScore(m: RepMetrics, camera: CameraPosition): number {
  const depth = component(m.minElbowAngle, 90, 125);
  const lockout = component(m.maxElbowAngle, 165, 140);
  const tempo = component(m.eccentricSec, 2.0, 0.6);
  const flare = m.maxFlareAngle != null ? component(m.maxFlareAngle, 60, 85) : null;
  const score =
    camera === 'B_FOOT_END' && flare != null
      ? 0.3 * depth + 0.2 * lockout + 0.25 * tempo + 0.25 * flare
      : 0.35 * depth + 0.25 * lockout + 0.4 * tempo;
  return score * 100;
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
