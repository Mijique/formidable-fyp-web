// Landmarks of the exercises other than the bench press → training table, using the app's own feature code.
// Usage: npx tsx ml/extract_push.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { phaseFeatures, PHASE_FEATURES } from '../web/src/ai/phaseFeatures';
import { legsAsArms, movementOf, oneArm } from '../web/src/ai/movements';
const here = (f: string) => new URL(f, import.meta.url);
const { clips } = JSON.parse(readFileSync(here('./labels_push.json'), 'utf8'));
const rows = [['clip', 'exercise', 'group', 'time_ms', 'label', ...PHASE_FEATURES].join(',')];
for (const [clip, c] of Object.entries<any>(clips)) {
  for (const f of JSON.parse(readFileSync(here(`./landmarks_push/${clip}.json`), 'utf8'))) {
    const frame = { timestampMs: f.t, width: f.w, height: f.h,
      points: f.p.map(([x, y, visibility]: number[]) => ({ x, y, visibility })),
      world: f.d.map(([x, y, z, visibility]: number[]) => ({ x, y, z, visibility })) };
    const x = phaseFeatures(movementOf(c.exercise).legs ? legsAsArms(frame) : c.arm ? oneArm(frame, c.arm === 'L' ? 'LEFT' : 'RIGHT') : frame);
    if (!x) continue;
    const cell = f.t / 250;
    const inside = (r: number[][]) => r.some(([a, b]) => cell >= a - 0.25 && cell <= b + 0.25);
    const label = inside(c.top) ? 'top' : inside(c.bottom) ? 'bottom' : '';
    rows.push([clip, c.exercise, c.group, f.t, label, ...x.map((v) => v.toFixed(4))].join(','));
  }
}
writeFileSync(here('./push_dataset.csv'), rows.join('\n') + '\n');
console.log(rows.length - 1, 'frames');
