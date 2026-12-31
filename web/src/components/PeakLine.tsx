import { useState } from 'react';

/** One value per workout, oldest to newest, with a dot on the best one. Tap or hover to read another. Design from https://21st.dev/@louisstudios/components/peak-chart */
export function PeakLine({ name, values, unit = '', minRange }: { name: string; values: number[]; unit?: string; minRange: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const top = Math.max(...values);
  const low = Math.min(...values, top - minRange); // so small changes do not look big
  const x = (i: number) => 14 + (i * 290) / (values.length - 1);
  const y = (v: number) => 44 + ((top - v) * 86) / (top - low);
  const at = picked ?? values.lastIndexOf(top);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((((e.clientX - box.left) / box.width) * 318 - 14) / 290) * (values.length - 1));
    setPicked(Math.min(Math.max(i, 0), values.length - 1));
  };
  const line = values.slice(1).map((v, i) => `C${(x(i) + x(i + 1)) / 2} ${y(values[i])} ${(x(i) + x(i + 1)) / 2} ${y(v)} ${x(i + 1)} ${y(v)}`);
  return (
    <svg
      role="img"
      aria-label={`${name} per workout: ${values.join(', ')}`}
      viewBox="0 0 318 144"
      className="mt-2 block w-full touch-pan-y overflow-visible"
      fill="none"
      onPointerDown={pick}
      onPointerMove={pick}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(null)}>
      <linearGradient id="peak-fade" gradientUnits="userSpaceOnUse" x1="14" x2="190" y1="0" y2="0">
        <stop stopColor="var(--color-lime)" stopOpacity="0.25" />
        <stop offset="1" stopColor="var(--color-lime)" />
      </linearGradient>
      <path d={`M${x(0)} ${y(values[0])}${line.join('')}`} pathLength={1} className="peak-line" stroke="url(#peak-fade)" strokeWidth="3.5" strokeLinecap="round" />
      <g key={at} fill="var(--color-lime)">
        <circle cx={x(at)} cy={y(values[at])} r="7" className="origin-center [transform-box:fill-box] motion-safe:animate-ping" opacity="0.5" />
        <circle cx={x(at)} cy={y(values[at])} r="7" className="[filter:drop-shadow(0_0_6px_var(--color-lime))]" />
      </g>
      <text x={Math.min(Math.max(x(at), 30 + unit.length * 5), 288 - unit.length * 5)} y={y(values[at]) - 18} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--color-ink)">
        {values[at] === top && 'Best '}
        {values[at]}
        {unit}
      </text>
    </svg>
  );
}
