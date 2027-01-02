import { historyRange, PROGRESS_TIMES, type ProgressTime } from '@/analytics/progressTime';
import type { WorkoutFilter } from '@/analytics/workoutFilter';

/** The time whose days the filter has. null: other days, such as one week that was opened from Progress. */
export function timeOf({ from, to }: WorkoutFilter, today: string): ProgressTime | null {
  const same = PROGRESS_TIMES.find(({ value }) => {
    const range = historyRange(value, today);
    return range.from === from && range.to === to;
  });
  return same?.value ?? null;
}

/** "4 weeks" chosen on Sunday must still be four weeks on Monday. Other days stay as they are. */
export function moveTime(filter: WorkoutFilter, chosenOn: string, today: string): WorkoutFilter {
  const time = timeOf(filter, chosenOn);
  return time === null || time === 'all' ? filter : { ...filter, ...historyRange(time, today) };
}

/** Whether anything is limited at all. */
export function hasFilter({ from, to, muscles, routineIds, exerciseIds }: WorkoutFilter): boolean {
  return from !== null || to !== null || muscles.length + routineIds.length + exerciseIds.length > 0;
}
