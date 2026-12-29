// Tests the whole app engine on matched wrong-form / right-form clips.
// Add `pull_leg` after the script name to run the same test on the rows, pulldowns and leg machines (labels_pull_leg.json).
// Usage: npx tsx ml/evaluate_pairs.ts features   → pairs_dataset.csv
//        python ml/heldout_pairs.py              → heldout_pairs.csv (bench press; a person already in the training clips is left out)
//        python ml/make_push_notebook.py --run   → heldout_push.csv (the other exercises; run it inside an empty folder with the two other csv files)
//        npx tsx ml/evaluate_pairs.ts            → evaluation_pairs.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { CoachSession } from '../web/src/ai/coachSession';
import { FeedbackManager } from '../web/src/ai/feedback';
import { legsAsArms, movementOf, oneArm } from '../web/src/ai/movements';
import { PHASE_FEATURES, phaseFeatures } from '../web/src/ai/phaseFeatures';
import { RuleEngine, rulesFor } from '../web/src/ai/rules';

const here = (f: string) => new URL(f, import.meta.url);
const args = process.argv.slice(2);
const set = args.includes('pull_leg') ? 'pull_leg' : 'pairs';
const { clips } = JSON.parse(readFileSync(here(`./labels_${set}.json`), 'utf8'));
const used = Object.entries<any>(clips).filter(([, c]) => !c.skip);
const frames = (clip: string, c: any) =>
  JSON.parse(readFileSync(here(`./landmarks_${set}/${clip}.json`), 'utf8'))
    .filter((f: any) => f.t / 250 >= (c.start ?? 0) && f.t / 250 < (c.end ?? 1e9) + 1)
    .map((f: any) => ({ timestampMs: f.t, width: f.w, height: f.h,
      points: f.p.map(([x, y, visibility]: number[]) => ({ x, y, visibility })),
      world: f.d.map(([x, y, z, visibility]: number[]) => ({ x, y, z, visibility })) }));
const arm = (c: any) => (c.arm ? (c.arm === 'L' ? 'LEFT' as const : 'RIGHT' as const) : null);

if (args.includes('features')) {
  const rows = [['clip', 'exercise', 'group', 'time_ms', 'label', ...PHASE_FEATURES].join(',')];
  for (const [clip, c] of used) for (const f of frames(clip, c)) {
    const x = phaseFeatures(movementOf(c.exercise).legs ? legsAsArms(f) : c.arm ? oneArm(f, arm(c)!) : f);
    if (!x) continue;
    const inside = (r: number[][]) => r.some(([a, b]) => f.timestampMs / 250 >= a - 0.25 && f.timestampMs / 250 <= b + 0.25);
    rows.push([clip, c.exercise, c.seen ?? c.person ?? clip.slice(0, 3), f.timestampMs, inside(c.top) ? 'top' : inside(c.bottom) ? 'bottom' : '', ...x.map((v) => v.toFixed(4))].join(','));
  }
  writeFileSync(here(`./${set}_dataset.csv`), rows.join('\n') + '\n');
  console.log(rows.length - 1, 'frames');
} else {
  const kb = JSON.parse(readFileSync(here('../server/src/db/seed/knowledge_base.json'), 'utf8'));
  const heldOut = new Map(['./heldout_pairs.csv', './heldout_push.csv'].flatMap((f) => readFileSync(here(f), 'utf8').trim().split(/\r?\n/).slice(1)).map((l) => {
    const [clip, ms, p] = l.split(',');
    return [`${clip}/${ms}`, Number(p)];
  }));
  const rows = ['clip,exercise,view,seen,form,true_reps,app_reps,rep_no,min_elbow,max_elbow,eccentric_sec,arm_angle,score,warnings,rule_expected,mistake_shown'];
  for (const [clip, c] of used) {
    const camera = c.view === 'SIDE' ? 'A_SIDE' : 'B_FOOT_END';
    const ex = kb.exercises.find((e: any) => e.exerciseId === c.exercise);
    const engine = new RuleEngine(rulesFor(kb.rules.filter((r: any) => r.exerciseId === c.exercise), camera), false); // strict limits, no beginner tolerance
    const session = new CoachSession({ exerciseId: c.exercise, name: '', benchAngleMin: null, benchAngleMax: null }, camera, engine,
      new FeedbackManager(null, () => 0), 1000, (f) => heldOut.get(`${clip}/${f.timestampMs}`) ?? null, arm(c));
    for (const f of frames(clip, c)) session.onFrame(f);
    const reps = session.finish();
    const head = [clip, ex.exerciseId, c.view, c.seen ?? '', c.form, c.reps, reps.length];
    const tail = (n: number) => [c.rule && (c.mistake_reps ?? [n]).includes(n) ? c.rule : '', `"${c.mistake ?? ''}"`];
    if (reps.length === 0) rows.push([...head, '', '', '', '', '', '', '', ...tail(0)].join(','));
    for (const r of reps) rows.push([...head, r.repNo, r.metrics.minElbowAngle.toFixed(0), r.metrics.maxElbowAngle.toFixed(0),
      r.metrics.eccentricSec.toFixed(2), r.metrics.maxFlareAngle?.toFixed(0) ?? '', r.score.toFixed(0), r.mistakes.join('|'), ...tail(r.repNo)].join(','));
  }
  writeFileSync(here(`./evaluation_${set}.csv`), rows.join('\n') + '\n');
}
