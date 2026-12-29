/* Scroll wheel for a time in minutes and seconds, like the timer on a phone. */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/components/ui';

const ITEM = 40; // row height in px; three rows show, the middle one is chosen
const MINUTES = [0, 1, 2, 3, 4, 5];
const SECONDS = Array.from({ length: 12 }, (_, i) => i * 5);

export function TimeWheel({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (sec: number) => void }) {
  const m = Math.floor(value / 60);
  const s = value % 60;
  // A time outside the limits becomes the nearest allowed one, and the wheels roll back to it.
  const pick = (sec: number) => onChange(Math.min(max, Math.max(min, sec)));
  return (
    <div className="relative grid grid-cols-2">
      <div aria-hidden="true" className="absolute inset-x-0 rounded-[10px] bg-selected" style={{ top: ITEM, height: ITEM }} />
      <Wheel label="Minutes" unit="min" options={MINUTES} value={m} onChange={(v) => pick(v * 60 + s)} />
      <Wheel label="Seconds" unit="sec" options={SECONDS} value={s} onChange={(v) => pick(m * 60 + v)} />
    </div>
  );
}

function Wheel({ label, unit, options, value, onChange }: { label: string; unit: string; options: number[]; value: number; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const pending = useRef<number | null>(null); // where the wheel is, until it has stopped
  const chosen = options.reduce((best, o, i) => (Math.abs(o - value) < Math.abs(options[best] - value) ? i : best), 0);
  const [middle, setMiddle] = useState(chosen);
  const [moving, setMoving] = useState(false);

  const roll = (i: number) =>
    ref.current?.scrollTo({ top: i * ITEM, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  // Runs after the wheel stops, so it must use the newest value: the other wheel may have moved meanwhile.
  const settle = useRef((_: number) => {});
  useEffect(() => {
    settle.current = (i) => {
      pending.current = null;
      setMoving(false);
      if (i !== chosen) onChange(options[i]);
    };
  });

  // Open on the current value without rolling.
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = chosen * ITEM;
    return () => {
      clearTimeout(timer.current);
      // Closed while still rolling: keep the time that was showing.
      if (pending.current !== null) settle.current(pending.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!moving && ref.current && Math.round(ref.current.scrollTop / ITEM) !== chosen) roll(chosen);
  }, [chosen, moving]);

  function onScroll() {
    const i = Math.min(options.length - 1, Math.max(0, Math.round(ref.current!.scrollTop / ITEM)));
    setMiddle(i);
    setMoving(true);
    pending.current = i;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => settle.current(i), 120);
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = options[chosen + step];
    if (next !== undefined) onChange(next);
  }

  return (
    <div className="relative">
      <div
        ref={ref}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={options[chosen]}
        aria-valuemin={options[0]}
        aria-valuemax={options[options.length - 1]}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        className="wheel snap-y snap-mandatory overflow-y-scroll overscroll-contain rounded-xl"
        style={{ height: ITEM * 3, paddingBlock: ITEM }}
      >
        {options.map((o, i) => (
          <div
            key={o}
            onClick={() => roll(i)}
            style={{ height: ITEM }}
            className={cn(
              'flex cursor-pointer snap-center items-center justify-end pr-[55%] text-[17px] tabular-nums transition-colors',
              i === middle ? 'font-semibold text-lime' : 'text-muted',
            )}
          >
            {o}
          </div>
        ))}
      </div>
      <span aria-hidden="true" className="pointer-events-none absolute left-[52%] flex items-center text-[15px] font-medium" style={{ top: ITEM, height: ITEM }}>
        {unit}
      </span>
    </div>
  );
}
