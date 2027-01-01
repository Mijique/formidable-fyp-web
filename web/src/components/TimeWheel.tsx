/* Scroll wheel for a time in minutes and seconds. Layout from https://21st.dev/@serayudigital/components/time-picker */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/components/ui';

const ITEM = 32; // row height in px; five rows show, the middle one is chosen
const MINUTES = [0, 1, 2, 3, 4, 5];
const SECONDS = Array.from({ length: 60 }, (_, i) => i);

export function TimeWheel({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (sec: number) => void }) {
  const m = Math.floor(value / 60);
  const s = value % 60;
  // Only seconds inside the limits are listed, so the wheel never jumps back from a time that is not allowed.
  const seconds = SECONDS.filter((x) => m * 60 + x >= min && m * 60 + x <= max);
  const pick = (sec: number) => onChange(Math.min(max, Math.max(min, sec)));
  return (
    <div className="flex items-center justify-center gap-1.5">
      <Wheel label="Minutes" options={MINUTES} value={m} onChange={(v) => pick(v * 60 + s)} />
      <span aria-hidden="true" className="text-xl font-semibold">:</span>
      <Wheel key={seconds.length} label="Seconds" options={seconds} value={s} onChange={(v) => pick(m * 60 + v)} />
    </div>
  );
}

/** One wheel of numbers. A negative option means nothing is chosen and shows as a dash. */
export function Wheel({ label, options, value, onChange }: { label: string; options: number[]; value: number; onChange: (v: number) => void }) {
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
    const i = { ArrowDown: chosen + 1, ArrowUp: chosen - 1, Home: 0, End: options.length - 1 }[e.key];
    if (i === undefined) return;
    e.preventDefault();
    const next = options[i];
    if (next !== undefined) onChange(next);
  }

  return (
    <div className="relative w-12">
      <div aria-hidden="true" className="absolute inset-x-0 rounded-md bg-selected" style={{ top: ITEM * 2, height: ITEM }} />
      <div
        ref={ref}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={options[chosen]}
        aria-valuetext={options[chosen] < 0 ? 'Not set' : undefined}
        aria-valuemin={options[0]}
        aria-valuemax={options[options.length - 1]}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        className="wheel relative snap-y snap-mandatory overflow-y-scroll overscroll-contain rounded-xl"
        style={{ height: ITEM * 5, paddingBlock: ITEM * 2 }}
      >
        {options.map((o, i) => (
          <div
            key={o}
            onClick={() => roll(i)}
            style={{ height: ITEM }}
            className={cn(
              'flex cursor-pointer snap-center items-center justify-center tabular-nums transition-colors',
              i === middle ? 'text-base font-semibold text-lime' : 'text-sm text-muted/60',
            )}
          >
            {o < 0 ? '–' : String(o).padStart(2, '0')}
          </div>
        ))}
      </div>
    </div>
  );
}
