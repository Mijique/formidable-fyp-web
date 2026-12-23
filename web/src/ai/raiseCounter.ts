import type { RepEvent } from './repCounter';

type Sample = { ms: number; elbow: number; raise: number };

/** Share of the arm's travel ignored at each end when timing the lowering, as in RepCounter. */
const TRAVEL_MARGIN = 0.15;
/** The arm counts as fully lowered this long after the model says "down", if it has not already stopped. */
const SETTLE_MS = 500;

/**
 * Rep detection for one-arm raises. `raisedProbability` is how sure the trained model is that the arm is up.
 * A rep starts and ends with the arm down, the opposite of a press:
 *
 *   WAITING → (p < 0.4) → DOWN → (p > 0.6) → UP → (p < 0.4) → DOWN   rep counted
 *
 * Both events are sent together once the arm has stopped, so the whole lowering is timed.
 * In the metrics, maxFlareAngle is the highest upper arm angle and the elbow angles are those while the arm is up.
 */
export class RaiseCounter {
  phase: 'WAITING_FOR_TOP' | 'DOWN' | 'UP' = 'WAITING_FOR_TOP';
  repCount = 0;

  private window: { ms: number; p: number }[] = [];
  /** Everything since the arm went up. */
  private samples: Sample[] = [];
  private countedAt: number | null = null;

  constructor(
    private readonly enterUp = 0.6,
    private readonly leaveUp = 0.4,
    private readonly smoothingMs = 250,
  ) {}

  onFrame(timestampMs: number, raisedProbability: number, elbowAngle: number, raiseAngle: number | null = null): RepEvent[] {
    if (Number.isNaN(elbowAngle) || raiseAngle == null) return [];
    this.window.push({ ms: timestampMs, p: raisedProbability });
    while (timestampMs - this.window[0].ms > this.smoothingMs) this.window.shift();
    const p = this.window.reduce((s, w) => s + w.p, 0) / this.window.length;

    const events: RepEvent[] = [];
    const last = this.samples.at(-1);
    if (this.countedAt != null) {
      const stopped = last != null && raiseAngle >= last.raise;
      if (!stopped) this.samples.push({ ms: timestampMs, elbow: elbowAngle, raise: raiseAngle });
      if (stopped || p > this.enterUp || timestampMs - this.countedAt >= SETTLE_MS) events.push(...this.finish());
    } else if (this.phase === 'UP') {
      this.samples.push({ ms: timestampMs, elbow: elbowAngle, raise: raiseAngle });
    }

    if (this.phase === 'UP' && p < this.leaveUp) {
      this.phase = 'DOWN';
      this.repCount++;
      this.countedAt = timestampMs;
    } else if (this.phase === 'WAITING_FOR_TOP' && p < this.leaveUp) {
      this.phase = 'DOWN';
    } else if (this.phase === 'DOWN' && p > this.enterUp) {
      this.phase = 'UP';
      this.samples = [{ ms: timestampMs, elbow: elbowAngle, raise: raiseAngle }];
    }
    return events;
  }

  /** Sends the counted rep if its lowering is still being timed. Also call when the set ends. */
  finish(): RepEvent[] {
    if (this.countedAt == null) return [];
    this.countedAt = null;
    const s = this.samples;
    this.samples = [];
    let high = 0;
    for (let i = 1; i < s.length; i++) if (s[i].raise > s[high].raise) high = i;
    const peak = s[high].raise;
    const low = Math.min(...s.slice(high).map((x) => x.raise));
    const margin = (peak - low) * TRAVEL_MARGIN;
    const start = s.findLastIndex((x) => x.raise >= peak - margin);
    const end = s.findIndex((x, i) => i >= start && x.raise <= low + margin);
    const up = s.filter((x) => x.raise >= peak - 2 * margin).map((x) => x.elbow);
    const metrics = {
      minElbowAngle: Math.min(...up),
      maxElbowAngle: Math.max(...up),
      eccentricSec: (s[end].ms - s[start].ms) / 1000 / (1 - 2 * TRAVEL_MARGIN),
      maxFlareAngle: peak,
    };
    return [
      { type: 'bottom', repIndex: this.repCount, minElbowAngle: metrics.minElbowAngle, eccentricSec: metrics.eccentricSec, maxFlareAngle: peak },
      { type: 'completed', repIndex: this.repCount, metrics },
    ];
  }
}
