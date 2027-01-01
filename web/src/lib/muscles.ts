import type { Catalog, Exercise, SessionSummary } from './api';
import { todayDayOfWeek, weekDate } from './dates';
import { trainsOn } from './split';

const GROUPS: [name: string, words: RegExp][] = [
  ['Chest', /chest/i],
  ['Back', /back|lats/i],
  ['Shoulders', /shoulder/i],
  ['Arms', /biceps|triceps|forearm/i],
  ['Abs', /\babs\b/i],
  ['Legs', /quadriceps|glutes|hamstrings/i],
];

/** For each muscle group this week: its sets, the days it was trained, and the days the weekly plan has for it. */
export function muscleWeek(
  exercises: Pick<Exercise, 'exerciseId' | 'name' | 'splitDay' | 'muscles'>[],
  schedule: Catalog['schedule'],
  sessions: Pick<SessionSummary, 'startedAt' | 'exercises'>[],
  sets: { exerciseId: string; sets: number }[],
  now = new Date(),
) {
  const week = sessions.filter((s) => new Date(s.startedAt) >= weekDate(1, now));
  return GROUPS.map(([name, words]) => {
    const works = exercises.filter((e) => words.test(e.muscles));
    const trained = week.filter((s) => s.exercises?.split(', ').some((done) => works.some((e) => e.name === done)));
    return {
      name,
      sets: sets.reduce((sum, t) => sum + (works.some((e) => e.exerciseId === t.exerciseId) ? t.sets : 0), 0),
      done: new Set(trained.map((s) => todayDayOfWeek(new Date(s.startedAt)))).size,
      planned: schedule.filter((d) => works.some((e) => trainsOn(d.splitDay, e))).length,
    };
  });
}

/** Pictures in assets/muscles for each muscle name in the exercise data. */
const LAYERS: [words: RegExp, files: string[]][] = [
  [/chest \(mid\)/i, ['front-chest']],
  [/upper chest/i, ['front-upper-chest']],
  [/lower chest/i, ['front-lower-chest']],
  [/front.*shoulders/i, ['front-front-shoulders']],
  [/side shoulders/i, ['front-side-shoulders', 'back-side-shoulders']],
  [/rear shoulders/i, ['back-rear-shoulders']],
  [/biceps/i, ['front-biceps']],
  [/forearms/i, ['front-forearms']],
  [/triceps/i, ['back-triceps']],
  [/upper back/i, ['back-upper-back']],
  [/lats/i, ['back-lats']],
  [/quadriceps/i, ['front-quadriceps']],
  [/glutes/i, ['back-glutes']],
  [/hamstrings/i, ['back-hamstrings']],
];

/** The muscles of one exercise with their pictures. The first muscle does most of the work. */
export const musclesWorked = (muscles: string) =>
  muscles.split(', ').map((name) => ({
    name: name[0].toUpperCase() + name.slice(1),
    layers: LAYERS.flatMap(([words, files]) => (words.test(name) ? files : [])),
  }));
