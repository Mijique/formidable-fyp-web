/** Formidable mark: a dumbbell bar inside a rounded square, in the brand lime. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-label="Formidable">
      <rect width="64" height="64" rx="16" fill="#C6FF3D" />
      <g fill="#0B0C0F">
        <rect x="10" y="22" width="7" height="20" rx="2.5" />
        <rect x="18" y="26" width="5" height="12" rx="2" />
        <rect x="47" y="22" width="7" height="20" rx="2.5" />
        <rect x="41" y="26" width="5" height="12" rx="2" />
        <rect x="23" y="30" width="18" height="4" rx="2" />
      </g>
    </svg>
  );
}
