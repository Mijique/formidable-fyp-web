// Asks the real Dobby one question for promptfoo, as a made-up user in a new, empty database.
import { config } from 'dotenv';
import { pgliteDb } from '../src/db/client.js';
import { migrateAndSeed } from '../src/db/seed.js';
import { askDobby, loadMemories } from '../src/dobby.js';
import { geminiModel } from '../src/gemini.js';

config({ path: new URL('../.env', import.meta.url), quiet: true });
const USER = 'made-up-user';
/** The known answers in promptfooconfig.yaml come from these sets: 6 sets, 54 reps, 1,304 kg. */
const SETS = [
  { daysAgo: 9, exercise: 'flat_db_press', weight: 20, reps: 10, score: 70, mistakes: ['SHALLOW_DEPTH', 'SHALLOW_DEPTH'] },
  { daysAgo: 9, exercise: 'flat_db_press', weight: 20, reps: 10, score: 70, mistakes: ['SHALLOW_DEPTH', 'ELBOW_FLARE'] },
  { daysAgo: 9, exercise: 'flat_db_press', weight: 20, reps: 10, score: 76, mistakes: ['SHALLOW_DEPTH'] },
  { daysAgo: 5, exercise: 'back_squat', weight: 40, reps: 8, score: 88, mistakes: [] },
  { daysAgo: 2, exercise: 'flat_db_press', weight: 24, reps: 8, score: 84, mistakes: [] },
  { daysAgo: 2, exercise: 'flat_db_press', weight: 24, reps: 8, score: 90, mistakes: [] },
];
const FACTS = ['Trains at home with dumbbells only', 'Goal is to bench 30 kg by June'];

const db = await pgliteDb();
await migrateAndSeed(db);
await db.query('INSERT INTO users (user_id) VALUES ($1)', [USER]);
for (const fact of FACTS) await db.query('INSERT INTO dobby_memories (user_id, fact) VALUES ($1, $2)', [USER, fact]);
for (const s of SETS) {
  const at = new Date(Date.now() - s.daysAgo * 86_400_000).toISOString();
  const [{ id }] = await db.query<{ id: number }>(
    `WITH w AS (INSERT INTO workout_sessions (user_id, split_day, started_at) VALUES ($1, 'PUSH', $2) RETURNING session_id)
     INSERT INTO set_records (session_id, exercise_id, set_no, camera_position, weight, reps_count, set_score, created_at)
     SELECT session_id, $3, 1, 'A_SIDE', $4, $5, $6, $2 FROM w RETURNING set_id AS id`, [USER, at, s.exercise, s.weight, s.reps, s.score]);
  for (const [i, code] of s.mistakes.entries()) {
    await db.query(
      `WITH r AS (INSERT INTO rep_records (set_id, rep_no, score, min_elbow_angle, max_elbow_angle, eccentric_sec) VALUES ($1, $2, 60, 95, 165, 2) RETURNING rep_id)
       INSERT INTO mistake_events (rep_id, mistake_code) SELECT rep_id, $3 FROM r`, [id, i + 1, code]);
  }
}

const reply = await askDobby(db, geminiModel(process.env.GEMINI_API_KEY!, process.env.GEMINI_MODEL || undefined), USER, [{ role: 'user', text: process.argv[2] }], 'Asia/Kuala_Lumpur');
const memory = (await loadMemories(db, USER)).map((m) => m.fact);
// Separate lines, so that a check can look at the answer or at what Dobby did.
console.log([
  `ANSWER: ${reply.text}`,
  `AGENTS: ${reply.agents.join(', ')}`,
  `SCREEN: ${reply.screen}`,
  `CHARTS: ${reply.charts.map((c) => `${c.title} [${c.points.map((p) => p.value).join(', ')}]`).join('; ') || 'none'}`,
  `MEMORY: ${memory.join('; ')}`,
].join('\n'));
await db.close();
process.exit(0);
