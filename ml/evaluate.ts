// Tests the whole app engine on every clip, with phase probabilities from models that never saw that person.
// Usage: npx tsx ml/evaluate.ts ml/landmarks
import { readFileSync, writeFileSync } from 'node:fs';
import { RepCounter as OldCounter } from './baselineRepCounter';
import { CoachSession } from '../web/src/ai/coachSession';
import { FeedbackManager } from '../web/src/ai/feedback';
import { extractBenchMetrics, MovingAverage } from '../web/src/ai/geometry';
import { RuleEngine, rulesFor } from '../web/src/ai/rules';

const here = (f: string) => new URL(f, import.meta.url);
const { clips } = JSON.parse(readFileSync(here('./labels.json'), 'utf8'));
const kb = JSON.parse(readFileSync(here('../server/src/db/seed/knowledge_base.json'), 'utf8'));
const heldOut = new Map(readFileSync(here('./heldout.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map((l) => {
  const [clip, ms, p] = l.split(',');
  return [`${clip}/${ms}`, Number(p)];
}));
const FRONT = new Set(['D1mc', 'D1mx', 'F1mc', 'F1mx', 'F4m', 'I4m']);
const EX = { D: 'decline_db_press', F: 'flat_db_press', I: 'incline_db_press' } as Record<string, string>;

const rows = ['clip,person,true_reps,old_reps,new_reps,rep_no,min_elbow,max_elbow,eccentric_sec,flare,score,mistakes'];
const sum = { t: 0, old: 0, neu: 0, oldErr: 0, newErr: 0, oldExact: 0, newExact: 0, n: 0 };
for (const [clip, c] of Object.entries<any>(clips)) {
  const camera = FRONT.has(clip) ? 'B_FOOT_END' : 'A_SIDE';
  const ex = { exerciseId: EX[clip[0]], name: '', benchAngleMin: null, benchAngleMax: null };
  const engine = new RuleEngine(rulesFor(kb.rules.filter((r: any) => r.exerciseId === ex.exerciseId), camera), true);
  const session = new CoachSession(ex, camera, engine, new FeedbackManager(null, () => 0), 1000,
    (f) => heldOut.get(`${clip}/${f.timestampMs}`) ?? null);
  const old = new OldCounter();
  const smooth = new MovingAverage(5);
  for (const f of JSON.parse(readFileSync(`${process.argv[2]}/${clip}.json`, 'utf8'))) {
    const frame = { timestampMs: f.t, width: f.w, height: f.h,
      points: f.p.map(([x, y, visibility]: number[]) => ({ x, y, visibility })),
      world: f.d.map(([x, y, z, visibility]: number[]) => ({ x, y, z, visibility })) };
    session.onFrame(frame);
    const m = extractBenchMetrics(frame, camera);
    if (m.armsVisible) old.onFrame(f.t, smooth.add(m.elbowAngle));
  }
  old.finish();
  const reps = session.finish();
  sum.n++; sum.t += c.reps; sum.old += old.repCount; sum.neu += reps.length;
  sum.oldErr += Math.abs(old.repCount - c.reps); sum.newErr += Math.abs(reps.length - c.reps);
  sum.oldExact += +(old.repCount === c.reps); sum.newExact += +(reps.length === c.reps);
  const head = [clip, c.group, c.reps, old.repCount, reps.length];
  if (reps.length === 0) rows.push([...head, '', '', '', '', '', '', ''].join(','));
  for (const r of reps) rows.push([...head, r.repNo, r.metrics.minElbowAngle.toFixed(0), r.metrics.maxElbowAngle.toFixed(0), r.metrics.eccentricSec.toFixed(2), r.metrics.maxFlareAngle?.toFixed(0) ?? '', r.score.toFixed(0), r.mistakes.join('|')].join(','));
}
writeFileSync(here('./evaluation.csv'), rows.join('\n') + '\n');
console.log(`Clips ${sum.n}, true reps ${sum.t}`);
console.log(`Old engine: ${sum.old} reps, exact on ${sum.oldExact} clips, mean error ${(sum.oldErr / sum.n).toFixed(2)} per clip`);
console.log(`New engine: ${sum.neu} reps, exact on ${sum.newExact} clips, mean error ${(sum.newErr / sum.n).toFixed(2)} per clip`);
