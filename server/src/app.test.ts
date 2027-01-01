import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { pgliteDb, type Db } from './db/client.js';
import { migrateAndSeed } from './db/seed.js';
import type { Authenticator } from './auth.js';

let db: Db;
let app: ReturnType<typeof createApp>;
// Test authenticator: the header names the user, missing header = signed out.
const testAuth: Authenticator = async (req) => {
  const u = req.header('x-test-user');
  return u ? { uid: u, name: u, picture: 'https://example.com/sign-in.jpg' } : null;
};

const rep = (repNo: number, score: number, mistakes: string[] = []) => ({
  repNo, score, minElbowAngle: 85, maxElbowAngle: 168, eccentricSec: 2.1, maxFlareAngle: null, mistakes,
});

beforeAll(async () => {
  db = await pgliteDb();
  await migrateAndSeed(db);
  await migrateAndSeed(db); // second run must not duplicate the seed
  app = createApp(db, testAuth, []);
});
afterAll(() => db.close());

describe('Formidable API', () => {
  it('rejects requests without sign-in', async () => {
    await request(app).get('/api/me').expect(401);
  });

  it('serves the knowledge base from the database', async () => {
    const res = await request(app).get('/api/catalog').set('x-test-user', 'a').expect(200);
    expect(res.body.exercises).toHaveLength(15);
    const flat = res.body.exercises.find((e: { exerciseId: string }) => e.exerciseId === 'flat_db_press');
    expect(flat.rules).toHaveLength(5);
    expect(flat.steps.length).toBeGreaterThan(0);
    expect(res.body.schedule).toHaveLength(7);
    expect(res.body.mistakeTypes).toHaveLength(15);
  });

  it('adds new exercises to a database that is already in use', async () => {
    await db.query("DELETE FROM exercises WHERE exercise_id = 'lean_away_lateral_raise'");
    await db.query("DELETE FROM mistake_types WHERE mistake_code = 'LOW_RAISE'");
    await db.query("UPDATE exercises SET name = 'old name' WHERE exercise_id = 'flat_db_press'");
    await db.query("UPDATE schedule_days SET split_day = 'PUSH' WHERE day_of_week = 4");
    await db.query("INSERT INTO exercises (exercise_id, name, split_day, muscles) VALUES ('goblet_squat', 'placeholder', 'LEG', '')");
    await migrateAndSeed(db);
    const res = await request(app).get('/api/catalog').set('x-test-user', 'a').expect(200);
    const byId = (id: string) => res.body.exercises.find((e: { exerciseId: string }) => e.exerciseId === id);
    expect(byId('lean_away_lateral_raise').rules).toHaveLength(3);
    expect(byId('lean_away_lateral_raise').steps).toHaveLength(4);
    expect(byId('goblet_squat')).toBeUndefined();
    expect(byId('back_squat').rules).toHaveLength(2);
    expect(byId('flat_db_press').name).toBe('Flat Dumbbell Bench Press');
    expect(res.body.schedule.map((d: { splitDay: string }) => d.splitDay)).toEqual(['PUSH', 'PULL', 'LEG', 'REST', 'PUSH', 'PULL', 'LEG']);
  });

  it('updates the profile and validates input', async () => {
    const res = await request(app).patch('/api/me').set('x-test-user', 'a').send({ level: 'BEGINNER', restSec: 120 }).expect(200);
    expect(res.body).toMatchObject({ level: 'BEGINNER', restSec: 120, voiceOn: true });
    await request(app).patch('/api/me').set('x-test-user', 'a').send({ restSec: 5 }).expect(400);
    const about = await request(app).patch('/api/me').set('x-test-user', 'a').send({ age: 16, gender: 'FEMALE' }).expect(200);
    expect(about.body).toMatchObject({ age: 16, gender: 'FEMALE', level: 'BEGINNER' });
    expect((await request(app).patch('/api/me').set('x-test-user', 'a').send({ age: null, gender: null }).expect(200)).body).toMatchObject({ age: null, gender: null });
    const week = ['UPPER', 'LOWER', 'REST', 'TORSO', 'LIMBS', 'FULL', 'REST'];
    const standard = ['PUSH', 'PULL', 'LEG', 'REST', 'PUSH', 'PULL', 'LEG'];
    expect(about.body.weekPlan).toEqual(standard);
    expect((await request(app).patch('/api/me').set('x-test-user', 'a').send({ weekPlan: week }).expect(200)).body.weekPlan).toEqual(week);
    expect((await request(app).get('/api/me').set('x-test-user', 'other-plan').expect(200)).body.weekPlan).toEqual(standard);
    for (const bad of [week.slice(1), Array(7).fill('REST'), week.with(0, 'ARMS')]) await request(app).patch('/api/me').set('x-test-user', 'a').send({ weekPlan: bad }).expect(400);
    for (const bad of [{ age: 12 }, { age: 16.5 }, { gender: 'X' }]) await request(app).patch('/api/me').set('x-test-user', 'a').send(bad).expect(400);
  });

  it('keeps the saved name and photo instead of the sign-in ones', async () => {
    const as = (r: request.Test) => r.set('x-test-user', 'photo');
    const photoUrl = 'data:image/jpeg;base64,/9j/4AAQ';
    expect((await as(request(app).get('/api/me'))).body).toMatchObject({ displayName: 'photo', photoUrl: 'https://example.com/sign-in.jpg' });
    await as(request(app).patch('/api/me')).send({ photoUrl, displayName: 'My name' }).expect(200);
    expect((await as(request(app).get('/api/me'))).body).toMatchObject({ displayName: 'My name', photoUrl });
    await as(request(app).patch('/api/me')).send({ photoUrl: '' }).expect(200);
    expect((await as(request(app).get('/api/me'))).body.photoUrl).toBe('');
    for (const bad of ['https://example.com/x.jpg', 'data:image/svg+xml;base64,AAAA', `data:image/jpeg;base64,${'A'.repeat(190_000)}`]) {
      await as(request(app).patch('/api/me')).send({ photoUrl: bad }).expect(400);
    }
  });

  it('saves sets with reps and mistakes, then reports stats', async () => {
    const first = await request(app).post('/api/sets').set('x-test-user', 'a').send({
      source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight: 12, setScore: 80,
      reps: [rep(1, 90), rep(2, 70, ['SHALLOW_DEPTH', 'FAST_ECCENTRIC'])],
    }).expect(201);
    expect(first.body.setNo).toBe(1);
    const second = await request(app).post('/api/sets').set('x-test-user', 'a').send({
      sessionId: first.body.sessionId, source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight: 14, setScore: 60,
      reps: [rep(1, 60, ['SHALLOW_DEPTH'])],
    }).expect(201);
    expect(second.body.sessionId).toBe(first.body.sessionId);
    expect(second.body.setNo).toBe(2);

    const sessions = await request(app).get('/api/sessions').set('x-test-user', 'a').expect(200);
    expect(sessions.body[0]).toMatchObject({ sets: 2, reps: 3, maxWeight: 14 });
    expect(sessions.body[0].avgScore).toBeCloseTo(70);

    const detail = await request(app).get(`/api/sessions/${first.body.sessionId}`).set('x-test-user', 'a').expect(200);
    expect(detail.body.sets[0].reps[1].mistakes).toEqual(expect.arrayContaining(['SHALLOW_DEPTH', 'FAST_ECCENTRIC']));

    const stats = await request(app).get('/api/stats').set('x-test-user', 'a').expect(200);
    expect(stats.body.topMistakes[0]).toMatchObject({ code: 'SHALLOW_DEPTH', count: 2 });
    expect(stats.body.records[0]).toMatchObject({ exerciseId: 'flat_db_press', bestWeight: 14, lastWeight: 14 });
    expect(stats.body.week).toMatchObject({ sets: 2, reps: 3 });
    expect(stats.body.trained).toEqual([{ exerciseId: 'flat_db_press', sets: 2 }]);
    expect(stats.body.avgScore7d).toBeCloseTo(70);

    const since = (ms: number) => request(app).get('/api/stats').query({ since: new Date(Date.now() + ms).toISOString() }).set('x-test-user', 'a').expect(200);
    expect((await since(-60_000)).body.trained).toEqual([{ exerciseId: 'flat_db_press', sets: 2 }]);
    expect((await since(60_000)).body).toMatchObject({ avgScore7d: null, week: { sets: 0, reps: 0 }, trained: [] });
    await request(app).get('/api/stats?since=monday').set('x-test-user', 'a').expect(400);
  });

  it('rejects empty sets and unknown exercises', async () => {
    await request(app).post('/api/sets').set('x-test-user', 'a')
      .send({ source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight: 10, setScore: null, reps: [] }).expect(400);
    await request(app).post('/api/sets').set('x-test-user', 'a')
      .send({ source: 'LIVE', exerciseId: 'nope', camera: 'A_SIDE', weight: 10, setScore: 50, reps: [rep(1, 50)] }).expect(400);
  });

  it("keeps users' data apart and deletes sessions", async () => {
    const other = await request(app).get('/api/sessions').set('x-test-user', 'b').expect(200);
    expect(other.body).toHaveLength(0);
    const mine = await request(app).get('/api/sessions').set('x-test-user', 'a');
    const id = mine.body[0].sessionId;
    await request(app).delete(`/api/sessions/${id}`).set('x-test-user', 'b').expect(404);
    await request(app).post('/api/sets').set('x-test-user', 'b')
      .send({ sessionId: id, source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight: 1, setScore: 1, reps: [rep(1, 1)] })
      .expect(404);
    await request(app).delete(`/api/sessions/${id}`).set('x-test-user', 'a').expect(204);
    const [{ n }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM rep_records');
    expect(n).toBe(0); // cascade removed the sets, reps and mistakes
  });

  it('keeps the heaviest set of each workout for strength progress, oldest first', async () => {
    const save = (weight: number, sessionId?: number) => request(app).post('/api/sets').set('x-test-user', 'strong').send({
      sessionId, source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight, setScore: 80, reps: [rep(1, 80)],
    }).expect(201);
    await save(14);
    const { body: second } = await save(16.3);
    await save(15, second.sessionId);
    const [record] = (await request(app).get('/api/stats').set('x-test-user', 'strong').expect(200)).body.records;
    expect(record).toMatchObject({ bestWeight: 16.3, lastWeight: 15, history: [{ weight: 14 }, { weight: 16.3 }] });
  });

  it('corrects the weight of a saved set, only for its owner', async () => {
    const { body: set } = await request(app).post('/api/sets').set('x-test-user', 'forgot').send({
      source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight: 10, setScore: 80, reps: [rep(1, 80), rep(2, 80)],
    }).expect(201);
    const edit = (user: string, weight: unknown, id = set.setId) => request(app).patch(`/api/sets/${id}`).set('x-test-user', user).send({ weight });
    await edit('forgot', 17.5).expect(204);
    await edit('thief', 99).expect(404);
    await edit('forgot', 20, 999_999).expect(404);
    for (const bad of [-1, 1201, 'heavy', undefined]) await edit('forgot', bad).expect(400);
    const stats = (await request(app).get('/api/stats').set('x-test-user', 'forgot').expect(200)).body;
    expect(stats.records[0]).toMatchObject({ bestWeight: 17.5, lastWeight: 17.5, history: [{ weight: 17.5 }] });
    expect(stats.week.volume).toBe(35);
  });

  it('converts saved weights when the unit changes, once, only for that user, and back again', async () => {
    const as = (user: string) => ({
      unit: (unit: string) => request(app).patch('/api/me').set('x-test-user', user).send({ unit }).expect(200),
      weights: async () => {
        const [s] = (await request(app).get('/api/sessions').set('x-test-user', user)).body;
        const set = (await request(app).get(`/api/sessions/${s.sessionId}`).set('x-test-user', user)).body.sets[0];
        const [r] = (await request(app).get('/api/stats').set('x-test-user', user)).body.records;
        return [s.maxWeight, set.weight, r.bestWeight, r.lastWeight, r.history[0].weight];
      },
    });
    for (const [user, weight] of [['lifter', 12.3], ['other', 10]] as const) {
      await request(app).post('/api/sets').set('x-test-user', user)
        .send({ source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight, setScore: 80, reps: [rep(1, 80)] }).expect(201);
    }
    await as('lifter').unit('KG'); // already kg, nothing to convert
    expect(await as('lifter').weights()).toEqual(Array(5).fill(12.3));
    await as('lifter').unit('LB');
    await as('lifter').unit('LB');
    expect(await as('lifter').weights()).toEqual(Array(5).fill(27.1));
    expect(await as('other').weights()).toEqual(Array(5).fill(10));
    await as('lifter').unit('KG');
    expect(await as('lifter').weights()).toEqual(Array(5).fill(12.3));
  });

  it('keeps a streak with sets and rest day punches, and restores it twice at most', async () => {
    const timeZone = 'Asia/Kuala_Lumpur';
    const get = async () => (await request(app).get('/api/streak').query({ timeZone }).set('x-test-user', 'streaker').expect(200)).body;
    const post = (action: string, status = 200) => request(app).post(`/api/streak/${action}`).set('x-test-user', 'streaker').send({ timeZone }).expect(status);
    const daysAgo = async (n: number) => {
      const { sessionId } = (await request(app).post('/api/sets').set('x-test-user', 'streaker')
        .send({ source: 'VIDEO', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight: 10, setScore: 80, reps: [rep(1, 80)] }).expect(201)).body;
      await db.query('UPDATE workout_sessions SET started_at = started_at - make_interval(days => $2) WHERE session_id = $1', [sessionId, n]);
    };
    await request(app).get('/api/streak?timeZone=Moon').set('x-test-user', 'streaker').expect(400);
    for (const n of [5, 4, 3]) await daysAgo(n);
    expect((await get()).ended).toMatchObject({ days: 3, chancesLeft: 2, canRestore: true });

    await db.query("UPDATE schedule_days SET split_day = 'PUSH'");
    await post('punch', 400); // only on a rest day
    expect((await post('restore')).body).toMatchObject({ days: 3, live: true, activeToday: false, ended: null });
    expect((await post('restore')).body.marks).toHaveLength(2); // a second tap changes nothing
    // The own plan of the user decides, not the standard week.
    const today = (new Date((await get()).today).getUTCDay() + 6) % 7;
    const plan = (day: string, others: string) => request(app).patch('/api/me').set('x-test-user', 'streaker').send({ weekPlan: Array(7).fill(others).with(today, day) }).expect(200);
    await db.query("UPDATE schedule_days SET split_day = 'REST'");
    await plan('FULL', 'REST');
    await post('punch', 400);
    await db.query("UPDATE schedule_days SET split_day = 'PUSH'");
    await plan('REST', 'FULL');
    await post('punch');
    expect((await post('punch')).body).toMatchObject({ days: 4, live: true, activeToday: true });
    await migrateAndSeed(db);

    await db.query("DELETE FROM streak_days WHERE user_id = 'streaker' AND kind = 'PUNCH'");
    await db.query("UPDATE streak_days SET day = day - 2 WHERE user_id = 'streaker'");
    await db.query("UPDATE workout_sessions SET started_at = started_at - interval '2 days' WHERE user_id = 'streaker'");
    expect((await get()).ended).toMatchObject({ chancesLeft: 0, canRestore: false });
    await post('restore', 400);

    await request(app).delete('/api/me/data').set('x-test-user', 'streaker').expect(204);
    expect(await get()).toMatchObject({ days: 0, marks: [], ended: null });
  });
});
