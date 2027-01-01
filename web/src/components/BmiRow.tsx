import { useEffect, useRef, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { bmiLimits, bmiStatus } from '@/lib/bmi';
import type { Profile } from '@/lib/api';
import { cn } from '@/components/ui';

const COLOUR = {
  Underweight: 'bg-orange-soft text-orange',
  Normal: 'bg-lime-soft text-lime',
  Overweight: 'bg-orange-soft text-orange',
  Obesity: 'bg-danger-soft text-danger',
};
const COUNT_MS = 1800;

/** Opens when there is a BMI and counts up to it. The status follows the number. Counting like https://21st.dev/@bundui/components/count-animation */
export function BmiRow({ bmi, age, gender }: { bmi: number | null } & Pick<Profile, 'age' | 'gender'>) {
  const [target, setTarget] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [guide, setGuide] = useState(false);
  const from = useRef(0);

  // Waits for a pause in typing, so "1", "17", "170" does not open and close the row.
  useEffect(() => {
    const wait = setTimeout(() => setTarget(bmi), 500);
    return () => clearTimeout(wait);
  }, [bmi]);

  useEffect(() => {
    if (target == null) {
      from.current = 0; // the next one counts from 0 again
      return;
    }
    const start = from.current;
    const began = performance.now();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const count = (now: number) => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - began) / COUNT_MS));
      from.current = Math.round((start + (target - start) * (1 - (1 - t) ** 3)) * 10) / 10;
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const open = target != null;
  const status = bmiStatus(shown, age, gender);
  const limits = bmiLimits(age, gender);
  const upTo = (limit: number) => (limit - 0.1).toFixed(1);
  const colours = [
    ['bg-orange', 'Underweight', limits && `Below ${limits[0]}`],
    ['bg-lime', 'Normal', limits && `${limits[0]} to ${upTo(limits[1])}`],
    ['bg-orange', 'Overweight', limits && `${limits[1]} to ${upTo(limits[2])}`],
    ['bg-danger', 'Obesity', limits && `${limits[2]} or more`],
  ];
  const teen = age != null && age < 18;
  const hint = !teen ? 'For adults. Muscle also adds weight.' : gender ? `For a ${gender === 'MALE' ? 'boy' : 'girl'} aged ${age}. Muscle also adds weight.` : 'Under 18, the range depends on gender.';
  return (
    <div className={cn('grid transition-all duration-300 ease-out motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0')}>
      <div inert={!open} className="overflow-hidden">
        <div className="flex min-h-14 items-center border-t border-line">
          <p aria-hidden="true" className="mr-auto font-semibold">BMI</p>
          <p aria-hidden="true">
            <span className={cn('inline-block whitespace-nowrap rounded-[10px] px-2.5 py-1 text-sm font-bold transition-colors duration-300', status ? COLOUR[status] : 'bg-surface-2 text-muted')}>
              {shown.toFixed(1)} {status ?? 'Add gender'}
            </span>
          </p>
          <button
            type="button"
            aria-label="What the BMI colours mean"
            aria-expanded={guide}
            onClick={() => setGuide(!guide)}
            className={cn('flex h-11 w-11 shrink-0 items-center justify-end rounded-lg transition-colors', guide ? 'text-ink' : 'text-muted')}
          >
            <CircleAlert aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div inert={!guide} className={cn('grid transition-all duration-300 ease-out motion-reduce:transition-none', guide ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0')}>
          <div className="overflow-hidden text-sm">
            <ul className="space-y-2 rounded-xl bg-surface-2 p-3">
              {colours.map(([dot, name, range]) => (
                <li key={name} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className={cn('h-2.5 w-2.5 rounded-full', dot)} />
                  <span className="font-semibold">{name}</span>
                  <span className="ml-auto text-muted">{range}</span>
                </li>
              ))}
            </ul>
            <p className="pb-3 pt-2 text-muted">{hint}</p>
          </div>
        </div>
      </div>
      {/* Screen readers hear only the result, not every number on the way. */}
      <p role="status" className="sr-only">
        {open && `BMI ${target.toFixed(1)}, ${bmiStatus(target, age, gender) ?? 'add your gender'}. ${hint}`}
      </p>
    </div>
  );
}
