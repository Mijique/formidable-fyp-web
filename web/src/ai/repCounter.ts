import type { RepMetrics } from './types';

export type RepEvent =
  /** The press reached the top: depth, lowering time and elbow flare are known. */
  | { type: 'bottom'; repIndex: number; minElbowAngle: number; eccentricSec: number; maxFlareAngle: number | null }
  /** The rep is finished, including how far the arms extended at the top (lockout). */
  | { type: 'completed'; repIndex: number; metrics: RepMetrics };

type Phase = 'WAITING_FOR_TOP' | 'TOP' | 'BOTTOM';
type Bottom = Extract<RepEvent, { type: 'bottom' }>;
type Sample = { ms: number; elbow: number; flare: number | null };

/** Share of the elbow's travel ignored at each end when timing the lowering, so pauses are not counted. */
const TRAVEL_MARGIN = 0.15;

/**
 * Rep detection for pressing movements, driven by the trained phase model: `topProbability` is how sure
 * the model is that the arms are at the top. The gap between the two limits stops flicker near 0.5.
 *
 *   WAITING_FOR_TOP → (p > 0.6) → TOP → (p < 0.4) → BOTTOM → (p > 0.6) → TOP   rep counted, emits "bottom"
 *
 * "completed" is emitted when the next descent starts or on finish(), so the full lockout angle is captured.
 * With `lowersToTop` (a curl) the weight is lowered on the way back to the top, so that part is timed instead.
 * Reaching the top again within `minRepMs` is the same rep: the model wavered, nobody presses that fast.
 */
export class RepCounter {
  phase: Phase = 'WAITING_FOR_TOP';
  repCount = 0;

  private window: { ms: number; p: number }[] = [];
  /** Everything since the arms last arrived at the top. */
  private samples: Sample[] = [];
  private maxAngle = 0;
  private pending: Bottom | null = null;
  private countedAtMs = -Infinity;

  constructor(
    private readonly enterTop = 0.6,
    private readonly leaveTop = 0.4,
    private readonly smoothingMs = 250,
    private readonly minRepMs = 1000,
    private readonly lowersToTop = false,
  ) {}

  onFrame(timestampMs: number, topProbability: number, elbowAngle: number, flareAngle: number | null = null): RepEvent[] {
    if (Number.isNaN(elbowAngle)) return [];
    this.window.push({ ms: timestampMs, p: topProbability });
    while (timestampMs - this.window[0].ms > this.smoothingMs) this.window.shift();
    const p = this.window.reduce((s, w) => s + w.p, 0) / this.window.length;

    const events: RepEvent[] = [];
    const sameRep = timestampMs - this.countedAtMs < this.minRepMs;
    if (this.phase === 'BOTTOM' && !sameRep) this.finalizePending(events);
    if (this.phase !== 'WAITING_FOR_TOP') this.samples.push({ ms: timestampMs, elbow: elbowAngle, flare: flareAngle });
    if (this.phase === 'TOP') {
      this.maxAngle = Math.max(this.maxAngle, elbowAngle);
      if (p < this.leaveTop) {
        if (!sameRep) this.finalizePending(events);
        this.phase = 'BOTTOM';
      }
    } else if (p > this.enterTop) {
      if (this.phase === 'BOTTOM' && !sameRep) {
        this.repCount++;
        this.countedAtMs = timestampMs;
        this.pending = this.measure();
        events.push(this.pending);
      }
      this.maxAngle = this.pending && sameRep ? Math.max(this.maxAngle, elbowAngle) : elbowAngle;
      this.phase = 'TOP';
      this.samples = [{ ms: timestampMs, elbow: elbowAngle, flare: flareAngle }];
    }
    return events;
  }

  /** Call when the set ends, to emit the last rep. */
  finish(): RepEvent[] {
    const events: RepEvent[] = [];
    this.finalizePending(events);
    this.phase = 'WAITING_FOR_TOP';
    return events;
  }

  private measure(): Bottom {
    const s = this.samples;
    let low = 0;
    for (let i = 1; i < s.length; i++) if (s[i].elbow < s[low].elbow) low = i;
    // The lowering, always from straight to bent: read backwards for a curl.
    const before = this.lowersToTop ? s.slice(low).reverse() : s.slice(0, low + 1);
    const top = Math.max(...before.map((x) => x.elbow));
    const margin = (top - s[low].elbow) * TRAVEL_MARGIN;
    const start = before.findLastIndex((x) => x.elbow >= top - margin);
    const end = before.findIndex((x, i) => i >= start && x.elbow <= s[low].elbow + margin);
    // Flare matters while the arm is bent; at the top the upper arm is always far from the torso.
    const bent = s.filter((x) => x.flare != null && x.elbow <= s[low].elbow + 2 * margin).map((x) => x.flare!);
    return {
      type: 'bottom',
      repIndex: this.repCount,
      minElbowAngle: s[low].elbow,
      // The timed part is 70% of the way down; scale it up to the whole way.
      eccentricSec: Math.abs(before[end].ms - before[start].ms) / 1000 / (1 - 2 * TRAVEL_MARGIN),
      maxFlareAngle: bent.length > 0 ? Math.max(...bent) : null,
    };
  }

  private finalizePending(events: RepEvent[]) {
    const bottom = this.pending;
    if (!bottom) return;
    const { repIndex, minElbowAngle, eccentricSec, maxFlareAngle } = bottom;
    events.push({ type: 'completed', repIndex, metrics: { minElbowAngle, maxElbowAngle: this.maxAngle, eccentricSec, maxFlareAngle } });
    this.pending = null;
  }
}
