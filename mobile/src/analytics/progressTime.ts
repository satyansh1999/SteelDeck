// The time of the analysis: which weeks or months it has, and how they are called.
import { formatDay, formatMonth, shortDay } from '../format/date.ts';
import { addDays, weekStart } from './strength.ts';

export type ProgressTime = '4w' | '3m' | '6m' | '12m' | 'all';

/** The chips, in their order. */
export const PROGRESS_TIMES: readonly { value: ProgressTime; label: string }[] = [
  { value: '4w', label: '4 weeks' },
  { value: '3m', label: '3 months' },
  { value: '6m', label: '6 months' },
  { value: '12m', label: '12 months' },
  { value: 'all', label: 'All' },
];
export const FIRST_TIME: ProgressTime = '3m';

/** The setting `progress_time`. Missing or unknown: as at the first start. */
export function readTime(stored: string | null): ProgressTime {
  return PROGRESS_TIMES.find((t) => t.value === stored)?.value ?? FIRST_TIME;
}

/** averaged: over, and not before the bucket of the first finished workout. */
export interface Bucket { kind: 'week' | 'month'; from: string; to: string; running: boolean; averaged: boolean }
export interface DayRange { from: string; to: string }

const WEEKS = { '4w': 4, '3m': 13 } as const;
const MONTHS = { '6m': 6, '12m': 12 } as const;
const MOST_MONTHS = 36;

/** Months since the year 0, so that they can be counted. */
const monthNumber = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const monthFirst = (n: number) => `${String(Math.floor(n / 12)).padStart(4, '0')}-${String((n % 12) + 1).padStart(2, '0')}-01`;

/** Kind and first day for a time that does not depend on the first workout. */
function fixedStart(time: Exclude<ProgressTime, 'all'>, today: string): { kind: Bucket['kind']; from: string } {
  if (time === '4w' || time === '3m') return { kind: 'week', from: addDays(weekStart(today), -7 * (WEEKS[time] - 1)) };
  return { kind: 'month', from: monthFirst(monthNumber(today) - MONTHS[time] + 1) };
}

function startOf(time: ProgressTime, today: string, first: string): { kind: Bucket['kind']; from: string } {
  if (time !== 'all') return fixedStart(time, today);
  // A first workout after today (the phone's date was wrong) still leaves the running week.
  const from = first > today ? today : first;
  if (from >= fixedStart('3m', today).from) return { kind: 'week', from: weekStart(from) };
  return { kind: 'month', from: monthFirst(Math.max(monthNumber(from), monthNumber(today) - MOST_MONTHS + 1)) };
}

/** The day after the bucket that starts on `from`. */
const nextStart = (kind: Bucket['kind'], from: string) => (kind === 'week' ? addDays(from, 7) : monthFirst(monthNumber(from) + 1));

/** Oldest first, the running one last. first: day of the first finished workout in the app. */
export function bucketsOf(time: ProgressTime, today: string, first: string): Bucket[] {
  const start = startOf(time, today, first);
  const { kind } = start;
  const buckets: Bucket[] = [];
  for (let from = start.from; from <= today;) {
    const next = nextStart(kind, from);
    const running = next > today;
    // `next > first`: the first workout is in this bucket or in an earlier one.
    buckets.push({ kind, from, to: addDays(next, -1), running, averaged: !running && next > first });
    from = next;
  }
  return buckets;
}

/** From the first to the last day of the time. */
export function rangeOf(time: ProgressTime, today: string, first: string): DayRange {
  const buckets = bucketsOf(time, today, first);
  return { from: buckets[0].from, to: buckets[buckets.length - 1].to };
}

/** The same days for the list in History, where "All" is no limit. */
export function historyRange(time: ProgressTime, today: string): { from: string | null; to: string | null } {
  // The other times do not look at the first workout.
  return time === 'all' ? { from: null, to: null } : rangeOf(time, today, today);
}

/** The chip whose days these are in History. null: other days, such as those from "See workouts". */
export function historyTimeOf(from: string | null, to: string | null, today: string): ProgressTime | null {
  return PROGRESS_TIMES.find(({ value }) => {
    const range = historyRange(value, today);
    return range.from === from && range.to === to;
  })?.value ?? null;
}

/** "3 months"; "Latest 36 months" if "All" had to leave out older ones. */
export function timeText(time: ProgressTime, today: string, first: string): string {
  if (time === 'all' && rangeOf(time, today, first).from > first) return `Latest ${MOST_MONTHS} months`;
  return PROGRESS_TIMES.find((t) => t.value === time)?.label ?? '';
}

/** "Week of 14 Dec 2026", "December 2026", "This week so far", "This month so far". */
export function bucketTitle({ kind, from, running }: Pick<Bucket, 'kind' | 'from' | 'running'>): string {
  if (running) return `This ${kind} so far`;
  // formatDay starts with the name of the day, which is always Monday here.
  if (kind === 'week') return `Week of ${formatDay(from).replace(/^\w+, /, '')}`;
  return formatMonth(Number(from.slice(0, 4)), Number(from.slice(5, 7)));
}

/** Below a bar: "14 Dec" for a week, "Dec" for a month. */
export function bucketLabel({ kind, from }: Pick<Bucket, 'kind' | 'from'>): string {
  return kind === 'week' ? shortDay(from) : shortDay(from).replace(/^\d+ /, '');
}
