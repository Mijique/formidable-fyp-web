import { useState } from 'react';
import { musclesWorked } from '@/lib/muscles';
import { cn } from './ui';

const FILES = import.meta.glob<string>('../assets/muscles/*.webp', { eager: true, query: '?url', import: 'default' });
const urlOf = (name: string) => FILES[`../assets/muscles/${name}.webp`];

/** Shared by the athlete and the capsule, so they turn together. */
const turn = (back: boolean) => cn('relative block transition-transform duration-700 ease-in-out [transform-style:preserve-3d] motion-reduce:transition-none', back && '[transform:rotateY(180deg)]');
const face = (side: 'front' | 'back') => cn('absolute inset-0 [backface-visibility:hidden]', side === 'back' && '[transform:rotateY(180deg)]');

/** The athlete with the muscles of one exercise in lime. Tapping turns him around. */
export function MuscleMap({ muscles }: { muscles: string }) {
  const worked = musclesWorked(muscles);
  const [back, setBack] = useState(worked[0].layers[0]?.startsWith('back') ?? false);
  return (
    <div className="grid grid-cols-2 justify-items-center">
      {/* Tapping him is a shortcut; the capsule is the button for keyboards and screen readers. */}
      <div onClick={() => setBack(!back)} className="mb-4 w-[80%] max-w-[140px] cursor-pointer self-start [perspective:900px]">
        <span className={cn(turn(back), 'aspect-[546/1001]')}>
          {(['front', 'back'] as const).map((side) => (
            <span key={side} className={face(side)}>
              <img src={urlOf(`avatar-${side}`)} alt="" className="absolute inset-0 h-full w-full" />
              {worked.map((m) =>
                m.layers
                  .filter((file) => file.startsWith(side))
                  .map((file) => <img key={file} src={urlOf(file)} alt="" className="absolute inset-0 h-full w-full opacity-90" />),
              )}
            </span>
          ))}
        </span>
      </div>
      <div className="flex flex-col gap-4 pb-4 pt-1">
        <ul className="space-y-2 font-semibold">
          {worked.map(({ name }) => (
            <li key={name} className="flex items-baseline gap-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-lime" />
              {name}
            </li>
          ))}
        </ul>
        {/* The capsule names the side you get next. Flip from https://21st.dev/@pedrolunet/components/flip */}
        <button type="button" onClick={() => setBack(!back)} aria-label={back ? 'Show front' : 'Show back'} className="m-auto block w-[88px] py-1 [perspective:400px]">
          <span className={cn(turn(back), 'h-9')}>
            {(['front', 'back'] as const).map((side) => (
              <span key={side} className={cn(face(side), 'capsule flex items-center justify-center overflow-hidden rounded-full text-sm font-semibold', !back && 'capsule-full')}>
                <svg aria-hidden="true" viewBox="0 0 176 52" className="liquid">
                  <path d="M0 8q11-8 22 0t22 0 22 0 22 0 22 0 22 0 22 0 22 0V52H0Z" />
                </svg>
                <span className="relative">{side === 'front' ? 'Back' : 'Front'}</span>
              </span>
            ))}
          </span>
        </button>
      </div>
    </div>
  );
}
