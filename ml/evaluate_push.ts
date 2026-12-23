// Tests the whole app engine on the other push exercises, with phase probabilities from models that never saw that person.
// Usage: npx tsx ml/evaluate_push.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { CoachSession } from '../web/src/ai/coachSession';
import { FeedbackManager } from '../web/src/ai/feedback';
import { RuleEngine, rulesFor } from '../web/src/ai/rules';

const here = (f: string) => new URL(f, import.meta.url);
const { clips } = JSON.parse(readFileSync(here('./labels_push.json'), 'utf8'));
const kb = JSON.parse(readFileSync(here('../server/src/db/seed/knowledge_base.json'), 'utf8'));
const heldOut = new Map(readFileSync(here('./heldout_push.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map((l) => {
  const [clip, ms, p] = l.split(',');
  return [`${clip}/${ms}`, Number(p)];
}));
const rows = ['clip,exercise,view,person,true_reps,app_reps,rep_no,min_elbow,max_elbow,eccentric_sec,arm_angle,score,mistakes'];
const sum: Record<string, { clips: number; reps: number; app: number; exact: number; error: number; flagged: number }> = {};
for (const [clip, c] of Object.entries<any>(clips)) {
  const camera = c.view === 'SIDE' ? 'A_SIDE' : 'B_FOOT_END';
  const ex = { exerciseId: c.exercise, name: '', benchAngleMin: null, benchAngleMax: null };
  const engine = new RuleEngine(rulesFor(kb.rules.filter((r: any) => r.exerciseId === c.exercise), camera), false); // strict limits, no beginner tolerance
  const session = new CoachSession(ex, camera, engine, new FeedbackManager(null, () => 0), 1000,
    (f) => heldOut.get(`${clip}/${f.timestampMs}`) ?? null, c.arm ? (c.arm === 'L' ? 'LEFT' : 'RIGHT') : null);
  for (const f of JSON.parse(readFileSync(here(`./landmarks_push/${clip}.json`), 'utf8'))) {
    session.onFrame({ timestampMs: f.t, width: f.w, height: f.h,
      points: f.p.map(([x, y, visibility]: number[]) => ({ x, y, visibility })),
      world: f.d.map(([x, y, z, visibility]: number[]) => ({ x, y, z, visibility })) });
  }
  const reps = session.finish();
  const s = (sum[`${c.exercise} ${c.view}`] ??= { clips: 0, reps: 0, app: 0, exact: 0, error: 0, flagged: 0 });
  s.clips++; s.reps += c.reps; s.app += reps.length; s.exact += +(reps.length === c.reps); s.error += Math.abs(reps.length - c.reps);
  s.flagged += reps.filter((r) => r.mistakes.length > 0).length;
  const head = [clip, c.exercise, c.view, c.group, c.reps, reps.length];
  if (reps.length === 0) rows.push([...head, '', '', '', '', '', '', ''].join(','));
  for (const r of reps) rows.push([...head, r.repNo, r.metrics.minElbowAngle.toFixed(0), r.metrics.maxElbowAngle.toFixed(0),
    r.metrics.eccentricSec.toFixed(2), r.metrics.maxFlareAngle?.toFixed(0) ?? '', r.score.toFixed(0), r.mistakes.join('|')].join(','));
}
writeFileSync(here('./evaluation_push.csv'), rows.join('\n') + '\n');
console.table(sum);
