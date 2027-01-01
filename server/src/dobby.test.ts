import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { pgliteDb, type Db } from './db/client.js';
import { migrateAndSeed } from './db/seed.js';
import { HttpError } from './errors.js';
import type { Content, Model, ModelRequest, Part } from './gemini.js';
import { chartOf, mondayOf, progressOf, type SetRow } from './workoutData.js';

let db: Db;
let app: ReturnType<typeof createApp>;
let seen: ModelRequest[] = [];
/** The scripted model: each agent is recognised by its instructions. */
let script: { coordinator: Part[]; guide?: Part[]; analyst?: Part[][]; reviewer?: string };
const agentOf = (r: ModelRequest) => (r.json ? 'reviewer' : r.system.includes('workout analyst') ? 'analyst' : r.system.includes('You are the guide') ? 'guide' : 'coordinator');
const model = async (r: ModelRequest): Promise<Content> => {
  seen.push(structuredClone(r));
  const agent = agentOf(r);
  const parts = agent === 'reviewer' ? [{ text: script.reviewer }] : agent === 'analyst' ? script.analyst!.shift()! : script[agent]!;
  return { role: 'model', parts };
};
const call = (name: string, args = {}, extra = {}): Part => ({ functionCall: { id: name, name, args }, ...extra });
const ask = (user: string, text = 'Hi', rest = {}) =>
  request(app).post('/api/chat').set('x-test-user', user).send({ messages: [{ role: 'user', text }], timeZone: 'Asia/Kuala_Lumpur', ...rest });

beforeAll(async () => {
  db = await pgliteDb();
  await migrateAndSeed(db);
  app = createApp(db, async (req) => (req.header('x-test-user') ? { uid: req.header('x-test-user')!, name: 'Secret Name', picture: null } : null), [], model);
  for (const [user, weight] of [['ana', 10], ['ana', 12], ['ben', 77]] as const) {
    await request(app).post('/api/sets').set('x-test-user', user).send({
      source: 'LIVE', exerciseId: 'flat_db_press', camera: 'A_SIDE', weight, setScore: 80,
      reps: [1, 2].map((repNo) => ({ repNo, score: 80, minElbowAngle: 85, maxElbowAngle: 168, eccentricSec: 2, maxFlareAngle: null, mistakes: repNo === 1 ? ['SHALLOW_DEPTH'] : [] })),
    }).expect(201);
  }
});
beforeEach(() => void (seen = []));
afterAll(() => db.close());

describe('Dobby', () => {
  it('answers a greeting alone, with one model call', async () => {
    script = { coordinator: [{ text: 'Hello!' }] };
    const res = await ask('greeter').expect(200);
    expect(res.body).toEqual({ text: 'Hello!', charts: [], screen: null, agents: ['Dobby'] });
    expect(seen).toHaveLength(1);
  });

  it('asks both helpers when the coordinator returns nothing, and tells the guide the weekly plan', async () => {
    script = { coordinator: [{ text: '' }], guide: [{ text: 'Rest today.' }], analyst: [[{ text: 'No sets.' }]], reviewer: JSON.stringify({ answer: 'Rest today.', screen: 'today' }) };
    const { body } = await ask('quiet', 'What should I train?').expect(200);
    expect(body).toMatchObject({ text: 'Rest today.', agents: ['Dobby', 'Guide', 'Analyst', 'Reviewer'] });
    const guide = seen.find((r) => agentOf(r) === 'guide')!;
    expect(guide.contents[0].parts[0].text).toBe('What should I train?');
    expect(guide.system).toMatch(/today is \w+day\)\nMonday: PUSH, Tuesday: PULL/);
    expect(guide.system).toContain('Form tips: Tuck your elbows to about 45 degrees');
    expect(guide.system).toMatch(/Mon\w*: PUSH/);
  });

  it('still asks the helpers when the model shortens their names', async () => {
    script = { coordinator: [call('guide', { question: 'How?' }), call('analyst', { question: 'How many?' })], guide: [{ text: 'So.' }], analyst: [[{ text: 'Two.' }]], reviewer: JSON.stringify({ answer: 'Two.', screen: 'none' }) };
    expect((await ask('ana').expect(200)).body.agents).toEqual(['Dobby', 'Guide', 'Analyst', 'Reviewer']);
  });

  it('sends one question to both helpers, then to the reviewer', async () => {
    script = {
      coordinator: [call('ask_guide', { question: 'How do I start?' }), call('ask_analyst', { question: 'Show my bench weight' })],
      guide: [{ text: 'Tap Start coaching.' }],
      analyst: [[call('get_progress', {}, { thoughtSignature: 'keep-me' })], [call('make_chart', { metric: 'weight', exerciseId: 'flat_db_press' })], [{ text: 'Heaviest is 12 kg.' }]],
      reviewer: JSON.stringify({ answer: 'Your heaviest is 12 kg.', steps: ['Tap Start coaching.', 'Tap Start set.'], screen: 'today' }),
    };
    const { body } = await ask('ana', 'How do I start, and show my bench weight').expect(200);
    expect(body).toMatchObject({ text: 'Your heaviest is 12 kg.\n1. Tap Start coaching.\n2. Tap Start set.', screen: 'today', agents: ['Dobby', 'Guide', 'Analyst', 'Reviewer'] });
    expect(body.charts).toMatchObject([{ kind: 'bar', unit: 'kg', title: 'Heaviest weight, Flat Dumbbell Bench Press', points: [{ value: 12 }] }]);
    const second = seen.filter((r) => agentOf(r) === 'analyst')[1].contents;
    expect(second[1].parts[0].thoughtSignature).toBe('keep-me');
    expect(second[2].parts[0].functionResponse).toMatchObject({ id: 'get_progress', response: { allTime: { sets: 2, reps: 4, weightLifted: 44 }, howToFix: { 'Not lowering deep enough': expect.any(String) } } });
    expect(seen.at(-1)!.contents[0].parts[0].text).toContain('Heaviest is 12 kg.');
    // The analyst has to read the sets first, and the reviewer can check the numbers against them.
    expect(seen.filter((r) => agentOf(r) === 'analyst').map((r) => r.mustCall)).toEqual([true, false, false]);
    expect(seen.at(-1)!.contents[0].parts[0].text).toMatch(/SAVED DATA:\n.*"allTime":\{"sets":2,/);
    // Only this user's workouts, and no name, leave the server.
    expect(JSON.stringify(seen)).not.toMatch(/Secret Name|\b77\b/);
  });

  it('still answers when the review is not JSON, and when the analyst never stops', async () => {
    script = { coordinator: [call('ask_analyst')], analyst: Array.from({ length: 9 }, () => [call('make_chart', { metric: 'sets', exerciseId: 'nope' })]), reviewer: 'oops' };
    const { body } = await ask('ana').expect(200);
    expect(body.text).toContain('"sets":2');
    expect(body).toMatchObject({ charts: [], screen: null });
    expect(seen).toHaveLength(6);
  });

  it('remembers facts about one user between chats, and forgets them', async () => {
    const memories = async (user: string) => (await request(app).get('/api/memories').set('x-test-user', user).expect(200)).body;
    script = { coordinator: [call('remember', { facts: ['Trains at home', 'Wants to bench 30 kg', ' '], reply: 'Noted.' })] };
    expect((await ask('mia').expect(200)).body.text).toBe('Noted.');
    await ask('mia').expect(200); // the same facts again are not kept twice
    expect(await memories('mia')).toMatchObject([{ fact: 'Trains at home' }, { fact: 'Wants to bench 30 kg' }]);

    script = { coordinator: [call('remember', { facts: [], replaces: [1, 2] })] }; // nothing new, so nothing is lost
    await ask('mia').expect(200);
    expect(await memories('mia')).toHaveLength(2);

    script = { coordinator: [call('forget', { numbers: [1, 9], reply: 'Gone.' }), call('ask_guide')], guide: [{ text: 'Tap it.' }], reviewer: JSON.stringify({ answer: 'Tap it.', screen: 'none' }) };
    seen = [];
    expect((await ask('mia').expect(200)).body.text).toBe('Tap it.');
    expect(seen[0].system).toContain('1. Trains at home');
    expect(seen.at(-1)!.system).toContain('Wants to bench 30 kg');
    const [left, ...rest] = await memories('mia');
    expect(rest).toEqual([]);
    expect(left.fact).toBe('Wants to bench 30 kg');

    script = { coordinator: [call('remember', { facts: ['Trains at a gym'], replaces: [1] })] };
    await ask('max').expect(200); // number 1 of another user stays
    expect(await memories('mia')).toHaveLength(1);

    // A question can also show something about the user. Both helpers may say the same.
    script = { coordinator: [call('ask_guide', { question: 'How?', learned: 'Wants a better squat' }), call('ask_analyst', { question: 'Mine?', learned: 'Wants a better squat' })], guide: [{ text: 'Sit back.' }], analyst: [[{ text: 'None yet.' }]], reviewer: JSON.stringify({ answer: 'Sit back.', screen: 'none' }) };
    expect((await ask('lee').expect(200)).body.text).toBe('Sit back.');
    expect(await memories('lee')).toMatchObject([{ fact: 'Wants a better squat' }]);

    // Another user cannot see or delete it.
    expect(await memories('zoe')).toEqual([]);
    await request(app).delete(`/api/memories/${left.id}`).set('x-test-user', 'zoe').expect(204);
    expect(await memories('mia')).toHaveLength(1);
    await request(app).delete(`/api/memories/${left.id}`).set('x-test-user', 'mia').expect(204);
    expect(await memories('mia')).toEqual([]);

    script = { coordinator: [call('remember', { facts: Array.from({ length: 32 }, (_, i) => `Fact ${i}`) })] };
    await ask('max').expect(200);
    expect(await memories('max')).toHaveLength(30);
    expect((await memories('max'))[0].fact).toBe('Fact 2');
  });

  it('checks the input, needs a sign-in, and limits one person without blocking others', async () => {
    script = { coordinator: [{ text: 'Hello!' }] };
    await request(app).post('/api/chat').send({}).expect(401);
    await ask('strict', '').expect(400);
    await ask('strict', 'x'.repeat(2001)).expect(400);
    await ask('strict', 'Hi', { timeZone: 'Mars/Base' }).expect(400);
    await ask('strict', 'Hi', { messages: [{ role: 'assistant', text: 'Hi' }] }).expect(400);
    for (let i = 0; i < 4; i++) await ask('strict').expect(200);
    await ask('strict').expect(429);
    await ask('someone-else').expect(200);
  });

  it('says clearly when it is off or over the limit', async () => {
    const auth = async () => ({ uid: 'x', name: null, picture: null });
    const send = (m: Model | null) => request(createApp(db, auth, [], m)).post('/api/chat').send({ messages: [{ role: 'user', text: 'Hi' }], timeZone: 'UTC' });
    expect((await send(null).expect(501)).body.error).toMatch(/not set up/);
    expect((await send(async () => { throw new HttpError(429, 'free limit'); }).expect(429)).body.error).toBe('free limit');
  });
});

describe('workout numbers for Dobby', () => {
  const set = (day: string, weight: number, score: number | null = 80, exerciseId = 'a'): SetRow => ({ day, exerciseId, name: exerciseId, weight, reps: 10, score, mistakes: score === 50 ? ['Too fast', 'Too fast'] : [] });
  const sets = [set('2026-12-21', 10), set('2026-12-27', 12, 50), set('2026-12-28', 14), set('2026-12-28', 16, 90), set('2026-12-30', 5, null, 'b')];

  it('splits weeks on Monday', () => {
    expect(['2026-12-27', '2026-12-28', '2027-01-03'].map(mondayOf)).toEqual(['2026-12-21', '2026-12-28', '2026-12-28']);
    const p = progressOf(sets, '2026-12-30', 'kg');
    expect(p.thisWeek).toEqual({ sets: 3, reps: 30, weightLifted: 350, averageFormScore: 85 });
    expect(p.lastWeek).toMatchObject({ sets: 2, averageFormScore: 65 });
    expect(p.exercises[1].bestFormScore).toBeNull();
  });

  it('draws only real numbers', () => {
    const chart = (ask: Parameters<typeof chartOf>[3]) => chartOf(sets, '2026-12-30', 'kg', ask);
    expect(chart({ metric: 'weight', exerciseId: 'a' })).toEqual({ kind: 'line', title: 'Heaviest weight, a', unit: 'kg', points: [{ label: '21 Dec', value: 10 }, { label: '27 Dec', value: 12 }, { label: '28 Dec', value: 16 }] });
    expect(chart({ metric: 'mistakes' })).toMatchObject({ kind: 'bar', points: [{ label: 'Too fast', value: 2 }] });
    expect(chart({ metric: 'sets', days: 3 })).toMatchObject({ kind: 'bar', points: [{ value: 2 }, { value: 1 }] });
    for (const bad of [{ metric: 'weight' }, { metric: 'form_score', exerciseId: 'b' }, { metric: 'reps', exerciseId: 'c' }] as const) expect(chart(bad)).toHaveProperty('error');
  });
});
