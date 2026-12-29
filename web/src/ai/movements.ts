import { PHASE_MODELS, type PhaseModel } from './phaseModel';
import { RaiseCounter } from './raiseCounter';
import { RepCounter, type RepEvent } from './repCounter';
import { repScore, weightedScore } from './scoring';
import { LM, type CameraPosition, type PoseFrame, type PosePoint, type RepMetrics } from './types';

export type Arm = 'LEFT' | 'RIGHT';

export interface Counter {
  readonly phase: string;
  readonly repCount: number;
  onFrame(timestampMs: number, topProbability: number, elbowAngle: number, armAngle?: number | null): RepEvent[];
  finish(): RepEvent[];
}

/** How the coach watches one kind of movement. */
export interface Movement {
  model: PhaseModel;
  /** The top position is above the head, so hands below the shoulders (dumbbells on the thighs) are never the top. */
  overhead?: boolean;
  /** The knees do the work, not the elbows. */
  legs?: boolean;
  newCounter(): Counter;
  score(m: RepMetrics, camera: CameraPosition): number;
}

const BENCH: Movement = { model: PHASE_MODELS.bench, newCounter: () => new RepCounter(), score: repScore };

/** Straight arms or legs are the resting position, and the weight is lowered on the way back to it. */
const pullCounter = () => new RepCounter(0.6, undefined, undefined, undefined, true);

/** Leg extension: a rep starts and ends with bent knees, so it is counted like a raise with the knee angle as the height. */
class KneeRaiseCounter extends RaiseCounter {
  onFrame(timestampMs: number, straightProbability: number, kneeAngle: number) {
    return super.onFrame(timestampMs, straightProbability, kneeAngle, kneeAngle);
  }
}

/** Exercises that are not a bench press. */
const OTHERS: Record<string, Movement> = {
  db_shoulder_press: {
    model: PHASE_MODELS.shoulderPress,
    overhead: true,
    newCounter: () => new RepCounter(),
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 90, 125], [0.3, m.maxElbowAngle, 125, 100], [0.3, m.eccentricSec, 1.2, 0.4]]),
  },
  overhead_extension: {
    model: PHASE_MODELS.overheadExtension,
    overhead: true,
    newCounter: () => new RepCounter(),
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 115, 140], [0.3, m.maxElbowAngle, 130, 105], [0.3, m.eccentricSec, 1.2, 0.4]]),
  },
  lean_away_lateral_raise: {
    model: PHASE_MODELS.lateralRaise,
    newCounter: () => new RaiseCounter(),
    score: (m) => weightedScore([[0.45, m.maxFlareAngle ?? 0, 80, 50], [0.2, m.minElbowAngle, 120, 90], [0.35, m.eccentricSec, 0.8, 0.3]]),
  },
  db_bicep_curl: {
    // Counted a little later than the others: at 0.6 the rep was counted halfway down and the lowering looked too fast.
    model: PHASE_MODELS.bicepCurl,
    newCounter: () => new RepCounter(0.8, undefined, undefined, undefined, true),
    score: (m) => weightedScore([[0.3, m.minElbowAngle, 92, 125], [0.25, m.maxElbowAngle, 134, 105], [0.25, m.eccentricSec, 0.7, 0.2], [0.2, m.maxFlareAngle ?? 0, 29, 59]]),
  },
  back_squat: {
    model: PHASE_MODELS.squat,
    legs: true,
    newCounter: () => new RepCounter(),
    score: (m) => weightedScore([[0.6, m.minElbowAngle, 102, 135], [0.4, m.eccentricSec, 1, 0.4]]),
  },
  barbell_row: {
    model: PHASE_MODELS.barbellRow,
    newCounter: pullCounter,
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 115, 145], [0.3, m.maxElbowAngle, 140, 115], [0.3, m.eccentricSec, 0.6, 0.2]]),
  },
  rear_delt_row: {
    model: PHASE_MODELS.rearDeltRow,
    newCounter: pullCounter,
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 112, 140], [0.3, m.maxElbowAngle, 150, 125], [0.3, m.eccentricSec, 0.6, 0.2]]),
  },
  lat_pulldown: {
    model: PHASE_MODELS.pulldown,
    overhead: true,
    newCounter: pullCounter,
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 105, 135], [0.3, m.maxElbowAngle, 140, 115], [0.3, m.eccentricSec, 0.6, 0.2]]),
  },
  reverse_grip_pulldown: {
    model: PHASE_MODELS.pulldown,
    overhead: true,
    newCounter: pullCounter,
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 105, 135], [0.3, m.maxElbowAngle, 140, 115], [0.3, m.eccentricSec, 0.6, 0.2]]),
  },
  leg_extension: {
    model: PHASE_MODELS.legExtension,
    legs: true,
    newCounter: () => new KneeRaiseCounter(),
    score: (m) => weightedScore([[0.6, m.maxFlareAngle ?? 0, 145, 115], [0.4, m.eccentricSec, 0.7, 0.2]]),
  },
  leg_press: {
    model: PHASE_MODELS.legPress,
    legs: true,
    newCounter: () => new RepCounter(),
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 100, 130], [0.3, m.maxElbowAngle, 140, 115], [0.3, m.eccentricSec, 1, 0.3]]),
  },
  lying_leg_curl: {
    model: PHASE_MODELS.legCurl,
    legs: true,
    newCounter: pullCounter,
    score: (m) => weightedScore([[0.4, m.minElbowAngle, 95, 125], [0.3, m.maxElbowAngle, 145, 120], [0.3, m.eccentricSec, 0.6, 0.2]]),
  },
};

export const movementOf = (exerciseId: string): Movement => OTHERS[exerciseId] ?? BENCH;

/** True when the best seen hand is above its shoulder in the image. */
export function handsRaised({ points: p }: PoseFrame): boolean {
  const [shoulder, wrist] =
    p[LM.LEFT_WRIST].visibility >= p[LM.RIGHT_WRIST].visibility ? [p[LM.LEFT_SHOULDER], p[LM.LEFT_WRIST]] : [p[LM.RIGHT_SHOULDER], p[LM.RIGHT_WRIST]];
  return wrist.y < shoulder.y;
}

const LEG_FOR_ARM: [arm: number, leg: number][] = [
  [LM.LEFT_SHOULDER, LM.LEFT_HIP], [LM.LEFT_ELBOW, LM.LEFT_KNEE], [LM.LEFT_WRIST, LM.LEFT_ANKLE], [LM.LEFT_HIP, LM.LEFT_SHOULDER],
  [LM.RIGHT_SHOULDER, LM.RIGHT_HIP], [LM.RIGHT_ELBOW, LM.RIGHT_KNEE], [LM.RIGHT_WRIST, LM.RIGHT_ANKLE], [LM.RIGHT_HIP, LM.RIGHT_SHOULDER],
];

/** Puts hip, knee and ankle where shoulder, elbow and wrist are expected, so a leg exercise uses the same code as a press. */
export function legsAsArms(frame: PoseFrame): PoseFrame {
  const swap = (from: PosePoint[]) => {
    const to = [...from];
    if (from.length > LM.RIGHT_ANKLE) for (const [arm, leg] of LEG_FOR_ARM) to[arm] = from[leg];
    return to;
  };
  return { ...frame, points: swap(frame.points), world: frame.world && swap(frame.world) };
}

/** Hides the other arm, so everything after this only sees the arm holding the dumbbell. */
export function oneArm(frame: PoseFrame, arm: Arm): PoseFrame {
  const hidden: number[] = arm === 'LEFT' ? [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST] : [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST];
  return { ...frame, points: frame.points.map((p, i) => (hidden.includes(i) ? { ...p, visibility: 0 } : p)) };
}
