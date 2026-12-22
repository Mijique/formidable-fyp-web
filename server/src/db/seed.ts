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
  ['SHALLOW_DEPTH', 'Not lowering deep enough', 'Lower the dumbbells until they reach the sides of your chest.'],
  ['NO_LOCKOUT', 'Not extending fully at the top', 'Finish every rep with your arms straight above your chest.'],
  ['FAST_ECCENTRIC', 'Lowering too fast', 'Take about 2 seconds to lower the dumbbells. Control builds strength.'],
  ['ELBOW_FLARE', 'Elbows flaring out', 'Keep your elbows about 45-60 degrees from your body, like an arrow, not a T.'],
  ['WRONG_BENCH_ANGLE', 'Wrong bench angle', 'Incline press works best at about 30 degrees.'],
];

export function loadKnowledgeBase(): KnowledgeBase {
  const url = new URL('./seed/knowledge_base.json', import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as KnowledgeBase;
}

/** Rules always follow knowledge_base.json, so a recalibrated limit also reaches a database that is already in use. */
async function saveRules(db: Pick<Db, 'query'>, rules: KnowledgeBase['rules']): Promise<void> {
  for (const r of rules) {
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

/** Creates the tables, loads the knowledge base the first time, and keeps the rules up to date after that. */
export async function migrateAndSeed(db: Db): Promise<void> {
  await db.exec(SCHEMA_SQL);
  const [{ n }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM exercises');
  const kb = loadKnowledgeBase();
  if (n > 0) {
    await db.tx((q) => saveRules(q, kb.rules));
    return;
  }

  await db.tx(async (q) => {
    for (const [code, label, tip] of MISTAKE_TYPES) {
      await q.query('INSERT INTO mistake_types (mistake_code, label, tip) VALUES ($1, $2, $3)', [code, label, tip]);
    }
    for (const e of kb.exercises) {
      await q.query(
        `INSERT INTO exercises (exercise_id, name, split_day, muscles, bench_angle_min, bench_angle_max, live_coach, phone_placement)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [e.exerciseId, e.name, e.splitDay, e.muscles, e.benchAngleMin ?? null, e.benchAngleMax ?? null, e.liveCoach, e.phonePlacement ?? null],
      );
      for (const [i, step] of (e.steps ?? []).entries()) {
        await q.query('INSERT INTO exercise_steps (exercise_id, step_no, instruction) VALUES ($1, $2, $3)', [e.exerciseId, i + 1, step]);
      }
      for (const [i, m] of (e.commonMistakes ?? []).entries()) {
        await q.query('INSERT INTO exercise_common_mistakes (exercise_id, position, description) VALUES ($1, $2, $3)', [e.exerciseId, i + 1, m]);
      }
    }
    await saveRules(q, kb.rules);
    for (const s of kb.schedule) {
      await q.query('INSERT INTO schedule_days (day_of_week, split_day) VALUES ($1, $2)', [s.dayOfWeek, s.splitDay]);
    }
  });
}
