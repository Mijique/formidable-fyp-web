import { weekDate } from '@/lib/dates';
import { Card, cn } from './ui';

// Checked for colour blindness on the card colour. Each muscle keeps its colour.
const COLORS = ['#c6ff3d', '#3987e5', '#d95926', '#9085e9', '#c98500', '#199e70'];

const day = (n: number) => weekDate(n).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The number is the sets per muscle. The ring and the bar are the training days done; full means the plan of this week is done. Design from https://21st.dev/@arihantcodes_1f7b8c4d/components/radial-chart */
export function MuscleChart({ muscles }: { muscles: { name: string; sets: number; done: number; planned: number }[] }) {
  const percent = (m: (typeof muscles)[number]) => (m.done ? Math.min(1, m.done / m.planned) * 100 : 0);
  return (
    <Card>
      <h2 className="text-[17px] font-bold leading-snug">Muscles trained</h2>
      <p className="text-sm text-muted">Sets this week, {day(1)} to {day(7)}</p>
      <div className="mt-3 flex items-center gap-4">
        <svg viewBox="0 0 140 140" aria-hidden="true" className="w-[36%] max-w-[170px] shrink-0 -rotate-90" fill="none" strokeWidth={7} strokeLinecap="round">
          {/* 0.999: Chrome can cut the round end off a dash that stops exactly halfway. */}
          {muscles.map((m, i) => (
            <g key={m.name}>
              <circle cx={70} cy={70} r={65 - i * 10} className="stroke-surface-2" />
              {m.done > 0 && <circle cx={70} cy={70} r={65 - i * 10} stroke={COLORS[i]} pathLength={100} strokeDasharray={`${percent(m) * 0.999} 100`} />}
            </g>
          ))}
        </svg>
        <ul className="grid min-w-0 flex-1 grid-cols-[auto_auto_1fr_auto] gap-x-2 gap-y-1.5 text-[15px]">
          {muscles.map((m, i) => (
            <li key={m.name} className={cn('col-span-full grid grid-cols-subgrid items-center', !m.sets && 'text-muted')}>
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORS[i] }} />
              <span>{m.name}</span>
              <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                <span className="block h-full rounded-full" style={{ width: `${percent(m)}%`, background: COLORS[i] }} />
              </span>
              <span className="font-bold tabular-nums">{m.sets}</span>
              {m.planned > 0 && <span className="sr-only">, trained on {m.done} of {m.planned} planned days</span>}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
