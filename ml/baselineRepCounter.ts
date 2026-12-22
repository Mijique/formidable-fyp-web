import type { RepMetrics } from '../web/src/ai/types';

export type RepEvent =
  /** Lowering ended: depth, lowering speed and elbow flare are known. */
  | { type: 'bottom'; repIndex: number; minElbowAngle: number; eccentricSec: number; maxFlareAngle: number | null }
  /** The rep is finished, including how far the arms extended at the top (lockout). */
  | { type: 'completed'; repIndex: number; metrics: RepMetrics };

type Phase = 'WAITING_FOR_TOP' | 'TOP' | 'DESCENDING' | 'ASCENDING';
type Bottom = Extract<RepEvent, { type: 'bottom' }>;

/**
 * Rep detection state machine for pressing movements, driven by the elbow angle.
 *
 *   WAITING_FOR_TOP → (angle > top) → TOP
 *   TOP → (angle < descentStart) → DESCENDING          lowering timer starts
 *   DESCENDING → (angle rises turnaround above its minimum) → ASCENDING   emits "bottom"
 *   ASCENDING → (angle > top) → TOP                    rep counted
 *   ASCENDING → (angle drops turnaround below its peak) → DESCENDING   partial rep, no lockout
 *
 * "completed" is emitted when the next descent starts or on finish(), so the full lockout angle is captured.
 */
/** The app's first version, kept only to compare against. */
export class RepCounter {
  phase: Phase = 'WAITING_FOR_TOP';
  /** Reps shown to the user. Increases as soon as the arms pass the top angle. */
  repCount = 0;

  private descentStartMs = 0;
  private minAngle = Number.MAX_VALUE;
  private minAngleMs = 0;
  private maxFlare: number | null = null;
  private maxAngle = 0;
  private pending: Bottom | null = null;
  private pendingCounted = false;

  constructor(
    private readonly topAngle = 160,
    private readonly descentStartAngle = 155,
    private readonly turnaroundDelta = 10,
  ) {}

  onFrame(timestampMs: number, elbowAngle: number, flareAngle: number | null = null): RepEvent[] {
    if (Number.isNaN(elbowAngle)) return [];
    const events: RepEvent[] = [];
    switch (this.phase) {
      case 'WAITING_FOR_TOP':
        if (elbowAngle > this.topAngle) {
          this.phase = 'TOP';
          this.maxAngle = elbowAngle;
        }
        break;
      case 'TOP':
        this.maxAngle = Math.max(this.maxAngle, elbowAngle);
        if (elbowAngle < this.descentStartAngle) {
          this.finalizePending(events);
          this.startDescent(timestampMs, elbowAngle, flareAngle);
        }
        break;
      case 'DESCENDING':
        if (elbowAngle < this.minAngle) {
          this.minAngle = elbowAngle;
          this.minAngleMs = timestampMs;
        }
        if (flareAngle != null) this.maxFlare = Math.max(this.maxFlare ?? flareAngle, flareAngle);
        if (elbowAngle > this.minAngle + this.turnaroundDelta) {
          const bottom: Bottom = {
            type: 'bottom',
            repIndex: this.repCount + 1,
            minElbowAngle: this.minAngle,
            eccentricSec: (this.minAngleMs - this.descentStartMs) / 1000,
            maxFlareAngle: this.maxFlare,
          };
          this.pending = bottom;
          this.pendingCounted = false;
          events.push(bottom);
          this.phase = 'ASCENDING';
          this.maxAngle = elbowAngle;
        }
        break;
      case 'ASCENDING':
        this.maxAngle = Math.max(this.maxAngle, elbowAngle);
        if (elbowAngle > this.topAngle) {
          this.phase = 'TOP';
          if (!this.pendingCounted) {
            this.repCount++;
            this.pendingCounted = true;
          }
        } else if (elbowAngle < this.maxAngle - this.turnaroundDelta) {
          // Started lowering again without reaching lockout.
          this.finalizePending(events);
          this.startDescent(timestampMs, elbowAngle, flareAngle);
        }
        break;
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

  private finalizePending(events: RepEvent[]) {
    const bottom = this.pending;
    if (!bottom) return;
    if (!this.pendingCounted) this.repCount++;
    events.push({
      type: 'completed',
      repIndex: bottom.repIndex,
      metrics: {
        minElbowAngle: bottom.minElbowAngle,
        maxElbowAngle: this.maxAngle,
        eccentricSec: bottom.eccentricSec,
        maxFlareAngle: bottom.maxFlareAngle,
      },
    });
    this.pending = null;
    this.pendingCounted = false;
  }

  private startDescent(timestampMs: number, elbowAngle: number, flareAngle: number | null) {
    this.phase = 'DESCENDING';
    this.descentStartMs = timestampMs;
    this.minAngle = elbowAngle;
    this.minAngleMs = timestampMs;
    this.maxFlare = flareAngle;
  }
}
