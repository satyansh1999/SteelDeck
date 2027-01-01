import { addDays, weekStart } from './strength.ts';

/** Workouts per week, from the week of `from` to the week of `to`; empty weeks are 0. */
export function perWeek(dates: string[], from: string, to: string): { week: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(weekStart(d), (counts.get(weekStart(d)) ?? 0) + 1);
  const result = [];
  for (let w = weekStart(from); w <= to; w = addDays(w, 7)) result.push({ week: w, count: counts.get(w) ?? 0 });
  return result;
}

/**
 * Weeks in a row with at least `goal` workouts. The current week counts once
 * the goal is reached, and never breaks the streak before it is over.
 */
export function weekStreak(dates: string[], goal: number, today: string): number {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(weekStart(d), (counts.get(weekStart(d)) ?? 0) + 1);
  const reached = (w: string) => (counts.get(w) ?? 0) >= goal;
  let week = weekStart(today);
  let streak = reached(week) ? 1 : 0;
  for (week = addDays(week, -7); reached(week); week = addDays(week, -7)) streak++;
  return streak;
}
