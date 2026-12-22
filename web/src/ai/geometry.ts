import { LM, type CameraPosition, type PoseFrame, type PosePoint } from './types';

const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Angle in degrees at point b, formed by the segments b→a and b→c (3D when z is set). NaN if a segment has zero length. */
export function angleAt(a: PosePoint, b: PosePoint, c: PosePoint): number {
  const ab = [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)];
  const cb = [c.x - b.x, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)];
  const magnitude = Math.hypot(...ab) * Math.hypot(...cb);
  if (magnitude === 0) return NaN;
  const cos = Math.min(1, Math.max(-1, (ab[0] * cb[0] + ab[1] * cb[1] + ab[2] * cb[2]) / magnitude));
  return toDeg(Math.acos(cos));
}

/**
 * Torso angle against the horizontal, seen from the side (camera A).
 * Positive = shoulders higher than hips (incline), negative = decline, about 0 = flat.
 * Image y grows downwards, so a higher shoulder has a smaller y.
 */
export function torsoInclineDeg(shoulder: PosePoint, hip: PosePoint): number {
  return toDeg(Math.atan2(hip.y - shoulder.y, Math.abs(hip.x - shoulder.x)));
}

/** Moving average to smooth landmark jitter. */
export class MovingAverage {
  private window: number[] = [];
  constructor(private readonly size = 5) {}

  add(value: number): number {
    this.window.push(value);
    if (this.window.length > this.size) this.window.shift();
    return this.window.reduce((s, v) => s + v, 0) / this.window.length;
  }

  reset() {
    this.window = [];
  }
}

export const MIN_VISIBILITY = 0.5;

/** Joint measurements for one frame of a dumbbell bench press. */
export interface BenchFrameMetrics {
  armsVisible: boolean;
  elbowAngle: number;
  /** Upper arm vs torso (elbow flare). Rules use it from camera A only: tests showed the foot end view cannot judge it. */
  flareAngle: number | null;
  /** Torso vs horizontal (bench angle). Only from camera A. */
  torsoAngle: number | null;
}

const HIDDEN: BenchFrameMetrics = { armsVisible: false, elbowAngle: NaN, flareAngle: null, torsoAngle: null };

/**
 * Turns raw landmarks into bench press measurements.
 * Plan B (lying pose is unstable): only shoulder, elbow and wrist are required; hips are optional.
 */
export function extractBenchMetrics(frame: PoseFrame, camera: CameraPosition): BenchFrameMetrics {
  const p = frame.points;
  if (p.length <= LM.RIGHT_HIP) return HIDDEN;
  // Angles from 3D world landmarks when available, so a slanted phone does not shrink them; visibility and torso stay 2D.
  const w = frame.world && frame.world.length > LM.RIGHT_HIP ? frame.world : p;

  const side = (s: number, e: number, wr: number, h: number) => {
    const [shoulder, elbow, wrist, hip] = [p[s], p[e], p[wr], p[h]];
    return {
      shoulder,
      hip,
      armVisibility: Math.min(shoulder.visibility, elbow.visibility, wrist.visibility),
      elbowAngle: angleAt(w[s], w[e], w[wr]),
      hipVisible: hip.visibility >= MIN_VISIBILITY,
      flareAngle: angleAt(w[h], w[s], w[e]),
    };
  };
  const left = side(LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST, LM.LEFT_HIP);
  const right = side(LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST, LM.RIGHT_HIP);

  if (camera === 'A_SIDE') {
    // From the side one arm hides the other: use the arm the model sees best.
    const s = left.armVisibility >= right.armVisibility ? left : right;
    if (s.armVisibility < MIN_VISIBILITY) return HIDDEN;
    return {
      armsVisible: true,
      elbowAngle: s.elbowAngle,
      flareAngle: s.hipVisible ? s.flareAngle : null,
      torsoAngle: s.hipVisible ? torsoInclineDeg(s.shoulder, s.hip) : null,
    };
  }

  if (left.armVisibility < MIN_VISIBILITY || right.armVisibility < MIN_VISIBILITY) return HIDDEN;
  return {
    armsVisible: true,
    elbowAngle: (left.elbowAngle + right.elbowAngle) / 2,
    flareAngle: left.hipVisible && right.hipVisible ? Math.max(left.flareAngle, right.flareAngle) : null,
    torsoAngle: null,
  };
}
