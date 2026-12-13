/** One body landmark in image pixels (not normalised), so angles are not distorted by the aspect ratio. */
export interface PosePoint {
  x: number;
  y: number;
  /** Depth; only set on 3D world landmarks. */
  z?: number;
  visibility: number;
}

/** One analysed frame. `points` holds the 33 MediaPipe landmarks, or is empty when nobody was found. */
export interface PoseFrame {
  timestampMs: number;
  points: PosePoint[];
  /** The same 33 landmarks in metres, centred on the hips. Joint angles from these do not depend on the camera angle. */
  world?: PosePoint[];
  width: number;
  height: number;
}

/** The two fixed phone positions supported for bench press. Rules may also use "BOTH". */
export type CameraPosition = 'A_SIDE' | 'B_FOOT_END';

export const CAMERA_LABEL: Record<CameraPosition, string> = {
  A_SIDE: 'Side of bench',
  B_FOOT_END: 'Foot end, raised',
};

/** MediaPipe Pose landmark indices used by Formidable. */
export const LM = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
} as const;

/** Lines drawn for the skeleton overlay (arms and torso). */
export const SKELETON: [number, number][] = [
  [LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER],
  [LM.LEFT_SHOULDER, LM.LEFT_ELBOW],
  [LM.LEFT_ELBOW, LM.LEFT_WRIST],
  [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW],
  [LM.RIGHT_ELBOW, LM.RIGHT_WRIST],
  [LM.LEFT_SHOULDER, LM.LEFT_HIP],
  [LM.RIGHT_SHOULDER, LM.RIGHT_HIP],
  [LM.LEFT_HIP, LM.RIGHT_HIP],
];

/** One technique rule from the knowledge base (table exercise_rules). */
export interface FormRule {
  ruleId: string;
  exerciseId: string;
  cameraPosition: CameraPosition | 'BOTH';
  mistakeCode: string;
  metric: string;
  operator: '>' | '<' | 'range';
  threshold: number;
  beginnerTolerance: number;
  priority: number;
  message: string;
  source: string;
}

export const RuleMetric = {
  MIN_ELBOW_ANGLE: 'min_elbow_angle',
  MAX_ELBOW_ANGLE: 'max_elbow_angle',
  ECCENTRIC_SEC: 'eccentric_sec',
  MAX_FLARE_ANGLE: 'max_flare_angle',
  TORSO_ANGLE_RANGE: 'torso_angle_range',
} as const;

/** Measurements for one finished rep. */
export interface RepMetrics {
  minElbowAngle: number;
  maxElbowAngle: number;
  eccentricSec: number;
  maxFlareAngle: number | null;
}

export interface Violation {
  rule: FormRule;
  value: number;
}
