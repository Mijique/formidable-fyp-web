import { weekPlan } from './streak.js';
import type { Db, Queryable } from './db/client.js';
import { callsOf, textOf, type Content, type Model, type Tool } from './gemini.js';
import { MANUAL } from './manual.js';
import { chartOf, dayIn, loadSets, METRICS, progressOf, type Chart } from './workoutData.js';

export const SCREENS = ['today', 'exercises', 'progress', 'coach', 'profile', 'gyms'] as const;
export type Screen = (typeof SCREENS)[number];
export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}
export interface Reply {
  text: string;
  charts: Chart[];
  screen: Screen | null;
  /** The helpers that worked on this answer, in order. */
  agents: string[];
}

const STYLE = 'Use simple, short sentences and plain text without Markdown. Answer in the language of the last question: English for English. Use Bahasa Malaysia, never Indonesian, when it is in Malay.';
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const question = {
  type: 'OBJECT',
  properties: {
    question: { type: 'STRING', description: 'The full question, understandable on its own' },
    learned: {
      type: 'STRING',
      description: 'What this question shows about the user that helps you coach them in later chats, as one short sentence: an exercise they are learning, a skill they want to improve, something they find hard. For example "Wants better form on the lateral raise". Leave it out for questions about buttons and screens, numbers, today or the plan, and when you already remember it.',
    },
  },
  required: ['question'],
};

const HELPERS: Tool[] = [
  { name: 'ask_guide', description: 'Knows how every screen of the app works, how to solve problems with it, the weekly plan and what to train today, and how to do the 15 exercises with good form.', parameters: question },
  { name: 'ask_analyst', description: "Reads the user's own saved workouts: weights, reps, form scores, mistakes and how to fix them, progress. The only one who can draw charts.", parameters: question },
];

const reply = { type: 'STRING', description: 'What to say to the user about it, in their language' };
const MEMORY_TOOLS: Tool[] = [
  {
    name: 'remember', description: 'Keeps new facts about the user for later chats, also in place of old ones that are no longer true.',
    parameters: {
      type: 'OBJECT',
      properties: {
        facts: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Short sentences with one thing each. "I train at home and want to bench 30 kg" is two facts.' },
        replaces: { type: 'ARRAY', items: { type: 'INTEGER' }, description: 'Numbers of the remembered facts that the new ones make untrue' },
        reply,
      },
      required: ['facts', 'reply'],
    },
  },
  {
    name: 'forget', description: 'Removes remembered facts, only when the user asks you to forget them.',
    parameters: { type: 'OBJECT', properties: { numbers: { type: 'ARRAY', items: { type: 'INTEGER' }, description: 'Their numbers in the list of what you remember' }, reply }, required: ['numbers', 'reply'] },
  },
];
/** The oldest facts make room for new ones. */
const MAX_MEMORIES = 30;

export interface Memory {
  id: number;
  fact: string;
}
export const loadMemories = (q: Queryable, userId: string) => q.query<Memory>('SELECT memory_id AS id, fact FROM dobby_memories WHERE user_id = $1 ORDER BY memory_id', [userId]);

const COORDINATOR = `You are Dobby, the friendly helper inside the Formidable app. You lead two helpers and never answer from your own memory.
- Questions about using the app, what to train or how to begin (also finding a gym, which the Explore tab does, and what the coach or camera can and cannot see), a problem with it, or an exercise: call ask_guide.
- Questions about the user's workouts, progress or own mistakes and how to fix them, or a chart: call ask_analyst.
- If a question needs both, call both at the same time. How to get better at an exercise or improve form always needs both: the user's own mistakes and the right technique.
- If the user has pain or an injury: answer yourself. Tell them to stop the exercise and see a doctor or physiotherapist, and give no treatment.
Answer yourself, without a helper, only for greetings, thanks, what you remember about the user, or to say that you can only help with Formidable and training form. Give no answer at all on other topics, also food and losing weight: say kindly that you cannot help with that, and name one thing you can do instead.
You cannot change or delete anything in the app, except what you remember.

MEMORY: chats are not saved, but you can keep facts about the user.
- When the user tells you something lasting that helps you coach them (their goal, when or where they train, equipment, what they like or dislike, what to call them), call remember. If they ask a question too, also call the helper.
- When a question shows what the user is learning, wants to improve or finds hard, put that in learned when you call the helper.
- When the user tells you that a remembered fact has changed, call remember with the new fact and the number of the old one in replaces.
- Never keep health, injuries, pain, religion, contact details, addresses, passwords, facts about other people, or anything you only guess. If the user asks you to, say that you do not keep such details. Do not keep workout numbers: the analyst can read them.
- Use what you remember when it helps. Put what a helper needs to know in its question. ${STYLE}`;

const ANALYST_TOOLS: Tool[] = [
  { name: 'get_progress', description: 'Totals for this week, last week and all time, plus numbers and mistakes for each exercise, and how to fix each mistake.', parameters: { type: 'OBJECT', properties: {} } },
  {
    name: 'get_recent_sets', description: 'The latest saved sets one by one, newest first.',
    parameters: { type: 'OBJECT', properties: { exerciseId: { type: 'STRING' } } },
  },
  {
    name: 'make_chart', description: 'Shows the user a chart made from the saved sets, one point per training day.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metric: { type: 'STRING', enum: [...METRICS] },
        exerciseId: { type: 'STRING', description: 'Only this exercise. Required for the metric weight.' },
        days: { type: 'INTEGER', description: 'How many days back, 1 to 365. Default 90.' },
        kind: { type: 'STRING', enum: ['line', 'bar'] },
      },
      required: ['metric'],
    },
  },
];

const REVIEW_SHAPE = {
  type: 'OBJECT',
  properties: { answer: { type: 'STRING' }, steps: { type: 'ARRAY', items: { type: 'STRING' } }, screen: { type: 'STRING', enum: [...SCREENS, 'none'] } },
  required: ['answer', 'screen'],
};

/** Coordinator → helpers at the same time → reviewer. At most 7 model calls for one question. */
export async function askDobby(db: Db, model: Model, userId: string, messages: ChatMessage[], timeZone: string): Promise<Reply> {
  const agents = ['Dobby'];
  const charts: Chart[] = [];
  const last = messages.at(-1)!.text;
  const memories = await loadMemories(db, userId);
  const known = memories.map((m, i) => `${i + 1}. ${m.fact}`).join('\n') || 'Nothing yet.';
  const plan = await model({
    system: `${COORDINATOR}\n\nWHAT YOU REMEMBER ABOUT THE USER\n${known}`,
    contents: messages.map((m): Content => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
    tools: [...HELPERS, ...MEMORY_TOOLS],
  });
  const said = await keep(db, userId, memories, callsOf(plan));
  // The model often shortens ask_analyst to analyst.
  const ask = (helper: string) => {
    const calls = callsOf(plan).filter((c) => c.name.endsWith(helper));
    return calls.length ? calls.map((c) => String(c.args?.question ?? last)).join('\n') : null;
  };
  let guideQuestion = ask('guide');
  let analystQuestion = ask('analyst');
  const own = textOf(plan) || said;
  if (!guideQuestion && !analystQuestion && (own || callsOf(plan).length)) return { text: own || 'Ask me how to use the app, or about your workouts.', charts, screen: null, agents };

  // The model sometimes returns nothing at all: then both helpers look at the question.
  if (!guideQuestion && !analystQuestion) guideQuestion = analystQuestion = last;

  if (guideQuestion) agents.push('Guide');
  if (analystQuestion) agents.push('Analyst');
  const [guide, analyst] = await Promise.all([
    guideQuestion && runGuide(db, model, userId, guideQuestion, timeZone),
    analystQuestion && runAnalyst(db, model, userId, analystQuestion, timeZone, charts),
  ]);

  agents.push('Reviewer');
  const reports = [guide && `GUIDE REPORT:\n${guide}`, analyst && `ANALYST REPORT:\n${analyst.report}\n\nSAVED DATA:\n${analyst.data}`].filter(Boolean).join('\n\n');
  const review = await model({
    system: `You check the reports of the helpers and write the final answer as Dobby in the Formidable app.
Keep only what answers the question. Use only facts and numbers from the reports. SAVED DATA is always right: if a number in a report is different, use the one in SAVED DATA. If they do not contain the answer, say "I do not know that yet" and name one thing you can help with.
Speak as "I" to the user as "you". Start with the direct answer. Give the tips or facts themselves, never only the screen where they are.
If the user mentions pain or an injury, tell them to stop and see a doctor or physiotherapist, and give no treatment.
Write at most 120 words. Put steps or a list of tips in "steps", without numbers, and only the sentence before them in "answer". When the user asks how to use the app, keep all steps of the report in order. When the user asks how to improve, give at most 5 tips on technique, the user's own mistakes first, and no steps for using the app. If one report does not know something but the other does, use the one that does. Do not mention the helpers or reports.
What Dobby remembers about the user:\n${known}
Mention it only when the question depends on it. It never replaces or adds to the facts in the reports.
Charts are already shown under your answer: ${charts.map((c) => c.title).join('; ') || 'none, so do not claim that there is one'}.
"screen" is the app screen that helps the user do this next, or "none". ${STYLE}`,
    contents: [{ role: 'user', parts: [{ text: `QUESTION:\n${last}\n\n${reports}` }] }],
    json: REVIEW_SHAPE,
  });
  let final: { answer?: unknown; steps?: unknown; screen?: unknown } = {};
  try {
    final = JSON.parse(textOf(review)) ?? {};
  } catch {
    // Not valid JSON: the helpers' own words are still a usable answer.
  }
  const answer = typeof final.answer === 'string' ? final.answer.trim() : '';
  const steps = Array.isArray(final.steps) ? final.steps.map((step, i) => `${i + 1}. ${step}`) : [];
  const text = [answer, ...steps].filter(Boolean).join('\n') || [guide, analyst && analyst.report].filter(Boolean).join('\n\n');
  return { text, charts, screen: SCREENS.find((s) => s === final.screen) ?? null, agents };
}

/** Does what the coordinator asked to remember and forget, and returns what to tell the user about it. */
async function keep(db: Db, userId: string, memories: Memory[], calls: ReturnType<typeof callsOf>) {
  const said: string[] = [];
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  for (const { name, args } of calls) {
    const facts = (name === 'remember' ? list(args?.facts) : typeof args?.learned === 'string' ? [args.learned] : []).map((f) => String(f).trim().slice(0, 200)).filter(Boolean);
    // An old fact only goes when there is a new one, or when the user asked to forget it.
    const gone = name === 'forget' ? list(args?.numbers) : facts.length ? list(args?.replaces) : [];
    if (!facts.length && !gone.length) continue;
    await db.tx(async (q) => {
      await q.query('DELETE FROM dobby_memories WHERE user_id = $1 AND memory_id = ANY($2::int[])', [userId, memories.filter((_, i) => gone.includes(i + 1)).map((m) => m.id)]);
      for (const fact of facts) await q.query('INSERT INTO dobby_memories (user_id, fact) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, fact]);
      await q.query('DELETE FROM dobby_memories WHERE user_id = $1 AND memory_id NOT IN (SELECT memory_id FROM dobby_memories WHERE user_id = $1 ORDER BY memory_id DESC LIMIT $2)', [userId, MAX_MEMORIES]);
    });
    if (typeof args?.reply === 'string') said.push(args.reply);
  }
  return [...new Set(said)].join(' ');
}

async function runGuide(db: Db, model: Model, userId: string, q: string, timeZone: string) {
  const week = await weekPlan(db, userId);
  const today = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long' }).format(new Date());
  const exercises = await db.query<{ name: string; splitDay: string; muscles: string; steps: string[]; mistakes: string[]; tips: string[] }>(
    `SELECT e.name, e.split_day AS "splitDay", e.muscles,
            ARRAY(SELECT instruction FROM exercise_steps s WHERE s.exercise_id = e.exercise_id ORDER BY step_no) AS "steps",
            ARRAY(SELECT description FROM exercise_common_mistakes m WHERE m.exercise_id = e.exercise_id ORDER BY position) AS "mistakes",
            ARRAY(SELECT message FROM exercise_rules r WHERE r.exercise_id = e.exercise_id GROUP BY message ORDER BY min(priority)) AS "tips"
     FROM exercises e ORDER BY e.split_day, e.name`);
  const list = exercises.map((e) => `${e.name} (${e.splitDay} day; ${e.muscles})\nSteps: ${e.steps.join(' ')}\nMistakes: ${e.mistakes.join('; ')}\nForm tips: ${e.tips.join('; ')}`).join('\n\n');
  const answer = await model({
    system: `You are the guide of the Formidable app. Answer only from the manual and exercise list below. If the answer is not there, say so. Never add an exercise that is not in the list. For how to use the app, say which screen to open first, and use the exact names of buttons. For form and technique, give the tips themselves. ${STYLE}\n\nWEEKLY PLAN (today is ${today})\n${week.map((day, i) => `${WEEKDAYS[i]}: ${day}`).join(', ')}\nUPPER is all PUSH and PULL exercises. LOWER is the LEG exercises. FULL is all exercises. LIMBS is the LEG exercises, the biceps curl and the overhead extension. TORSO is the other PUSH and PULL exercises.\nOn a REST day the user rests and taps Punch in on Today. Training anyway is allowed.\n\nMANUAL\n${MANUAL}\nEXERCISES\n${list}`,
    contents: [{ role: 'user', parts: [{ text: q }] }],
  });
  return textOf(answer);
}

async function runAnalyst(db: Db, model: Model, userId: string, q: string, timeZone: string, charts: Chart[]) {
  const [sets, [user], exercises, tips] = await Promise.all([
    loadSets(db, userId, timeZone),
    db.query<{ unit: string }>('SELECT unit FROM users WHERE user_id = $1', [userId]),
    db.query<{ id: string; name: string }>('SELECT exercise_id AS id, name FROM exercises ORDER BY name'),
    db.query<{ label: string; tip: string }>('SELECT label, tip FROM mistake_types ORDER BY mistake_code'),
  ]);
  const progress = () => ({ ...progressOf(sets, today, unit), howToFix: Object.fromEntries(tips.map((t) => [t.label, t.tip])) });
  const today = dayIn(timeZone, new Date());
  const unit = user?.unit === 'LB' ? 'lb' : 'kg';

  const run = (name: string, args: Record<string, unknown>): Record<string, unknown> => {
    const exerciseId = exercises.find((e) => e.id === args.exerciseId)?.id;
    if (args.exerciseId && !exerciseId) return { error: 'Unknown exerciseId' };
    if (name === 'get_progress') return progress();
    if (name === 'get_recent_sets') return { unit, sets: sets.filter((s) => !exerciseId || s.exerciseId === exerciseId).slice(-30).reverse() };
    if (name === 'make_chart') {
      const metric = METRICS.find((m) => m === args.metric);
      if (!metric) return { error: 'Unknown metric' };
      if (charts.length >= 2) return { error: 'Two charts are enough for one answer.' };
      const days = Math.min(365, Math.max(1, Math.round(Number(args.days) || 90)));
      const chart = chartOf(sets, today, unit, { metric, exerciseId, days, kind: args.kind === 'line' || args.kind === 'bar' ? args.kind : undefined });
      if (!('error' in chart)) charts.push(chart);
      return { ...chart };
    }
    return { error: 'Unknown tool' };
  };

  const system = `You are the workout analyst of the Formidable app. Today is ${today}. Weights are in ${unit}.
Read the data with your tools before you answer. Never guess or work out a number that the tools did not give.
Make a chart when the user asks for one or when it clearly shows a trend. If there are no saved sets, say so.
When you report a mistake, also say how to fix it, using howToFix.
Report the facts in a few sentences. ${STYLE}
Exercise ids: ${exercises.map((e) => `${e.id} = ${e.name}`).join(', ')}`;
  const data = JSON.stringify(progress());
  const contents: Content[] = [{ role: 'user', parts: [{ text: q }] }];
  for (let round = 0; round < 4; round++) {
    const answer = await model({ system, contents, tools: ANALYST_TOOLS, mustCall: round === 0 });
    const calls = callsOf(answer);
    if (calls.length === 0) return { report: textOf(answer), data };
    contents.push(answer, {
      role: 'user',
      parts: calls.map((c) => ({ functionResponse: { ...(c.id && { id: c.id }), name: c.name, response: run(c.name, c.args ?? {}) } })),
    });
  }
  // Out of rounds: hand the numbers over, so the reviewer can still answer.
  return { report: data, data };
}
