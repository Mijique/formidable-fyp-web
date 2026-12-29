const dayKey = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Consecutive training days ending today (or yesterday, if today's workout is not done yet). Local time. */
export function streak(timestamps: number[], now = Date.now()): number {
  const days = new Set(timestamps.map(dayKey));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(cursor.getTime()))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

/** 1 = Monday … 7 = Sunday, matching the schedule table. */
export const todayDayOfWeek = (d = new Date()) => ((d.getDay() + 6) % 7) + 1;

/** Date of a weekday in the week that contains `now`, Monday first. Local time. */
export const weekDate = (dayOfWeek: number, now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOfWeek - todayDayOfWeek(now));

export const sameDay = (iso: string, day: Date) => dayKey(new Date(iso).getTime()) === dayKey(day.getTime());

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
