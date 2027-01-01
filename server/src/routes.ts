import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import type { Db } from './db/client.js';
import { askDobby, loadMemories } from './dobby.js';
import { HttpError } from './errors.js';
import type { Model } from './gemini.js';
import { getStreak, punchIn, restoreStreak, WEEK_PLAN } from './streak.js';

/** Wraps async handlers so errors reach the error middleware (and validation errors become 400). */
const h = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch(next);

const LB_PER_KG = 2.20462262;

const uid = (req: Request) => req.user!.uid;

const RepInput = z.object({
  repNo: z.number().int().min(1),
  score: z.number().min(0).max(100),
  minElbowAngle: z.number().min(0).max(180),
  maxElbowAngle: z.number().min(0).max(180),
  eccentricSec: z.number().min(0).max(60),
  maxFlareAngle: z.number().min(0).max(180).nullable(),
  mistakes: z.array(z.string().max(40)).max(10),
});

const SetInput = z.object({
  sessionId: z.number().int().positive().optional(),
  source: z.enum(['LIVE', 'VIDEO']),
  exerciseId: z.string().min(1).max(60),
  camera: z.enum(['A_SIDE', 'B_FOOT_END']),
  weight: z.number().min(0).max(1200), // in the user's unit, so high enough for lb
  setScore: z.number().min(0).max(100).nullable(),
  reps: z.array(RepInput).min(1).max(100),
});

const ProfileInput = z
  .object({
    displayName: z.string().trim().min(1).max(60),
    // A small JPEG made by the app. Empty means removed, so the sign-in photo does not come back.
    photoUrl: z.string().max(190_000).regex(/^(data:image\/jpeg;base64,[A-Za-z0-9+/]+=*)?$/),
    level: z.enum(['BEGINNER', 'INTERMEDIATE']),
    unit: z.enum(['KG', 'LB']),
    voiceOn: z.boolean(),
    restSec: z.number().int().min(30).max(300),
    heightCm: z.number().min(50).max(260).nullable(),
    weightKg: z.number().min(20).max(400).nullable(),
    age: z.number().int().min(13).max(100).nullable(),
    gender: z.enum(['MALE', 'FEMALE']).nullable(),
    // A week of only rest days would keep a streak without any training.
    weekPlan: z.array(z.enum(['PUSH', 'PULL', 'LEG', 'UPPER', 'LOWER', 'TORSO', 'LIMBS', 'FULL', 'REST'])).length(7)
      .refine((week) => week.some((d) => d !== 'REST'), 'Needs at least one workout day'),
  })
  .partial();

const TimeZone = z.string().max(60).refine((timeZone) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone }));
  } catch {
    return false;
  }
}, 'Unknown time zone');

const ChatInput = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(2000) })).min(1).max(20)
    .refine((m) => m.at(-1)!.role === 'user', 'The last message must be from the user'),
  timeZone: TimeZone,
});

/** One person cannot use up the free AI limit for everybody. */
const CHAT_PER_MINUTE = 4;
const CHAT_PER_DAY = 40;

const PROFILE_COLUMNS: Record<keyof z.infer<typeof ProfileInput>, string> = {
  displayName: 'display_name',
  photoUrl: 'photo_url',
  level: 'level',
  unit: 'unit',
  voiceOn: 'voice_on',
  restSec: 'rest_sec',
  heightCm: 'height_cm',
  weightKg: 'weight_kg',
  age: 'age',
  gender: 'gender',
  weekPlan: 'week_plan',
};

const PROFILE_SELECT = `SELECT user_id AS "userId", display_name AS "displayName", photo_url AS "photoUrl", level, unit,
  voice_on AS "voiceOn", rest_sec AS "restSec", height_cm AS "heightCm", weight_kg AS "weightKg", age, gender, ${WEEK_PLAN} AS "weekPlan"
  FROM users WHERE user_id = $1`;

export function apiRoutes(db: Db, model: Model | null): Router {
  const r = Router();
  // shortcut: kept in memory, so it starts again with the server. Move to the database if there is more than one server.
  const asked = new Map<string, number[]>();

  // ---------- Knowledge base (read) ----------
  r.get('/catalog', h(async (_req, res) => {
    const [exercises, steps, mistakes, rules, schedule, mistakeTypes] = await Promise.all([
      db.query(`SELECT exercise_id AS "exerciseId", name, split_day AS "splitDay", muscles,
                  bench_angle_min AS "benchAngleMin", bench_angle_max AS "benchAngleMax",
                  live_coach AS "liveCoach", phone_placement AS "phonePlacement"
                FROM exercises ORDER BY split_day, name`),
      db.query<{ exerciseId: string; instruction: string }>(
        `SELECT exercise_id AS "exerciseId", instruction FROM exercise_steps ORDER BY exercise_id, step_no`),
      db.query<{ exerciseId: string; description: string }>(
        `SELECT exercise_id AS "exerciseId", description FROM exercise_common_mistakes ORDER BY exercise_id, position`),
      db.query<{ exerciseId: string }>(
        `SELECT rule_id AS "ruleId", exercise_id AS "exerciseId", camera_position AS "cameraPosition",
                mistake_code AS "mistakeCode", metric, operator, threshold, beginner_tolerance AS "beginnerTolerance",
                priority, message, source
         FROM exercise_rules ORDER BY exercise_id, priority`),
      db.query(`SELECT day_of_week AS "dayOfWeek", split_day AS "splitDay" FROM schedule_days ORDER BY day_of_week`),
      db.query(`SELECT mistake_code AS "code", label, tip FROM mistake_types ORDER BY mistake_code`),
    ]);
    res.json({
      exercises: exercises.map((e) => {
        const id = (e as { exerciseId: string }).exerciseId;
        return {
          ...e,
          steps: steps.filter((s) => s.exerciseId === id).map((s) => s.instruction),
          commonMistakes: mistakes.filter((m) => m.exerciseId === id).map((m) => m.description),
          rules: rules.filter((x) => x.exerciseId === id),
        };
      }),
      schedule,
      mistakeTypes,
    });
  }));

  // ---------- Profile (read, update) ----------
  r.get('/me', h(async (req, res) => {
    const [me] = await db.query(PROFILE_SELECT, [uid(req)]);
    res.json(me);
  }));

  r.patch('/me', h(async (req, res) => {
    const input = ProfileInput.parse(req.body);
    const entries = Object.entries(input) as [keyof typeof PROFILE_COLUMNS, unknown][];
    if (entries.length > 0) {
      const sets = entries.map(([k], i) => `${PROFILE_COLUMNS[k]} = $${i + 2}`).join(', ');
      await db.tx(async (q) => {
        // Locked, so two quick saves cannot convert the same weights twice.
        const [old] = await q.query<{ unit: string }>('SELECT unit FROM users WHERE user_id = $1 FOR UPDATE', [uid(req)]);
        if (input.unit && input.unit !== old.unit) {
          await q.query(
            `UPDATE set_records SET weight = weight * $2::float8
             WHERE session_id IN (SELECT session_id FROM workout_sessions WHERE user_id = $1)`,
            [uid(req), input.unit === 'LB' ? LB_PER_KG : 1 / LB_PER_KG]);
        }
        await q.query(`UPDATE users SET ${sets} WHERE user_id = $1`, [uid(req), ...entries.map(([, v]) => v)]);
      });
    }
    const [me] = await db.query(PROFILE_SELECT, [uid(req)]);
    res.json(me);
  }));

  // ---------- Sets (create, correct the weight) ----------
  r.post('/sets', h(async (req, res) => {
    const input = SetInput.parse(req.body);
    const result = await db.tx(async (q) => {
      const [exercise] = await q.query<{ splitDay: string }>(
        'SELECT split_day AS "splitDay" FROM exercises WHERE exercise_id = $1', [input.exerciseId]);
      if (!exercise) throw new HttpError(400, 'Unknown exercise');

      let sessionId = input.sessionId;
      if (sessionId) {
        const [own] = await q.query('SELECT 1 FROM workout_sessions WHERE session_id = $1 AND user_id = $2', [sessionId, uid(req)]);
        if (!own) throw new HttpError(404, 'Session not found');
      } else {
        const [created] = await q.query<{ id: number }>(
          'INSERT INTO workout_sessions (user_id, split_day, source) VALUES ($1, $2, $3) RETURNING session_id AS id',
          [uid(req), exercise.splitDay, input.source]);
        sessionId = created.id;
      }
      const [{ n }] = await q.query<{ n: number }>('SELECT count(*)::int AS n FROM set_records WHERE session_id = $1', [sessionId]);
      const [set] = await q.query<{ id: number }>(
        `INSERT INTO set_records (session_id, exercise_id, set_no, camera_position, weight, reps_count, set_score)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING set_id AS id`,
        [sessionId, input.exerciseId, n + 1, input.camera, input.weight, input.reps.length, input.setScore]);
      for (const rep of input.reps) {
        const [row] = await q.query<{ id: number }>(
          `INSERT INTO rep_records (set_id, rep_no, score, min_elbow_angle, max_elbow_angle, eccentric_sec, max_flare_angle)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING rep_id AS id`,
          [set.id, rep.repNo, rep.score, rep.minElbowAngle, rep.maxElbowAngle, rep.eccentricSec, rep.maxFlareAngle]);
        for (const code of rep.mistakes) {
          await q.query('INSERT INTO mistake_events (rep_id, mistake_code) VALUES ($1, $2)', [row.id, code]);
        }
      }
      return { sessionId, setId: set.id, setNo: n + 1 };
    });
    res.status(201).json(result);
  }));

  r.patch('/sets/:id', h(async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const { weight } = SetInput.pick({ weight: true }).parse(req.body);
    const updated = await db.query(
      `UPDATE set_records SET weight = $3
       WHERE set_id = $1 AND session_id IN (SELECT session_id FROM workout_sessions WHERE user_id = $2) RETURNING set_id`,
      [id, uid(req), weight]);
    if (updated.length === 0) throw new HttpError(404, 'Set not found');
    res.status(204).end();
  }));

  // ---------- Sessions (read, delete) ----------
  r.get('/sessions', h(async (req, res) => {
    const rows = await db.query(
      `SELECT s.session_id AS "sessionId", s.started_at AS "startedAt", s.source, s.split_day AS "splitDay",
              count(st.set_id)::int AS "sets", COALESCE(sum(st.reps_count), 0)::int AS "reps",
              avg(st.set_score)::float8 AS "avgScore", round(max(st.weight)::numeric, 1)::float8 AS "maxWeight",
              string_agg(DISTINCT e.name, ', ') AS "exercises"
       FROM workout_sessions s
       LEFT JOIN set_records st ON st.session_id = s.session_id
       LEFT JOIN exercises e ON e.exercise_id = st.exercise_id
       WHERE s.user_id = $1
       GROUP BY s.session_id
       ORDER BY s.started_at DESC
       LIMIT 100`, [uid(req)]);
    res.json(rows);
  }));

  r.get('/sessions/:id', h(async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const [session] = await db.query(
      `SELECT session_id AS "sessionId", started_at AS "startedAt", source, split_day AS "splitDay"
       FROM workout_sessions WHERE session_id = $1 AND user_id = $2`, [id, uid(req)]);
    if (!session) throw new HttpError(404, 'Session not found');
    const sets = await db.query<{ setId: number }>(
      `SELECT st.set_id AS "setId", st.set_no AS "setNo", st.exercise_id AS "exerciseId", e.name AS "exerciseName",
              st.camera_position AS "camera", round(st.weight::numeric, 1)::float8 AS "weight", st.reps_count AS "repsCount", st.set_score AS "setScore"
       FROM set_records st JOIN exercises e ON e.exercise_id = st.exercise_id
       WHERE st.session_id = $1 ORDER BY st.set_no`, [id]);
    const reps = await db.query<{ setId: number }>(
      `SELECT r.set_id AS "setId", r.rep_no AS "repNo", r.score, r.min_elbow_angle AS "minElbowAngle",
              r.max_elbow_angle AS "maxElbowAngle", r.eccentric_sec AS "eccentricSec", r.max_flare_angle AS "maxFlareAngle",
              COALESCE(array_agg(m.mistake_code) FILTER (WHERE m.mistake_code IS NOT NULL), '{}') AS "mistakes"
       FROM rep_records r
       JOIN set_records st ON st.set_id = r.set_id
       LEFT JOIN mistake_events m ON m.rep_id = r.rep_id
       WHERE st.session_id = $1
       GROUP BY r.rep_id ORDER BY r.set_id, r.rep_no`, [id]);
    res.json({ ...session, sets: sets.map((s) => ({ ...s, reps: reps.filter((x) => x.setId === s.setId) })) });
  }));

  r.delete('/sessions/:id', h(async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const deleted = await db.query('DELETE FROM workout_sessions WHERE session_id = $1 AND user_id = $2 RETURNING session_id', [id, uid(req)]);
    if (deleted.length === 0) throw new HttpError(404, 'Session not found');
    res.status(204).end();
  }));

  r.delete('/me/data', h(async (req, res) => {
    await db.tx(async (q) => {
      await q.query('DELETE FROM workout_sessions WHERE user_id = $1', [uid(req)]);
      await q.query('DELETE FROM streak_days WHERE user_id = $1', [uid(req)]);
    });
    res.status(204).end();
  }));

  // ---------- Streak (read, punch in, restore) ----------
  r.get('/streak', h(async (req, res) => {
    res.json(await getStreak(db, uid(req), TimeZone.parse(req.query.timeZone)));
  }));
  r.post('/streak/punch', h(async (req, res) => {
    res.json(await punchIn(db, uid(req), TimeZone.parse(req.body?.timeZone)));
  }));
  r.post('/streak/restore', h(async (req, res) => {
    const timeZone = TimeZone.parse(req.body?.timeZone);
    res.json(await db.tx((q) => restoreStreak(q, uid(req), timeZone)));
  }));

  // ---------- Progress summary (read) ----------
  r.get('/stats', h(async (req, res) => {
    const u = uid(req);
    // The app sends its own Monday midnight, because the server does not know the user's time zone.
    const since = z.coerce.date().default(() => new Date(Date.now() - 7 * 86_400_000)).parse(req.query.since);
    const [[avg], activity, records, topMistakes, week, trained] = await Promise.all([
      db.query<{ avgScore7d: number | null }>(
        `SELECT avg(st.set_score)::float8 AS "avgScore7d"
         FROM set_records st JOIN workout_sessions s ON s.session_id = st.session_id
         WHERE s.user_id = $1 AND st.created_at >= $2`, [u, since]),
      db.query<{ startedAt: string }>(
        `SELECT started_at AS "startedAt" FROM workout_sessions
         WHERE user_id = $1 AND started_at > now() - interval '120 days' ORDER BY started_at DESC`, [u]),
      db.query(
        // One row per exercise and workout first. Weights are stored unrounded after a kg/lb switch, so they are rounded here.
        `SELECT e.exercise_id AS "exerciseId", e.name, max(d.best) AS "bestWeight",
                (array_agg(d.last ORDER BY d.at DESC))[1] AS "lastWeight", max(d.score) AS "bestScore",
                json_agg(json_build_object('date', d.at, 'weight', d.best) ORDER BY d.at) AS "history"
         FROM (SELECT st.exercise_id, max(st.created_at) AS at, round(max(st.weight)::numeric, 1)::float8 AS best,
                      round((array_agg(st.weight ORDER BY st.created_at DESC))[1]::numeric, 1)::float8 AS last, max(st.set_score)::float8 AS score
               FROM set_records st JOIN workout_sessions s ON s.session_id = st.session_id
               WHERE s.user_id = $1
               GROUP BY st.exercise_id, st.session_id) d
         JOIN exercises e ON e.exercise_id = d.exercise_id
         GROUP BY e.exercise_id, e.name ORDER BY e.name`, [u]),
      db.query(
        `SELECT m.mistake_code AS "code", t.label, t.tip, count(*)::int AS "count"
         FROM mistake_events m
         JOIN mistake_types t ON t.mistake_code = m.mistake_code
         JOIN rep_records r ON r.rep_id = m.rep_id
         JOIN set_records st ON st.set_id = r.set_id
         JOIN workout_sessions s ON s.session_id = st.session_id
         WHERE s.user_id = $1
         GROUP BY m.mistake_code, t.label, t.tip ORDER BY count(*) DESC LIMIT 3`, [u]),
      db.query(
        `SELECT count(*)::int AS "sets", COALESCE(sum(st.reps_count), 0)::int AS "reps",
                COALESCE(sum(st.reps_count * st.weight), 0)::float8 AS "volume"
         FROM set_records st JOIN workout_sessions s ON s.session_id = st.session_id
         WHERE s.user_id = $1 AND st.created_at >= $2`, [u, since]),
      db.query(
        `SELECT st.exercise_id AS "exerciseId", count(*)::int AS "sets"
         FROM set_records st JOIN workout_sessions s ON s.session_id = st.session_id
         WHERE s.user_id = $1 AND st.created_at >= $2
         GROUP BY st.exercise_id`, [u, since]),
    ]);
    res.json({
      avgScore7d: avg?.avgScore7d ?? null,
      activity: activity.map((a) => a.startedAt),
      records,
      topMistakes,
      week: week[0],
      trained,
    });
  }));

  // ---------- Dobby, the assistant ----------
  r.post('/chat', h(async (req, res) => {
    const input = ChatInput.parse(req.body);
    if (!model) throw new HttpError(501, 'Dobby is not set up on this server yet.');
    const now = Date.now();
    const times = (asked.get(uid(req)) ?? []).filter((t) => t > now - 86_400_000);
    if (times.length >= CHAT_PER_DAY) throw new HttpError(429, 'You have asked Dobby a lot today. Try again tomorrow.');
    if (times.filter((t) => t > now - 60_000).length >= CHAT_PER_MINUTE) throw new HttpError(429, 'Give Dobby a minute to rest, then ask again.');
    asked.set(uid(req), [...times, now]);
    const start = input.messages.findIndex((m) => m.role === 'user'); // a chat with the model must start with the user
    res.json(await askDobby(db, model, uid(req), input.messages.slice(start), input.timeZone));
  }));

  // What Dobby remembers: the user can see it and delete it
  r.get('/memories', h(async (req, res) => {
    res.json(await loadMemories(db, uid(req)));
  }));
  r.delete('/memories/:id', h(async (req, res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    await db.query('DELETE FROM dobby_memories WHERE memory_id = $1 AND user_id = $2', [id, uid(req)]);
    res.status(204).end();
  }));

  return r;
}
