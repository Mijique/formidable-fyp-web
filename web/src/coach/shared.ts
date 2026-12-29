import { CoachSession, type RepResult } from '@/ai/coachSession';
import type { Arm } from '@/ai/movements';
import { FeedbackManager } from '@/ai/feedback';
import { RuleEngine, rulesFor } from '@/ai/rules';
import { MIN_VISIBILITY } from '@/ai/geometry';
import { LEG_SKELETON, SKELETON, type CameraPosition, type PosePoint } from '@/ai/types';
import type { Exercise, Profile } from '@/lib/api';

/** Everything the summary screen needs about a finished set. */
export interface SetOutcome {
  source: 'LIVE' | 'VIDEO';
  exercise: Exercise;
  camera: CameraPosition;
  weight: number;
  reps: RepResult[];
  setScore: number | null;
  topMistake: string | null;
  /** Video file name, so exported reps can be traced back to a participant. */
  fileName?: string;
}

/** The last analysed video, so Profile can export its reps. Kept until the app is closed. */
let lastVideo: SetOutcome | null = null;
export const rememberVideo = (o: SetOutcome) => void (lastVideo = o);
export const lastVideoOutcome = () => lastVideo;

/** One row per rep for labelling and model training in Colab. `label` is left empty for a human to fill. */
export function repsCsv(o: SetOutcome): string {
  const rows = [['file', 'exercise', 'camera', 'weight', 'rep_no', 'min_elbow', 'max_elbow', 'eccentric_sec', 'max_flare', 'rule_score', 'rule_mistakes', 'label']];
  for (const r of o.reps) {
    const m = r.metrics;
    rows.push([o.fileName ?? '', o.exercise.exerciseId, o.camera, String(o.weight), String(r.repNo), m.minElbowAngle.toFixed(1),
      m.maxElbowAngle.toFixed(1), m.eccentricSec.toFixed(2), m.maxFlareAngle == null ? '' : m.maxFlareAngle.toFixed(1),
      r.score.toFixed(1), r.mistakes.join('|'), '']);
  }
  // Quote every cell: file names may contain commas.
  return rows.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n') + '\n';
}

/** Saves the reps of a set as a CSV file. */
export function downloadReps(outcome: SetOutcome) {
  const url = URL.createObjectURL(new Blob([repsCsv(outcome)], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = (outcome.fileName ?? 'set').replace(/\.[^.]+$/, '') + '_reps.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildSession(exercise: Exercise, camera: CameraPosition, profile: Profile, feedback: FeedbackManager, arm: Arm | null) {
  feedback.voiceEnabled = profile.voiceOn;
  const engine = new RuleEngine(rulesFor(exercise.rules, camera), profile.level === 'BEGINNER');
  return new CoachSession(exercise, camera, engine, feedback, undefined, undefined, arm);
}

export function outcomeOf(session: CoachSession, source: SetOutcome['source'], exercise: Exercise, weight: number): SetOutcome {
  const reps = session.finish();
  return { source, exercise, camera: session.camera, weight, reps, setScore: session.setScore(), topMistake: session.topMistake() };
}

export function sizeCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

/** Draws the torso with the arms, or with the legs for a squat. Lime when the form is fine, red right after a mistake. */
export function drawSkeleton(ctx: CanvasRenderingContext2D, points: PosePoint[], mistake: boolean, legs = false) {
  if (points.length === 0) return;
  const lines = legs ? LEG_SKELETON : SKELETON;
  const color = mistake ? '#FF4D5E' : '#C6FF3D';
  const scale = Math.max(ctx.canvas.width, ctx.canvas.height);
  const seen = (i: number) => points[i] && points[i].visibility >= MIN_VISIBILITY;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, scale / 180);
  ctx.shadowColor = color;
  ctx.shadowBlur = scale / 60;
  for (const [a, b] of lines) {
    if (!seen(a) || !seen(b)) continue;
    ctx.beginPath();
    ctx.moveTo(points[a].x, points[a].y);
    ctx.lineTo(points[b].x, points[b].y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  const joints = new Set(lines.flat());
  for (const i of joints) {
    if (!seen(i)) continue;
    ctx.beginPath();
    ctx.fillStyle = '#0B0C0F';
    ctx.arc(points[i].x, points[i].y, Math.max(5, scale / 110), 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(2, scale / 300);
    ctx.stroke();
  }
}

export class CoachError extends Error {}

export function cameraErrorMessage(e: unknown): string {
  if (e instanceof CoachError) return e.message;
  const name = (e as { name?: string }).name;
  if (name === 'NotAllowedError') return 'Camera access was blocked. Allow the camera for this site in your browser settings, then try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device.';
  if (name === 'NotReadableError') return 'The camera is being used by another app. Close that app and try again.';
  console.error(e);
  return 'Could not start the camera or the AI model. Reload the page and try again.';
}

/** "Flat Dumbbell Bench Press" → "Flat bench press", "Barbell Back Squat" → "Back squat". Also takes a list of names. */
export const shortName = (names: string) =>
  names
    .split(', ')
    .map((name) => {
      const short = name.replace(/(Dumbbell|Barbell|Lean-Away) /g, '');
      return short.charAt(0) + short.slice(1).toLowerCase();
    })
    .join(', ');

/** Flat, incline and decline bench press first, then the rest in their own order. */
export function benchFirst<T extends { name: string }>(exercises: T[]): T[] {
  const order = ['Flat', 'Incline', 'Decline'];
  const rank = (e: T) => (order.indexOf(e.name.split(' ')[0]) + order.length + 1) % (order.length + 1);
  return [...exercises].sort((a, b) => rank(a) - rank(b));
}

export const unitLabel = (p: Profile | undefined) => (p?.unit === 'LB' ? 'lb' : 'kg');
export const weightStep = (p: Profile | undefined) => (p?.unit === 'LB' ? 5 : 2);
