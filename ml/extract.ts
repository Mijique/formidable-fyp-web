// Turns recorded landmarks into the training table, using the app's own feature code.
// Usage: npx tsx ml/extract.ts ml/landmarks
import { readFileSync, writeFileSync } from 'node:fs';
import { phaseFeatures, PHASE_FEATURES } from '../web/src/ai/phaseFeatures';
const dir = process.argv[2];
const { clips } = JSON.parse(readFileSync(new URL('./labels.json', import.meta.url), 'utf8'));
const rows = [['clip', 'group', 'time_ms', 'label', ...PHASE_FEATURES].join(',')];
for (const [clip, c] of Object.entries<any>(clips)) {
  for (const f of JSON.parse(readFileSync(`${dir}/${clip}.json`, 'utf8'))) {
    const x = phaseFeatures({ timestampMs: f.t, width: f.w, height: f.h,
      points: f.p.map(([x, y, visibility]: number[]) => ({ x, y, visibility })),
      world: f.d.map(([x, y, z, visibility]: number[]) => ({ x, y, z, visibility })) });
    if (!x) continue;
    const cell = f.t / 250;
    const inside = (r: number[][]) => r.some(([a, b]) => cell >= a - 0.25 && cell <= b + 0.25);
    const label = inside(c.top) ? 'top' : inside(c.bottom) ? 'bottom' : '';
    rows.push([clip, c.group, f.t, label, ...x.map((v) => v.toFixed(4))].join(','));
  }
}
writeFileSync(new URL('./rep_phase_dataset.csv', import.meta.url), rows.join('\n') + '\n');
console.log(rows.length - 1, 'frames');
