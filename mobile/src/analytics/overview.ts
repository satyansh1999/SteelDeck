import { addDays, weekStart } from './strength.ts';

export interface WeekCompare { thisWeek: number; average: number; percent: number | null }

/** values: one entry per finished workout. Average of the 4 full weeks before the week of today; empty weeks count as 0. percent is null when the average is 0. */
export function compareWeek(values: { localDate: string; value: number }[], today: string): WeekCompare {
  const monday = weekStart(today);
  const sum = (from: string, before: string) =>
    values.reduce((n, v) => (v.localDate >= from && v.localDate < before ? n + v.value : n), 0);
  const thisWeek = sum(monday, addDays(monday, 7));
  const average = sum(addDays(monday, -28), monday) / 4;
  // "|| 0" turns the -0 of a tiny loss into 0.
  const percent = average === 0 ? null : Math.round((thisWeek / average - 1) * 100) || 0;
  return { thisWeek, average, percent };
}
