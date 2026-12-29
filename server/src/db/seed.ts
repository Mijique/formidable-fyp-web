import { readFileSync } from 'node:fs';
import type { Db } from './client.js';
import { SCHEMA_SQL } from './schema.js';

interface KnowledgeBase {
  exercises: {
    exerciseId: string;
    name: string;
    splitDay: string;
    muscles: string;
    benchAngleMin?: number | null;
    benchAngleMax?: number | null;
    liveCoach: boolean;
    steps?: string[];
    commonMistakes?: string[];
    phonePlacement?: string | null;
  }[];
  rules: {
    ruleId: string;
    exerciseId: string;
    cameraPosition: string;
    mistakeCode: string;
    metric: string;
    operator: string;
    threshold: number;
    beginnerTolerance: number;
    priority: number;
    message: string;
    source: string;
  }[];
  schedule: { dayOfWeek: number; splitDay: string }[];
}

/** Names and coaching tips for each mistake the rules can detect. */
const MISTAKE_TYPES: [code: string, label: string, tip: string][] = [
  ['SHALLOW_DEPTH', 'Not lowering deep enough', 'Lower the dumbbells all the way before you press again.'],
  ['NO_LOCKOUT', 'Stopping too low at the top', 'Finish every rep with your arms almost straight, without locking your elbows.'],
  ['FAST_ECCENTRIC', 'Lowering too fast', 'Take about 2 seconds on the way down. Control builds strength.'],
  ['ELBOW_FLARE', 'Elbows flaring out', 'Keep your elbows about 45-60 degrees from your body, like an arrow, not a T.'],
  ['LOW_RAISE', 'Not raising high enough', 'Lift until your arm is level with your shoulder.'],
  ['BENT_ELBOW', 'Bending the elbow too much', 'Keep only a slight bend in your elbow, and hold it for the whole set.'],
  ['LOW_CURL', 'Not curling high enough', 'Bring the dumbbells up towards your shoulders on every rep.'],
  ['ELBOW_FORWARD', 'Elbows moving forward', 'Keep your elbows beside your ribs, so your biceps do the work.'],
  ['ARMS_NOT_STRAIGHT', 'Arms not straight between reps', 'Let your arms go almost straight before the next rep, without locking your elbows.'],
  ['SHALLOW_SQUAT', 'Not squatting deep enough', 'Sit down until your thighs are about level with the floor. Use less weight if you cannot.'],
  ['SHORT_PULL', 'Not pulling far enough', 'Finish every pull. Use less weight if you cannot.'],
  ['LEGS_NOT_STRAIGHT', 'Legs not straight enough', 'Let your legs go almost straight on every rep, without locking your knees.'],
  ['SHALLOW_LEG_PRESS', 'Not lowering far enough', 'Lower the plate until your knees are at about 90 degrees, with your hips on the pad.'],
  ['SHORT_LEG_CURL', 'Not curling far enough', 'Bring the pad close to your glutes on every rep. Use less weight if you cannot.'],
  ['WRONG_BENCH_ANGLE', 'Wrong bench angle', 'Incline press works best at about 30 degrees.'],
];

export function loadKnowledgeBase(): KnowledgeBase {
  const url = new URL('./seed/knowledge_base.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as KnowledgeBase;
}

/** The knowledge base always follows this code and knowledge_base.json, so changes also reach a database already in use. */
async function saveKnowledgeBase(db: Pick<Db, 'query'>, kb: KnowledgeBase): Promise<void> {
  for (const [code, label, tip] of MISTAKE_TYPES) {
    await db.query(
      `INSERT INTO mistake_types (mistake_code, label, tip) VALUES ($1, $2, $3)
       ON CONFLICT (mistake_code) DO UPDATE SET label = excluded.label, tip = excluded.tip`,
      [code, label, tip],
    );
  }
  for (const e of kb.exercises) {
    await db.query(
      `INSERT INTO exercises (exercise_id, name, split_day, muscles, bench_angle_min, bench_angle_max, live_coach, phone_placement)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (exercise_id) DO UPDATE SET name = excluded.name, split_day = excluded.split_day, muscles = excluded.muscles,
         bench_angle_min = excluded.bench_angle_min, bench_angle_max = excluded.bench_angle_max, live_coach = excluded.live_coach,
         phone_placement = excluded.phone_placement`,
      [e.exerciseId, e.name, e.splitDay, e.muscles, e.benchAngleMin ?? null, e.benchAngleMax ?? null, e.liveCoach, e.phonePlacement ?? null],
    );
    await db.query('DELETE FROM exercise_steps WHERE exercise_id = $1', [e.exerciseId]);
    for (const [i, step] of (e.steps ?? []).entries()) {
      await db.query('INSERT INTO exercise_steps (exercise_id, step_no, instruction) VALUES ($1, $2, $3)', [e.exerciseId, i + 1, step]);
    }
    await db.query('DELETE FROM exercise_common_mistakes WHERE exercise_id = $1', [e.exerciseId]);
    for (const [i, m] of (e.commonMistakes ?? []).entries()) {
      await db.query('INSERT INTO exercise_common_mistakes (exercise_id, position, description) VALUES ($1, $2, $3)', [e.exerciseId, i + 1, m]);
    }
  }
  // The two placeholders from the first version. Kept if someone has a set saved with one.
  await db.query(
    `DELETE FROM exercises e WHERE exercise_id IN ('db_row', 'goblet_squat')
       AND NOT EXISTS (SELECT 1 FROM set_records s WHERE s.exercise_id = e.exercise_id)`,
  );
  for (const r of kb.rules) {
    await db.query(
      `INSERT INTO exercise_rules (rule_id, exercise_id, camera_position, mistake_code, metric, operator, threshold,
                                   beginner_tolerance, priority, message, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (rule_id) DO UPDATE SET camera_position = excluded.camera_position, operator = excluded.operator,
         threshold = excluded.threshold, beginner_tolerance = excluded.beginner_tolerance, priority = excluded.priority,
         message = excluded.message, source = excluded.source`,
      [r.ruleId, r.exerciseId, r.cameraPosition, r.mistakeCode, r.metric, r.operator, r.threshold, r.beginnerTolerance, r.priority, r.message, r.source],
    );
  }
}

/** Creates the tables and brings the knowledge base up to date. The weekly schedule is only written the first time. */
export async function migrateAndSeed(db: Db): Promise<void> {
  await db.exec(SCHEMA_SQL);
  const kb = loadKnowledgeBase();
  await db.tx(async (q) => {
    await saveKnowledgeBase(q, kb);
    for (const s of kb.schedule) {
      await q.query('INSERT INTO schedule_days (day_of_week, split_day) VALUES ($1, $2) ON CONFLICT (day_of_week) DO NOTHING', [s.dayOfWeek, s.splitDay]);
    }
  });
}
