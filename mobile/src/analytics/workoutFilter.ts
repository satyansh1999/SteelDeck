// What a filter means, in one place. No database, no React: the SQL must find the same.
import type { Muscle } from '../data/muscles.ts';

/** In `routineIds`: not started from a routine. */
export const NO_ROUTINE = 'none';

/** Local dates YYYY-MM-DD, both included, null = no limit. Lists: any of them, empty = all. */
export interface WorkoutFilter {
  from: string | null; to: string | null;
  muscles: readonly Muscle[]; routineIds: readonly string[]; exerciseIds: readonly string[];
}
export const NO_FILTER: WorkoutFilter = { from: null, to: null, muscles: [], routineIds: [], exerciseIds: [] };

export interface FilterWorkout { localDate: string; routineId: string | null }
export interface FilterSet { exerciseId: string; primaryMuscle: Muscle; secondaryMuscles: readonly Muscle[] }

/** Dates and routine. */
export function matchesWorkout(filter: WorkoutFilter, workout: FilterWorkout): boolean {
  if (filter.from !== null && workout.localDate < filter.from) return false;
  if (filter.to !== null && workout.localDate > filter.to) return false;
  return filter.routineIds.length === 0 || filter.routineIds.includes(workout.routineId ?? NO_ROUTINE);
}

/** How much a counted set counts: 0 if the exercise or the muscle does not match, 1 without both filters. */
export function setShare(filter: WorkoutFilter, set: FilterSet): 0 | 0.5 | 1 {
  if (filter.exerciseIds.length > 0 && !filter.exerciseIds.includes(set.exerciseId)) return 0;
  if (filter.muscles.length === 0 || filter.muscles.includes(set.primaryMuscle)) return 1;
  return set.secondaryMuscles.some((m) => filter.muscles.includes(m)) ? 0.5 : 0;
}

/** matchesWorkout, and (no muscle and no exercise chosen, or setShare > 0 for one of its counted sets). */
export function findsWorkout(filter: WorkoutFilter, workout: FilterWorkout, counted: readonly FilterSet[]): boolean {
  if (!matchesWorkout(filter, workout)) return false;
  if (filter.muscles.length === 0 && filter.exerciseIds.length === 0) return true;
  return counted.some((set) => setShare(filter, set) > 0);
}
