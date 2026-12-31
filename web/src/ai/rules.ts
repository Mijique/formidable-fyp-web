import type { RepEvent } from './repCounter';
import { RuleMetric, type CameraPosition, type FormRule, type RepMetrics, type Violation } from './types';

type Stage = 'BOTTOM' | 'COMPLETION' | 'PRE_SET';

/** Rules for one exercise and camera position (rules marked BOTH apply to either camera). */
export const rulesFor = (rules: FormRule[], camera: CameraPosition) =>
  rules.filter((r) => r.cameraPosition === camera || r.cameraPosition === 'BOTH');

/**
 * Knowledge-based inference: compares measured metrics with thresholds stored in the database.
 * Beginners get extra tolerance from each rule's beginnerTolerance.
 */
export class RuleEngine {
  constructor(private readonly rules: FormRule[], private readonly isBeginner: boolean) {}

  stageOf(metric: string): Stage {
    if (metric === RuleMetric.MAX_ELBOW_ANGLE) return 'COMPLETION';
    if (metric === RuleMetric.TORSO_ANGLE_RANGE) return 'PRE_SET';
    return 'BOTTOM';
  }

  evaluateBottom(event: Extract<RepEvent, { type: 'bottom' }>): Violation[] {
    return this.evaluate('BOTTOM', (metric) => {
      if (metric === RuleMetric.MIN_ELBOW_ANGLE) return event.minElbowAngle;
      if (metric === RuleMetric.ECCENTRIC_SEC) return event.eccentricSec;
      if (metric === RuleMetric.MAX_FLARE_ANGLE) return event.maxFlareAngle;
      return null;
    });
  }

  evaluateCompletion(metrics: RepMetrics): Violation[] {
    return this.evaluate('COMPLETION', (metric) => (metric === RuleMetric.MAX_ELBOW_ANGLE ? metrics.maxElbowAngle : null));
  }

  /** Checks the bench angle before a set, using the exercise's allowed range. */
  checkBenchAngle(torsoAngle: number, allowedMin: number | null, allowedMax: number | null): Violation | null {
    const rule = this.rules.find((r) => r.metric === RuleMetric.TORSO_ANGLE_RANGE);
    if (!rule || allowedMin == null || allowedMax == null) return null;
    const tolerance = this.isBeginner ? rule.beginnerTolerance : 0;
    return torsoAngle < allowedMin - tolerance || torsoAngle > allowedMax + tolerance ? { rule, value: torsoAngle } : null;
  }

  isViolated(rule: FormRule, value: number): boolean {
    const tolerance = this.isBeginner ? rule.beginnerTolerance : 0;
    if (rule.operator === '>') return value > rule.threshold + tolerance;
    if (rule.operator === '<') return value < rule.threshold - tolerance;
    return false;
  }

  private evaluate(stage: Stage, valueOf: (metric: string) => number | null): Violation[] {
    return this.rules
      .filter((r) => this.stageOf(r.metric) === stage)
      .flatMap((rule) => {
        const value = valueOf(rule.metric);
        return value != null && this.isViolated(rule, value) ? [{ rule, value }] : [];
      })
      .sort((a, b) => a.rule.priority - b.rule.priority);
  }
}
