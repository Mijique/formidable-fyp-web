import { cn } from './ui';

/** Side view of a flat dumbbell bench press. The coloured arm is the part the coach watches. */
export function Lifter({ label, className }: { label: string; className?: string }) {
  const elbow = [142, 130];
  const wrist = [134, 80];
  return (
    <svg role="img" aria-label={label} viewBox="20 6 280 206" className={cn('block w-full', className)} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M56 148H236M84 150V204M212 150V204" stroke="#6B7280" strokeWidth="8" />
      <circle cx="68" cy="122" r="17" fill="#3A404C" />
      <path d="M108 126H208" stroke="#3A404C" strokeWidth="30" />
      <path d="M212 126L262 122L268 200H284" stroke="#3A404C" strokeWidth="17" />
      <g stroke="var(--color-lime)">
        <path d="M116 118L118 76L122 34" strokeWidth="3" strokeDasharray="2 8" />
        <path d={`M116 118L${elbow.join(' ')}L${wrist.join(' ')}`} strokeWidth="9" />
      </g>
      <circle cx={wrist[0]} cy={wrist[1] - 6} r="19" fill="#6B7280" />
      <circle cx={wrist[0]} cy={wrist[1] - 6} r="6" fill="#3A404C" />
      <g fill="var(--color-bg)" stroke="var(--color-lime)" strokeWidth="4">
        <circle cx="116" cy="118" r="7" />
        <circle cx={elbow[0]} cy={elbow[1]} r="7" />
      </g>
    </svg>
  );
}
