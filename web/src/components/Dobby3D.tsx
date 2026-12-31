import { useEffect, useRef, useState } from 'react';
import { startDobby, type Mood } from '@/lib/dobbyModel';
import { DobbyStill } from './Dobby';
import { cn } from './ui';

/** Dobby in 3D. A picture of him takes over when the phone cannot show 3D. */
export default function Dobby3D({ mood = 'normal', className }: { mood?: Mood; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const dobby = useRef<ReturnType<typeof startDobby>>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    if (flat) return;
    try {
      dobby.current = startDobby(box.current!, matchMedia('(prefers-reduced-motion: reduce)').matches, () => setFlat(true));
      return dobby.current.stop;
    } catch (e) {
      console.warn('Dobby stays a picture:', e);
      setFlat(true);
    }
  }, [flat]);

  // On its own, so that a new mood changes his face without starting him again.
  useEffect(() => dobby.current?.setMood(mood), [mood]);

  return flat ? <DobbyStill className={className} /> : <div ref={box} aria-hidden="true" className={cn('shrink-0', className)} />;
}
