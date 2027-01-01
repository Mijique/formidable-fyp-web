import type { Queryable } from './db/client.js';
import { HttpError } from './errors.js';

/** The flame starts after this many days in a row. */
const LIVE_AFTER = 3;
/** Missed days that can be filled in for one streak. */
const CHANCES = 2;

type Mark = { day: string; kind: 'PUNCH' | 'RESTORE' };

const before = (day: string) => new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10);
/** YYYY-MM-DD in the time zone of the user. */
const localDay = (date: Date, timeZone: string) => new Intl.DateTimeFormat('sv-SE', { timeZone }).format(date);

/** Days in a row up to [today]. Today may still be open. A streak that ran and has just been broken is in `ended`. */
export function streakOf(active: Set<string>, restored: Set<string>, today: string) {
  // A restored day keeps the row together, but was not trained, so it is not counted.
  const run = (day: string) => {
    let days = 0;
    let used = 0;
    for (; active.has(day) || restored.has(day); day = before(day)) active.has(day) ? days++ : used++;
    return { days, used };
  };
  const { days } = run(active.has(today) ? today : before(today));

  const missed: string[] = [];
  let last = before(today);
  const first = [...active].sort()[0];
  while (first && last > first && !active.has(last) && !restored.has(last)) {
    missed.push(last);
    last = before(last);
  }
  const old = run(last);
  const chancesLeft = CHANCES - old.used;
  const ended = missed.length > 0 && old.days >= LIVE_AFTER
    ? { days: old.days, lastDay: last, missed, chancesLeft, canRestore: missed.length <= chancesLeft }
    : null;
  return { days, live: days >= LIVE_AFTER, ended };
}

/** On a workout day a saved set counts. On a rest day punching in counts too. */
export async function getStreak(q: Queryable, userId: string, timeZone: string, now = new Date()) {
  const today = localDay(now, timeZone);
  const workouts = await q.query<{ at: string }>(
    `SELECT started_at AS at FROM workout_sessions s
     WHERE user_id = $1 AND EXISTS (SELECT 1 FROM set_records r WHERE r.session_id = s.session_id)`, [userId]);
  const marks = await q.query<Mark>(`SELECT to_char(day, 'YYYY-MM-DD') AS day, kind FROM streak_days WHERE user_id = $1 ORDER BY day`, [userId]);
  const days = (kind: Mark['kind']) => marks.filter((m) => m.kind === kind).map((m) => m.day);
  const active = new Set([...workouts.map((w) => localDay(new Date(w.at), timeZone)), ...days('PUNCH')]);
  return { today, activeToday: active.has(today), marks, ...streakOf(active, new Set(days('RESTORE')), today) };
}

const mark = (q: Queryable, userId: string, day: string, kind: Mark['kind']) =>
  q.query('INSERT INTO streak_days (user_id, day, kind) VALUES ($1, $2, $3) ON CONFLICT (user_id, day) DO NOTHING', [userId, day, kind]);

/** The week of the user, Monday first. Without an own plan it is the standard one. $1 is the user. */
export const WEEK_PLAN = 'COALESCE((SELECT week_plan FROM users WHERE user_id = $1), ARRAY(SELECT split_day FROM schedule_days ORDER BY day_of_week))';

export async function weekPlan(q: Queryable, userId: string) {
  const [{ plan }] = await q.query<{ plan: string[] }>(`SELECT ${WEEK_PLAN} AS plan`, [userId]);
  return plan;
}

export async function punchIn(q: Queryable, userId: string, timeZone: string) {
  const { today } = await getStreak(q, userId, timeZone);
  const plan = await weekPlan(q, userId);
  if (plan[(new Date(today).getUTCDay() + 6) % 7] !== 'REST') throw new HttpError(400, 'Today is a workout day. Save a set to keep your streak.');
  await mark(q, userId, today, 'PUNCH');
  return getStreak(q, userId, timeZone);
}

export async function restoreStreak(q: Queryable, userId: string, timeZone: string) {
  const { ended } = await getStreak(q, userId, timeZone);
  if (ended && !ended.canRestore) throw new HttpError(400, 'This streak cannot be restored.');
  for (const day of ended?.missed ?? []) await mark(q, userId, day, 'RESTORE');
  return getStreak(q, userId, timeZone);
}
