import type { Frequency } from './settings.ts';

/**
 * Counts in days of the phone's calendar, not in hours. Otherwise a daily backup would be left out
 * whenever it is looked at a minute earlier than the day before.
 */
export function isDue(frequency: Frequency, lastAt: number | null, now: number): boolean {
  if (lastAt === null) return true;
  const last = new Date(lastAt);
  const [year, month, day] = [last.getFullYear(), last.getMonth(), last.getDate()];
  const today = new Date(now).setHours(0, 0, 0, 0);
  // In the future: the clock was changed, and waiting for that day could take years.
  if (new Date(year, month, day).getTime() > today) return true;
  // 31 January and one month is the last day of February. Day 0 is the last one of the month before.
  const daysInNext = new Date(year, month + 2, 0).getDate();
  const next = {
    daily: () => new Date(year, month, day + 1),
    weekly: () => new Date(year, month, day + 7),
    monthly: () => new Date(year, month + 1, Math.min(day, daysInNext)),
  }[frequency]();
  return today >= next.getTime();
}
