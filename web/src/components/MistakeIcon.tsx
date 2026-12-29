import { ArrowDownToLine, ArrowUpToLine, MoveHorizontal, MoveVertical, Ruler, Timer, TriangleAlert, TriangleRight, type LucideIcon } from 'lucide-react';

/* One picture per kind of fix: go lower, go higher, slow down, elbow position, bench angle. */
const ICONS: Record<string, LucideIcon> = {
  SHALLOW_DEPTH: ArrowDownToLine,
  SHALLOW_SQUAT: ArrowDownToLine,
  ARMS_NOT_STRAIGHT: ArrowDownToLine,
  NO_LOCKOUT: ArrowUpToLine,
  LOW_RAISE: ArrowUpToLine,
  LOW_CURL: ArrowUpToLine,
  FAST_ECCENTRIC: Timer,
  SHORT_PULL: MoveVertical,
  LEGS_NOT_STRAIGHT: MoveHorizontal,
  SHALLOW_LEG_PRESS: ArrowDownToLine,
  SHORT_LEG_CURL: ArrowUpToLine,
  ELBOW_FLARE: MoveHorizontal,
  ELBOW_FORWARD: MoveHorizontal,
  BENT_ELBOW: Ruler,
  WRONG_BENCH_ANGLE: TriangleRight,
};

export function MistakeIcon({ code, className }: { code: string; className?: string }) {
  const Icon = ICONS[code] ?? TriangleAlert;
  return <Icon aria-hidden="true" className={className} />;
}
