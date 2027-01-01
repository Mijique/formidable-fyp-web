/** Body mass index. Null until the numbers are inside the range that Profile can save. */
export function bmiOf(heightCm: number | null, weightKg: number | null) {
  if (heightCm == null || weightKg == null || heightCm < 50 || heightCm > 260 || weightKg < 20 || weightKg > 400) return null;
  return Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10;
}

/** Where Normal, Overweight and Obesity begin. */
type Limits = readonly [normal: number, overweight: number, obesity: number];

/**
 * Adults: one range for every age and gender, as used in Malaysia.
 * Source: Clinical Practice Guidelines, Management of Obesity, 2nd edition (2023), Ministry of Health Malaysia.
 */
const ADULT: Limits = [18.5, 23, 27.5];

/**
 * Under 18: -2 SD, +1 SD and +2 SD of BMI-for-age.
 * Source: https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators/bmi-for-age
 * shortcut: the middle of each year of age, use months if Profile ever asks for a birth date
 */
const TEEN: Record<'MALE' | 'FEMALE', Record<number, Limits>> = {
  MALE: { 13: [15.2, 21.3, 25.3], 14: [15.7, 22.2, 26.5], 15: [16.3, 23.1, 27.4], 16: [16.7, 23.9, 28.3], 17: [17.1, 24.6, 29] },
  FEMALE: { 13: [15.2, 22.3, 26.8], 14: [15.7, 23.1, 27.8], 15: [16, 23.8, 28.6], 16: [16.3, 24.3, 29.1], 17: [16.4, 24.6, 29.4] },
};

/** Null when a teenager has not chosen a gender. */
export function bmiLimits(age: number | null, gender: 'MALE' | 'FEMALE' | null) {
  return age == null || age >= 18 ? ADULT : gender && TEEN[gender][age];
}

/** Give it the rounded number, so the number and the status always match on screen. Null when there are no limits. */
export function bmiStatus(bmi: number, age: number | null, gender: 'MALE' | 'FEMALE' | null) {
  const limits = bmiLimits(age, gender);
  if (!limits) return null;
  return bmi < limits[0] ? 'Underweight' : bmi < limits[1] ? 'Normal' : bmi < limits[2] ? 'Overweight' : 'Obesity';
}
