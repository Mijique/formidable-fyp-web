import type { CameraPosition } from '@/ai/types';

/** What the setup, countdown and "no reps" texts say for one kind of exercise. */
export interface CoachSetup {
  cameras: { value: CameraPosition; label: string; hint: string }[];
  /** True when the user must say which arm holds the dumbbell. */
  oneArm: boolean;
  startCue: string;
  startCheck: string;
  note?: string;
}

const BENCH: CoachSetup = {
  cameras: [
    { value: 'A_SIDE', label: 'Beside the bench', hint: 'About 2 m away, at bench height. Also checks your elbows and bench angle.' },
    { value: 'B_FOOT_END', label: 'At the foot end', hint: 'Raised above your knees, facing your chest. Checks both arms.' },
  ],
  oneArm: false,
  startCue: 'Start when your arms are straight.',
  startCheck: 'You start each set with your arms fully straight.',
};

const OTHERS: Record<string, CoachSetup> = {
  db_shoulder_press: {
    ...BENCH,
    cameras: [
      { value: 'B_FOOT_END', label: 'In front of you', hint: 'About 2 m away, at chest height. Leave space above your head for your arms.' },
      { value: 'A_SIDE', label: 'Beside you', hint: 'About 2 m away, at chest height. Leave space above your head for your arms.' },
    ],
  },
  overhead_extension: {
    ...BENCH,
    cameras: [{ value: 'A_SIDE', label: 'Beside the bench', hint: 'About 2 m away, at bench height. From the front your head hides your hands.' }],
    note: 'Early version: the rep count can be off by one.',
  },
  lean_away_lateral_raise: {
    cameras: [{ value: 'B_FOOT_END', label: 'In front of you', hint: 'About 2 m away. Your whole body and your raised arm must be in view.' }],
    oneArm: true,
    startCue: 'Start with your arm down.',
    startCheck: 'You start each set with your arm hanging down.',
  },
};

export const setupOf = (exerciseId: string): CoachSetup => OTHERS[exerciseId] ?? BENCH;
export const isBench = (exerciseId: string) => !(exerciseId in OTHERS);
