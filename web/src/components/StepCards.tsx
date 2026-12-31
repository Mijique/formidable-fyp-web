import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Hand, PersonStanding } from 'lucide-react';
import { pictureOf } from './ExercisePicture';
import { cn } from './ui';

/** Which way the weight moves in a step, from its first words. Every other step is about the body position. */
function iconOf(step: string) {
  if (/^Stop/.test(step)) return Hand;
  if (/^(Lower|Push your hips|Pull the bar to your upper chest|Pull your shoulders down)/.test(step)) return ArrowDown;
  if (/^(Press|Lift|Raise|Curl|Pull|Straighten|Push|Bend your knees and curl|Let the bar go up)/.test(step)) return ArrowUp;
  return PersonStanding;
}

/** Steps as a row of cards to swipe through or tap. Layout from https://21st.dev/@ravikatiyar162/components/services-card */
export function StepCards({ exerciseId, steps }: { exerciseId: string; steps: string[] }) {
  return (
    <ol tabIndex={0} aria-label="Steps" className="no-scrollbar -mx-[18px] flex snap-x snap-mandatory gap-3 overflow-x-auto px-[18px] focus-visible:-outline-offset-2">
      {steps.map((s, i) => {
        const Icon = iconOf(s);
        const picture = pictureOf(`${exerciseId}-${i + 1}`);
        return (
          // Centred, so a piece of the card before and after stays visible to tap.
          <li
            key={i}
            onClick={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}
            className="relative flex min-h-60 w-[78%] shrink-0 cursor-pointer snap-center flex-col rounded-3xl bg-linear-to-r from-surface to-lime-soft p-5"
          >
            <span className="mb-5 flex items-start justify-between gap-2">
              {picture ? <img src={picture} alt="" className="h-36 min-w-0 object-contain object-left" /> : <Icon aria-hidden="true" className="h-11 w-11 text-lime" />}
              <span className="shrink-0 text-[28px] font-bold leading-none tabular-nums">{String(i + 1).padStart(2, '0')}</span>
            </span>
            <StepText text={s} />
          </li>
        );
      })}
    </ol>
  );
}

/** At most three lines. Longer text scrolls, with an arrow until the end is reached. */
function StepText({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [more, setMore] = useState(false);
  const check = () => {
    const el = box.current;
    if (!el) return; // the size watcher can fire once more while the page closes
    setLong(el.scrollHeight > el.clientHeight + 2);
    setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 2);
  };
  useEffect(() => {
    // Watches the text, because the box keeps its height when the font loads or the screen turns.
    const observer = new ResizeObserver(check);
    observer.observe(box.current!.firstElementChild!);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div ref={box} onScroll={check} tabIndex={long ? 0 : undefined} className="no-scrollbar mt-auto max-h-[3lh] overflow-y-auto text-[17px] font-medium leading-snug">
        <p>{text}</p>
      </div>
      <ChevronDown aria-hidden="true" className={cn('absolute bottom-0.5 left-1/2 h-4 w-4 -translate-x-1/2 text-lime transition-opacity', !more && 'opacity-0')} />
    </>
  );
}
