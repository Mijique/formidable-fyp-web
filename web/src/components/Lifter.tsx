import { cn } from './ui';

/** Side view of a flat dumbbell bench press. The coloured arm is the part the coach watches. */
export function Lifter({ up = false, label, className }: { up?: boolean; label: string; className?: string }) {
  const elbow = up ? [118, 76] : [142, 130];
  const wrist = up ? [122, 34] : [134, 80];
  return (
    <svg role="img" aria-label={label} viewBox="20 6 280 206" className={cn('block w-full', className)} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M56 148H236M84 150V204M212 150V204" stroke="#6B7280" strokeWidth="8" />
      <circle cx="68" cy="122" r="17" fill="#3A404C" />
      <path d="M108 126H208" stroke="#3A404C" strokeWidth="30" />
      <path d="M212 126L262 122L268 200H284" stroke="#3A404C" strokeWidth="17" />
      <g stroke="var(--color-lime)">
        {!up && <path d="M116 118L118 76L122 34" strokeWidth="3" strokeDasharray="2 8" />}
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

/** Top view of the bench with the phone beside it or at the foot end. */
export function PhonePlacement({ side }: { side: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 150 92" className="block w-full" fill="none">
      <rect x="34" y="18" width="78" height="22" rx="8" fill="#2E333D" />
      <circle cx="46" cy="29" r="8" fill="#6B7280" />
      <path d="M58 29H100" stroke="#6B7280" strokeWidth="10" strokeLinecap="round" />
      <path d={side ? 'M75 74L44 46M75 74L106 46' : 'M136 29L108 12M136 29L108 46'} stroke="var(--color-lime)" strokeWidth="2" strokeDasharray="3 5" />
      {side ? <rect x="63" y="74" width="24" height="9" rx="3" fill="var(--color-lime)" /> : <rect x="133" y="17" width="9" height="24" rx="3" fill="var(--color-lime)" />}
    </svg>
  );
}
