import { PHASE_MODELS, type PhaseModel } from './phaseModel';
import { RaiseCounter } from './raiseCounter';
import { RepCounter, type RepEvent } from './repCounter';
import { repScore, weightedScore } from './scoring';
import { LM, type CameraPosition, type PoseFrame, type RepMetrics } from './types';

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
  newCounter(): Counter;
  score(m: RepMetrics, camera: CameraPosition): number;
}

const BENCH: Movement = { model: PHASE_MODELS.bench, newCounter: () => new RepCounter(), score: repScore };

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
};

export const movementOf = (exerciseId: string): Movement => OTHERS[exerciseId] ?? BENCH;

/** True when the best seen hand is above its shoulder in the image. */
export function handsRaised({ points: p }: PoseFrame): boolean {
  const [shoulder, wrist] =
    p[LM.LEFT_WRIST].visibility >= p[LM.RIGHT_WRIST].visibility ? [p[LM.LEFT_SHOULDER], p[LM.LEFT_WRIST]] : [p[LM.RIGHT_SHOULDER], p[LM.RIGHT_WRIST]];
  return wrist.y < shoulder.y;
}

/** Hides the other arm, so everything after this only sees the arm holding the dumbbell. */
export function oneArm(frame: PoseFrame, arm: Arm): PoseFrame {
  const hidden: number[] = arm === 'LEFT' ? [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST] : [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST];
  return { ...frame, points: frame.points.map((p, i) => (hidden.includes(i) ? { ...p, visibility: 0 } : p)) };
}
