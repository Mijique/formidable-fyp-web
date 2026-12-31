import { useState } from 'react';

/** Digits by place, so ones roll over ones and the point stays put: 12.5 is { 2: '1', 1: '2', 0: '.', -1: '5' }. */
function places(value: number) {
  const [whole, part] = String(value).split('.');
  const digits = [...whole].map((d, i) => [whole.length - i, d] as const);
  const rest = part ? [...`.${part}`].map((d, i) => [-i, d] as const) : [];
  return new Map<number, string>([...digits, ...rest]);
}

// Ref callbacks run once, when a digit or column appears. Strict Mode runs them twice, so the first run is cancelled.
function play(node: HTMLElement, from: Keyframe, to: Keyframe, leaving: boolean) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  node.animate(leaving ? [to, from] : [from, to], { duration: still ? 0 : 450, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: leaving ? 'forwards' : 'none' });
}
const roll = (up: boolean, leaving: boolean) => (node: HTMLElement | null) => {
  if (!node) return;
  node.getAnimations().forEach((a) => a.cancel());
  play(node, { transform: `translateY(${up === leaving ? -100 : 100}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }, leaving);
};
const resize = (leaving: boolean) => (node: HTMLElement | null) => {
  if (!node) return;
  node.getAnimations().forEach((a) => a.cancel());
  play(node, { width: '0px' }, { width: `${node.offsetWidth}px` }, leaving);
};
const ROLL = { up: { in: roll(true, false), out: roll(true, true) }, down: { in: roll(false, false), out: roll(false, true) } };
const RESIZE = { in: resize(false), out: resize(true) };

/** A number whose changed digits roll up or down. Design from https://21st.dev/@henriquegpb/components/microkit-rolling-number-stepper */
export function RollingNumber({ value }: { value: number }) {
  const [change, setChange] = useState({ value, previous: value, tick: 0 });
  if (value !== change.value) setChange({ value, previous: change.value, tick: change.tick + 1 });

  const now = places(change.value);
  const was = places(change.previous);
  const move = ROLL[change.value > change.previous ? 'up' : 'down'];
  return (
    <span aria-hidden="true" className="inline-flex select-none">
      {[...new Set([...now.keys(), ...was.keys()])].sort((a, b) => b - a).map((place) => {
        const digit = now.get(place);
        const old = was.get(place);
        if (digit === old) return <span key={place}>{digit}</span>;
        return (
          // The tick in the key mounts new digits on every change, so they roll again.
          <span key={`${place} ${change.tick}`} ref={digit === undefined ? RESIZE.out : old === undefined ? RESIZE.in : undefined} className="relative overflow-hidden">
            {old !== undefined && <span ref={move.out} className={digit === undefined ? 'inline-block' : 'absolute left-0 top-0'}>{old}</span>}
            {digit !== undefined && <span ref={move.in} className="inline-block">{digit}</span>}
          </span>
        );
      })}
    </span>
  );
}
