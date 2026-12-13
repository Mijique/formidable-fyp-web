import type { Violation } from './types';

/**
 * Delivers corrections immediately, but:
 *  - one message at a time (at least minGapMs between any two),
 *  - the same mistake is not repeated within cooldownMs (3 s),
 *  - when several mistakes happen together, the lowest priority number (most important) wins.
 */
export class FeedbackManager {
  private lastByCode = new Map<string, number>();
  private lastAnyAt: number | null = null;
  voiceEnabled = true;

  constructor(
    private readonly speak: ((text: string) => void) | null,
    private readonly clock: () => number,
    private readonly cooldownMs = 3000,
    private readonly minGapMs = 1500,
  ) {}

  /** Returns the message that was delivered, or null if it was held back. */
  offer(violations: Violation[]): string | null {
    if (violations.length === 0) return null;
    const now = this.clock();
    if (this.lastAnyAt != null && now - this.lastAnyAt < this.minGapMs) return null;

    const chosen = [...violations]
      .sort((a, b) => a.rule.priority - b.rule.priority)
      .find((v) => {
        const previous = this.lastByCode.get(v.rule.mistakeCode);
        return previous == null || now - previous >= this.cooldownMs;
      });
    if (!chosen) return null;

    this.lastByCode.set(chosen.rule.mistakeCode, now);
    this.lastAnyAt = now;
    if (this.voiceEnabled) this.speak?.(chosen.rule.message);
    return chosen.rule.message;
  }

  reset() {
    this.lastByCode.clear();
    this.lastAnyAt = null;
  }
}
