import { addDays } from './strength.ts';

/** When a routine was last done: startedAt orders them, localDate is what is shown. */
export interface LastDone { localDate: string; startedAt: number }

/** The routine whose turn it is: one never done first, in the order of the list, else the one done the longest ago. */
export function nextUp<T extends { id: string }>(routines: T[], done: Map<string, LastDone>): T | null {
  const time = (r: T) => done.get(r.id)?.startedAt ?? -Infinity;
  return routines.reduce<T | null>((best, r) => (best === null || time(r) < time(best) ? r : best), null);
}

/** "Last done 5 days ago". undefined: never. */
export function lastDoneText(localDate: string | undefined, today: string): string {
  if (localDate === undefined) return 'Not done yet';
  if (localDate >= today) return 'Last done today';
  if (localDate === addDays(today, -1)) return 'Last done yesterday';
  return `Last done ${daysBetween(localDate, today)} days ago`;
}

/** Whole calendar days. In UTC, where every day has 24 hours. */
export function daysBetween(from: string, to: string): number {
  const day = (date: string) => {
    const [y, m, d] = date.split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86_400_000;
  };
  return Math.round(day(to) - day(from));
}
