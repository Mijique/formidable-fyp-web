import { extractBenchMetrics, MovingAverage } from './geometry';
import { handsRaised, legsAsArms, movementOf, oneArm, type Arm } from './movements';
import { phaseFeatures } from './phaseFeatures';
import { topProbability } from './phaseModel';
import type { RepEvent } from './repCounter';
import { RuleEngine } from './rules';
import { FeedbackManager } from './feedback';
import type { CameraPosition, PoseFrame, RepMetrics, Violation } from './types';

/** Result of one rep, saved to the database at the end of the set. */
export interface RepResult {
  repNo: number;
  metrics: RepMetrics;
  score: number;
  mistakes: string[];
}

/** What the coach screen shows (the skeleton is drawn separately from the frame's points). */
export interface CoachState {
  reps: number;
  lastRepScore: number | null;
  armsVisible: boolean;
  /** True for a moment after a mistake: skeleton turns red. */
  showMistake: boolean;
  message: string | null;
}

export interface CoachExercise {
  exerciseId: string;
  name: string;
  benchAngleMin: number | null;
  benchAngleMax: number | null;
}

export const NOT_VISIBLE_MESSAGE = 'Adjust the phone so both arms are fully visible';
export const LEGS_NOT_VISIBLE_MESSAGE = 'Adjust the phone so your hips, knees and feet are fully visible';
export const ARM_NOT_VISIBLE_MESSAGE = 'Adjust the phone so your lifting arm is fully visible';

/** Runs one set: landmarks in → reps, scores and corrections out. Feed frames in time order. */
export class CoachSession {
  private readonly movement;
  private readonly counter;
  private readonly phaseOf: (frame: PoseFrame) => number | null;
  private smoothElbow = new MovingAverage(5);
  private smoothFlare = new MovingAverage(5);
  private smoothTorso = new MovingAverage(15);
  private mistakesByRep = new Map<number, string[]>();
  private benchChecked = false;
  private highlightUntilMs = 0;
  readonly results: RepResult[] = [];
  state: CoachState = { reps: 0, lastRepScore: null, armsVisible: false, showMistake: false, message: null };

  constructor(
    readonly exercise: CoachExercise,
    readonly camera: CameraPosition,
    private readonly engine: RuleEngine,
    private readonly feedback: FeedbackManager,
    private readonly mistakeHighlightMs = 1000,
    /** Replaces the trained model in tests. */
    phaseOf?: (frame: PoseFrame) => number | null,
    /** The arm holding the dumbbell, for one-arm exercises. */
    private readonly arm: Arm | null = null,
  ) {
    this.movement = movementOf(exercise.exerciseId);
    this.counter = this.movement.newCounter();
    this.phaseOf = phaseOf ?? ((frame) => {
      const features = phaseFeatures(frame);
      return features && topProbability(features, this.movement.model);
    });
  }

  onFrame(input: PoseFrame): CoachState {
    const legs = this.movement.legs;
    const frame = legs ? legsAsArms(input) : this.arm ? oneArm(input, this.arm) : input;
    // One arm is measured the way the side camera does it: the best seen arm.
    const m = extractBenchMetrics(frame, this.arm ? 'A_SIDE' : this.camera);
    if (!m.armsVisible) {
      this.state = { ...this.state, armsVisible: false, showMistake: false, message: legs ? LEGS_NOT_VISIBLE_MESSAGE : this.arm ? ARM_NOT_VISIBLE_MESSAGE : NOT_VISIBLE_MESSAGE };
      return this.state;
    }

    const elbow = this.smoothElbow.add(m.elbowAngle);
    // For the legs this would be the hip angle, which no squat rule uses.
    const flare = !legs && m.flareAngle != null ? this.smoothFlare.add(m.flareAngle) : null;
    let message = this.state.armsVisible ? this.state.message : null;

    // Bench angle check: side camera, before the first rep.
    if (!this.benchChecked && this.counter.phase === 'WAITING_FOR_TOP' && m.torsoAngle != null) {
      const torso = this.smoothTorso.add(m.torsoAngle);
      const v = this.engine.checkBenchAngle(torso, this.exercise.benchAngleMin, this.exercise.benchAngleMax);
      if (v) message = this.feedback.offer([v]) ?? message;
    }
    if (this.counter.phase !== 'WAITING_FOR_TOP') this.benchChecked = true;

    const top = this.movement.overhead && !handsRaised(frame) ? 0 : this.phaseOf(frame);
    const events = top == null ? [] : this.counter.onFrame(frame.timestampMs, top, elbow, flare);
    for (const event of events) {
      let violations: Violation[];
      if (event.type === 'bottom') {
        violations = this.engine.evaluateBottom(event);
        this.record(event.repIndex, violations);
      } else {
        violations = this.engine.evaluateCompletion(event.metrics);
        this.record(event.repIndex, violations);
        this.completeRep(event);
      }
      if (violations.length > 0) {
        this.highlightUntilMs = frame.timestampMs + this.mistakeHighlightMs;
        message = this.feedback.offer(violations) ?? message;
      }
    }

    this.state = {
      reps: this.counter.repCount,
      lastRepScore: this.results.at(-1)?.score ?? null,
      armsVisible: true,
      showMistake: frame.timestampMs < this.highlightUntilMs,
      message,
    };
    return this.state;
  }

  /** Ends the set and returns every rep, including the last one. */
  finish(): RepResult[] {
    for (const event of this.counter.finish()) {
      if (event.type === 'completed') {
        this.record(event.repIndex, this.engine.evaluateCompletion(event.metrics));
        this.completeRep(event);
      }
    }
    this.state = { ...this.state, reps: this.counter.repCount };
    return [...this.results];
  }

  setScore(): number | null {
    if (this.results.length === 0) return null;
    return this.results.reduce((s, r) => s + r.score, 0) / this.results.length;
  }

  /** Mistake code that happened most often in this set. */
  topMistake(): string | null {
    const counts = new Map<string, number>();
    for (const r of this.results) for (const m of r.mistakes) counts.set(m, (counts.get(m) ?? 0) + 1);
    let best: string | null = null;
    for (const [code, n] of counts) if (best == null || n > counts.get(best)!) best = code;
    return best;
  }

  private record(repIndex: number, violations: Violation[]) {
    if (violations.length === 0) return;
    const list = this.mistakesByRep.get(repIndex) ?? [];
    list.push(...violations.map((v) => v.rule.mistakeCode));
    this.mistakesByRep.set(repIndex, list);
  }

  private completeRep(event: Extract<RepEvent, { type: 'completed' }>) {
    this.results.push({
      repNo: event.repIndex,
      metrics: event.metrics,
      score: this.movement.score(event.metrics, this.camera),
      mistakes: [...new Set(this.mistakesByRep.get(event.repIndex) ?? [])],
    });
    this.mistakesByRep.delete(event.repIndex);
  }
}
