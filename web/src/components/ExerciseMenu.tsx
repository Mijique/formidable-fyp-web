import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { Exercise } from '@/lib/api';
import { shortName } from '@/coach/shared';
import { ExercisePicture } from './ExercisePicture';
import { cn } from './ui';

/** The chosen exercise, with a menu to change it. Design from https://21st.dev/@chetanverma16/components/dropdown-menu */
export function ExerciseMenu({ exercises, value, onChange }: { exercises: Exercise[]; value: string; onChange: (exerciseId: string) => void }) {
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed');
  const [atEnd, setAtEnd] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = state === 'open';
  const chosen = exercises.findIndex((e) => e.exerciseId === value);

  useEffect(() => {
    if (!open) return;
    menu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const items = menu.current?.children as HTMLCollectionOf<HTMLElement> | undefined;
    items?.[chosen]?.focus({ preventScroll: true });
    // The chosen one opens in the middle of the five rows.
    menu.current?.scrollTo({ top: items![Math.max(0, chosen - 2)].offsetTop - 6, behavior: 'instant' });
    // Only when it opens: choosing closes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function close() {
    setState('closing');
    button.current?.focus({ preventScroll: true });
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') return close();
    if (e.key === 'Tab') return setState('closing');
    const items = [...menu.current!.children] as HTMLElement[];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const letter = e.key.length === 1 && e.key !== ' ' ? e.key.toLowerCase() : null;
    const next = letter
      ? [...items.slice(at + 1), ...items].find((item) => item.innerText.toLowerCase().startsWith(letter))
      : { ArrowDown: items[at + 1], ArrowUp: items[at - 1], Home: items[0], End: items.at(-1) }[e.key];
    if (!next) return;
    e.preventDefault();
    next.focus();
  }

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-label={`Exercise: ${shortName(exercises[chosen].name)}. Change`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setState('open'))}
        className="flex min-h-[72px] w-full items-center gap-3 rounded-[18px] bg-surface px-3.5 py-2.5 text-left"
      >
        <ExercisePicture exerciseId={value} className="h-[60px] w-20" />
        <span className="min-w-0 flex-1 font-semibold">{shortName(exercises[chosen].name)}</span>
        <span className="flex items-center gap-1 text-[15px] font-semibold text-lime">
          Change
          <ChevronDown aria-hidden="true" className={cn('h-4 w-4 transition-transform duration-300 motion-reduce:transition-none', open && 'rotate-180')} />
        </span>
      </button>
      {open && <div className="fixed inset-0 z-10" onClick={close} />}
      {state !== 'closed' && (
        <div
          onAnimationEnd={(e) => e.target === e.currentTarget && state === 'closing' && setState('closed')}
          className={cn(
            'absolute inset-x-0 top-full z-20 mt-2 origin-top overflow-hidden rounded-[18px] border border-line bg-surface/85 shadow-2xl shadow-black/60 backdrop-blur-xl',
            open ? 'menu-in' : 'menu-out pointer-events-none',
          )}
        >
          {/* 18rem is five rows. The space on the right is for the scroll button. */}
          <div
            ref={menu}
            role="menu"
            aria-label="Exercise"
            onKeyDown={onKeyDown}
            onScroll={(e) => setAtEnd(e.currentTarget.scrollTop + e.currentTarget.clientHeight >= e.currentTarget.scrollHeight - 4)}
            className="no-scrollbar relative flex max-h-72 snap-y scroll-py-1.5 flex-col gap-1 overflow-y-auto overscroll-contain p-1.5 pr-14 motion-safe:scroll-smooth"
          >
            {exercises.map((e, i) => (
              <button
                key={e.exerciseId}
                type="button"
                role="menuitemradio"
                aria-checked={i === chosen}
                onClick={() => {
                  onChange(e.exerciseId);
                  close();
                }}
                style={{ animationDelay: `${Math.min(Math.abs(i - chosen), 8) * 35}ms` }}
                className={cn(
                  'menu-item snap-start flex min-h-[52px] w-full shrink-0 items-center gap-3 rounded-xl px-2 text-left outline-none transition-colors active:bg-line',
                  i === chosen ? 'bg-selected font-semibold' : 'hover:bg-line/60 focus-visible:bg-line',
                )}
              >
                <ExercisePicture exerciseId={e.exerciseId} className="h-10 w-[54px] rounded-lg" />
                <span className="min-w-0 flex-1">{shortName(e.name)}</span>
                {i === chosen && <Check aria-hidden="true" className="mr-1 h-[18px] w-[18px] shrink-0 text-lime" />}
              </button>
            ))}
          </div>
          {/* For fingers and mouse only: the arrow keys already scroll the list. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onMouseDown={(e) => e.preventDefault()} // keeps the keyboard focus in the list
            onClick={() => (atEnd ? menu.current?.scrollTo({ top: 0 }) : menu.current?.scrollBy({ top: menu.current.clientHeight - 8 }))}
            className="absolute bottom-1.5 right-1.5 grid h-11 w-11 place-items-center rounded-full bg-lime text-bg transition active:scale-[.92]"
          >
            <ChevronDown className={cn('h-5 w-5 transition-transform duration-300 motion-reduce:transition-none', atEnd && 'rotate-180')} />
          </button>
        </div>
      )}
    </div>
  );
}
