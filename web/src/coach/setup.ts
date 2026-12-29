import type { CameraPosition } from '@/ai/types';

/** What the setup, countdown and "no reps" texts say for one kind of exercise. */
export interface CoachSetup {
  cameras: { value: CameraPosition; label: string; hint: string }[];
  /** True when the user must say which arm holds the dumbbell. */
  oneArm: boolean;
  /** True when the coach watches the legs. */
  legs?: boolean;
  /** Heading above the weight, when it is not one weight per dumbbell. */
  weightLabel?: string;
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
  startCue: 'Start when your arms are almost straight.',
  startCheck: 'You start each set with your arms almost straight.',
};

const PULLDOWN: CoachSetup = {
  cameras: [
    { value: 'A_SIDE', label: 'Beside you', hint: 'About 2 m away, at chest height. Leave space above your head for your arms.' },
    { value: 'B_FOOT_END', label: 'Behind you', hint: 'About 2 m away, at chest height. Leave space above your head for your arms.' },
  ],
  oneArm: false,
  weightLabel: 'Weight on the machine',
  startCue: 'Start with your arms up, almost straight.',
  startCheck: 'You start each set with your arms up, almost straight.',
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
  db_bicep_curl: {
    cameras: [
      { value: 'A_SIDE', label: 'Beside you', hint: 'About 2 m away, at chest height. The coach follows the arm nearest the phone.' },
      { value: 'B_FOOT_END', label: 'In front of you', hint: 'About 2 m away, at chest height. Curl both arms together.' },
    ],
    oneArm: false,
    startCue: 'Start with your arms hanging straight.',
    startCheck: 'You start each set with your arms hanging straight.',
  },
  back_squat: {
    cameras: [{ value: 'A_SIDE', label: 'Beside you', hint: 'About 3 m away, at hip height. Your whole body must be in view, from head to feet.' }],
    oneArm: false,
    legs: true,
    weightLabel: 'Total weight on your back',
    startCue: 'Start when you are standing with the bar on your back.',
    startCheck: 'You stand up fully before the first rep and between reps.',
    note: 'Stand up fully between reps, or two reps can count as one.',
  },
  barbell_row: {
    cameras: [{ value: 'A_SIDE', label: 'Beside you', hint: 'About 2 m away, at hip height. Your arm must not be hidden behind the plates.' }],
    oneArm: false,
    weightLabel: 'Total weight on the bar',
    startCue: 'Start bent over, with your arms hanging straight.',
    startCheck: 'You start each set bent over, with your arms hanging straight.',
  },
  rear_delt_row: {
    cameras: [{ value: 'A_SIDE', label: 'Beside the bench', hint: 'About 2 m away, at bench height. Your whole arm must be in view.' }],
    oneArm: false,
    startCue: 'Start with your arms hanging straight.',
    startCheck: 'You start each set with your arms hanging straight.',
  },
  lat_pulldown: PULLDOWN,
  reverse_grip_pulldown: PULLDOWN,
  leg_extension: {
    cameras: [{ value: 'A_SIDE', label: 'Beside the machine', hint: 'About 3 m away, at knee height. Your whole body, from head to feet, must be in view.' }],
    oneArm: false,
    legs: true,
    weightLabel: 'Weight on the machine',
    startCue: 'Start with your knees bent.',
    startCheck: 'You start each set with your knees bent and your feet down.',
  },
  leg_press: {
    cameras: [{ value: 'A_SIDE', label: 'Beside the machine', hint: 'About 3 m away, at seat height. Your whole body, from head to feet, must be in view.' }],
    oneArm: false,
    legs: true,
    weightLabel: 'Total weight on the machine',
    startCue: 'Start with your legs almost straight.',
    startCheck: 'You start each set with your legs almost straight.',
  },
  lying_leg_curl: {
    cameras: [{ value: 'A_SIDE', label: 'Beside the machine', hint: 'About 3 m away, at bench height. Your whole body, from head to feet, must be in view.' }],
    oneArm: false,
    legs: true,
    weightLabel: 'Weight on the machine',
    startCue: 'Start with your legs straight.',
    startCheck: 'You start each set with your legs straight.',
  },
};

export const setupOf = (exerciseId: string): CoachSetup => OTHERS[exerciseId] ?? BENCH;
export const isBench = (exerciseId: string) => !(exerciseId in OTHERS);
