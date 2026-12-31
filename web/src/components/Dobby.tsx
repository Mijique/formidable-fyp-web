import picture from '@/assets/dobby.webp';
import { cn } from './ui';

/** The face of the assistant: a small robot with dumbbell plates for ears. */
export function Dobby({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn('shrink-0', className)}>
      <g>
        <rect x="1" y="26" width="5" height="16" rx="2.5" fill="var(--color-muted)" />
        <rect x="58" y="26" width="5" height="16" rx="2.5" fill="var(--color-muted)" />
        <rect x="6" y="20" width="7" height="28" rx="3.5" fill="var(--color-lime)" />
        <rect x="51" y="20" width="7" height="28" rx="3.5" fill="var(--color-lime)" />
      </g>
      <rect x="12" y="13" width="40" height="42" rx="15" fill="var(--color-ink)" />
      <rect x="17" y="21" width="30" height="24" rx="11" fill="var(--color-bg)" />
      <g className="dobby-eyes" fill="var(--color-lime)">
        <rect x="24" y="27" width="5" height="8" rx="2.5" />
        <rect x="35" y="27" width="5" height="8" rx="2.5" />
      </g>
      <path d="M28 39q4 3 8 0" fill="none" stroke="var(--color-lime)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** A picture of the 3D Dobby, for where the moving one cannot run. */
export const DobbyStill = ({ className }: { className?: string }) => <img src={picture} alt="" className={cn('shrink-0 object-contain', className)} />;
