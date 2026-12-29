import { Dumbbell } from 'lucide-react';
import { cn } from './ui';

/* Stick figures on a 48 x 48 grid. The lime part is the limb the coach watches. */
interface Figure {
  head: [number, number];
  body: string;
  /** Bench, seat or pole. */
  gear?: string;
  limb: string;
  /** Dumbbells and barbells seen from the end. */
  weights?: [number, number][];
  /** Dumbbells seen from the side. */
  bars?: string;
}

const FIGURES: Record<string, Figure> = {
  flat_db_press: { head: [9, 25], body: 'M17 27H31L39 27V41', gear: 'M7 33H33M12 33V41M28 33V41', limb: 'M18 27L23 19L19 11', weights: [[19, 9]] },
  incline_db_press: { head: [12, 15], body: 'M16 21L27 33H38V42', gear: 'M9 22L22 37H31M24 37V42', limb: 'M17 22L25 18L23 9', weights: [[23, 8]] },
  decline_db_press: { head: [8, 32], body: 'M15 30L29 23L38 20L41 31', gear: 'M9 39L33 28M13 38V42M31 29V42', limb: 'M16 29L22 21L18 13', weights: [[18, 11]] },
  db_shoulder_press: { head: [24, 14], body: 'M17 22H31M24 22V33M17 43L19 33H29L31 43', limb: 'M17 22L9 20L11 10M31 22L39 20L37 10', bars: 'M6 8H16M32 8H42' },
  overhead_extension: { head: [17, 15], body: 'M22 22V33M17 44L22 33L27 44', limb: 'M22 22L27 9L36 16', weights: [[38, 18]] },
  lean_away_lateral_raise: { head: [24, 9], body: 'M25 17L20 31L13 43M20 31L24 43M25 17L9 21', gear: 'M8 6V43', limb: 'M25 17L41 16', bars: 'M42 11V21' },
  db_bicep_curl: { head: [20, 9], body: 'M20 16V31M15 44L20 31L25 44', limb: 'M20 17L21 28L32 22', weights: [[34, 20]] },
  back_squat: { head: [24, 8], body: 'M24 17V29M15 17H33', gear: 'M4 17H44', limb: 'M24 29L12 31L16 43M24 29L36 31L32 43', bars: 'M8 11V23M40 11V23' },
  barbell_row: { head: [37, 13], body: 'M32 17L16 23L21 32L16 43', limb: 'M31 18L26 27L33 33', weights: [[33, 35]] },
  rear_delt_row: { head: [11, 13], body: 'M16 18L31 30L42 41', gear: 'M14 25L31 38V43M14 25V43', limb: 'M18 20L27 14L22 7', weights: [[21, 6]] },
  lat_pulldown: { head: [24, 18], body: 'M17 25H31M24 25V36M14 44L18 36H30L34 44', gear: 'M4 8H44M24 2V8', limb: 'M17 25L9 19L11 8M31 25L39 19L37 8' },
  reverse_grip_pulldown: { head: [17, 13], body: 'M17 20V34H30V44', gear: 'M10 39H24M35 2V12M30 12H41', limb: 'M17 21L27 23L35 13' },
  leg_extension: { head: [14, 8], body: 'M14 15V28', gear: 'M7 13V33H24M15 33V44', limb: 'M14 28H27L41 24', weights: [[41, 20]] },
  leg_press: { head: [8, 21], body: 'M12 25L20 36', gear: 'M5 28L17 41M30 6L43 19', limb: 'M20 36L23 22L36 13' },
  lying_leg_curl: { head: [6, 23], body: 'M11 26H26', gear: 'M9 32H30M14 32V43M26 32V43', limb: 'M26 26L39 27L35 13', weights: [[31, 12]] },
};

/** Drawing of one exercise, or a dumbbell for an exercise without one. */
export function ExerciseIcon({ exerciseId, className }: { exerciseId: string; className?: string }) {
  const f = FIGURES[exerciseId];
  if (!f) return <Dumbbell aria-hidden="true" className={cn('h-6 w-6', className)} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={cn('h-11 w-11', className)} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {f.gear && <path d={f.gear} stroke="#5b6270" strokeWidth="2.5" />}
      <path d={f.body} stroke="var(--color-muted)" strokeWidth="4" />
      <circle cx={f.head[0]} cy={f.head[1]} r="4" fill="var(--color-muted)" />
      <path d={f.limb} stroke="var(--color-lime)" strokeWidth="3.5" />
      {f.weights?.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="4.5" fill="var(--color-ink)" />)}
      {f.bars && <path d={f.bars} stroke="var(--color-ink)" strokeWidth="5" />}
    </svg>
  );
}
