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
    await db.query("INSERT INTO exercises (exercise_id, name, split_day, muscles) VALUES ('goblet_squat', 'placeholder', 'LEG', '')");
    await migrateAndSeed(db);
    const res = await request(app).get('/api/catalog').set('x-test-user', 'a').expect(200);
    const byId = (id: string) => res.body.exercises.find((e: { exerciseId: string }) => e.exerciseId === id);
    expect(byId('lean_away_lateral_raise').rules).toHaveLength(3);
    expect(byId('lean_away_lateral_raise').steps).toHaveLength(4);
    expect(byId('goblet_squat')).toBeUndefined();
    expect(byId('back_squat').rules).toHaveLength(2);
    expect(byId('flat_db_press').name).toBe('Flat Dumbbell Bench Press');
  });

  it('updates the profile and validates input', async () => {
    const res = await request(app).patch('/api/me').set('x-test-user', 'a').send({ level: 'BEGINNER', restSec: 120 }).expect(200);
    expect(res.body).toMatchObject({ level: 'BEGINNER', restSec: 120, voiceOn: true });
    await request(app).patch('/api/me').set('x-test-user', 'a').send({ restSec: 5 }).expect(400);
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
    expect(stats.body.avgScore7d).toBeCloseTo(70);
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
});
