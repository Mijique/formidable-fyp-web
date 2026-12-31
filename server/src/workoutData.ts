import type { Queryable } from './db/client.js';

export interface SetRow {
  day: string; // YYYY-MM-DD where the user is
  exerciseId: string;
  name: string;
  weight: number;
  reps: number;
  score: number | null;
  mistakes: string[]; // one label per rep that had it
}
export interface Chart {
  kind: 'line' | 'bar';
  title: string;
  unit: string;
  points: { label: string; value: number }[];
}

/** The user's own sets, oldest first. */
export async function loadSets(db: Queryable, userId: string, timeZone: string): Promise<SetRow[]> {
  const rows = await db.query<Omit<SetRow, 'day'> & { at: string | Date }>(
    `SELECT * FROM (
       SELECT st.set_id, st.created_at AS "at", st.exercise_id AS "exerciseId", e.name,
              round(st.weight::numeric, 1)::float8 AS "weight", st.reps_count AS "reps", st.set_score::float8 AS "score",
              ARRAY(SELECT t.label FROM rep_records r JOIN mistake_events m ON m.rep_id = r.rep_id
                    JOIN mistake_types t ON t.mistake_code = m.mistake_code WHERE r.set_id = st.set_id) AS "mistakes"
       FROM set_records st
       JOIN workout_sessions s ON s.session_id = st.session_id
       JOIN exercises e ON e.exercise_id = st.exercise_id
       WHERE s.user_id = $1 ORDER BY st.created_at DESC LIMIT 1000) x
     ORDER BY "at", set_id`, [userId]);
  return rows.map(({ at, exerciseId, name, weight, reps, score, mistakes }) => ({ day: dayIn(timeZone, new Date(at)), exerciseId, name, weight, reps, score, mistakes }));
}

export const dayIn = (timeZone: string, date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
export const mondayOf = (day: string) => addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
const shortDay = (day: string) => new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const round = (n: number) => Math.round(n * 10) / 10;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const average = (sets: SetRow[]) => {
  const scores = sets.flatMap((s) => (s.score == null ? [] : [s.score]));
  return scores.length ? Math.round(sum(scores) / scores.length) : null;
};
function groupBy<T>(list: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of list) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return [...groups];
}
const countMistakes = (sets: SetRow[]) =>
  groupBy(sets.flatMap((s) => s.mistakes), (m) => m).map(([mistake, list]) => ({ mistake, reps: list.length })).sort((a, b) => b.reps - a.reps);

/** Totals are worked out here, because a language model is not reliable at adding up. */
export function progressOf(sets: SetRow[], today: string, unit: string) {
  const totals = (list: SetRow[]) => ({
    sets: list.length,
    reps: sum(list.map((s) => s.reps)),
    weightLifted: round(sum(list.map((s) => s.reps * s.weight))),
    averageFormScore: average(list),
  });
  const monday = mondayOf(today);
  const lastMonday = addDays(monday, -7);
  return {
    unit,
    thisWeek: totals(sets.filter((s) => s.day >= monday)),
    lastWeek: totals(sets.filter((s) => s.day >= lastMonday && s.day < monday)),
    allTime: { ...totals(sets), trainingDays: new Set(sets.map((s) => s.day)).size },
    mostCommonMistakes: countMistakes(sets).slice(0, 5),
    exercises: groupBy(sets, (s) => s.exerciseId).map(([exerciseId, list]) => ({
      exerciseId,
      name: list[0].name,
      sets: list.length,
      firstWeight: list[0].weight,
      lastWeight: list.at(-1)!.weight,
      heaviestWeight: Math.max(...list.map((s) => s.weight)),
      averageFormScore: average(list),
      bestFormScore: list.some((s) => s.score != null) ? Math.round(Math.max(...list.map((s) => s.score ?? 0))) : null,
      lastTrained: list.at(-1)!.day,
      mostCommonMistakes: countMistakes(list).slice(0, 3),
    })),
  };
}

export const METRICS = ['form_score', 'weight', 'reps', 'sets', 'weight_lifted', 'mistakes'] as const;
type Metric = (typeof METRICS)[number];
const TITLE: Record<Metric, string> = {
  form_score: 'Form score', weight: 'Heaviest weight', reps: 'Reps', sets: 'Sets', weight_lifted: 'Weight lifted', mistakes: 'Reps with each mistake',
};

/** Builds a chart from saved sets, so every number in it is real. Returns a reason when it cannot. */
export function chartOf(sets: SetRow[], today: string, unit: string, ask: { metric: Metric; exerciseId?: string; days?: number; kind?: 'line' | 'bar' }): Chart | { error: string } {
  const { metric, exerciseId, days = 90 } = ask;
  if (metric === 'weight' && !exerciseId) return { error: 'Choose one exerciseId for a weight chart. Different exercises cannot share one line.' };
  const used = sets.filter((s) => s.day > addDays(today, -days) && (!exerciseId || s.exerciseId === exerciseId));
  if (used.length === 0) return { error: 'No saved sets match this chart.' };
  const title = exerciseId ? `${TITLE[metric]}, ${used[0].name}` : TITLE[metric];

  if (metric === 'mistakes') {
    const points = countMistakes(used).slice(0, 6).map((m) => ({ label: m.mistake, value: m.reps }));
    return points.length ? { kind: 'bar', title, unit: '', points } : { error: 'No mistakes were found in these sets.' };
  }
  const value = (list: SetRow[]): number | null => {
    if (metric === 'form_score') return average(list);
    if (metric === 'weight') return Math.max(...list.map((s) => s.weight));
    if (metric === 'sets') return list.length;
    return round(sum(list.map((s) => (metric === 'reps' ? s.reps : s.reps * s.weight))));
  };
  const points = groupBy(used, (s) => s.day).flatMap(([day, list]) => {
    const v = value(list);
    return v == null ? [] : [{ label: shortDay(day), value: v }];
  }).slice(-12);
  if (points.length === 0) return { error: 'These sets have no form score.' };
  const line = points.length > 1 && (ask.kind ?? (metric === 'form_score' || metric === 'weight' ? 'line' : 'bar')) === 'line';
  return { kind: line ? 'line' : 'bar', title, unit: metric.startsWith('weight') ? unit : '', points };
}
