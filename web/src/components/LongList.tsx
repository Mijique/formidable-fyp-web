import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { RowCard } from '@/components/ui';

/** Card that lists three rows. "Show all" opens it to five, and the rest scrolls inside the card. */
export function LongList({ total, children }: { total: number; children: (limit?: number) => ReactNode }) {
  const [showAll, setShowAll] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const moveBar = () => {
    if (!list.current || !bar.current) return;
    const { scrollTop, clientHeight, scrollHeight } = list.current;
    bar.current.style.top = `${(scrollTop / scrollHeight) * 100}%`;
    bar.current.style.height = `${(clientHeight / scrollHeight) * 100}%`;
  };
  useLayoutEffect(() => {
    const box = list.current;
    const rows = box?.firstElementChild;
    const sixth = rows?.children[5] as HTMLElement | undefined;
    if (!showAll || !box || !rows || !sixth) return;
    box.style.maxHeight = `${sixth.offsetTop - (rows.children[0] as HTMLElement).offsetTop}px`;
    const resized = new ResizeObserver(moveBar); // also when a row opens
    resized.observe(rows);
    return () => {
      resized.disconnect();
      box.style.maxHeight = '';
    };
  }, [showAll]);

  return (
    <RowCard>
      <div className="relative">
        <div ref={list} onScroll={moveBar} className="no-scrollbar overflow-y-auto">
          <div className="divide-y divide-line">{children(showAll ? undefined : 3)}</div>
        </div>
        {/* Phones hide their own scroll bar. This one always shows that there is more. Look from https://21st.dev/@danielpetho/components/stacking-cards */}
        {showAll && total > 5 && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-2 -right-2.5 w-1">
            <span ref={bar} className="absolute w-full rounded-full bg-muted" />
          </span>
        )}
      </div>
      {total > 3 && (
        <button type="button" aria-expanded={showAll} className="min-h-12 w-full font-semibold text-lime" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : 'Show all'}
        </button>
      )}
    </RowCard>
  );
}
