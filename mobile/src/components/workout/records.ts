import { shownRecords } from '@/analytics/records';
import { e1rm, type DoneSet } from '@/analytics/strength';
import type { Tracking } from '@/data/muscles';
import type { WorkoutSet } from '@/repo/workoutRepo';

/** Ticked and not a warm-up: only these sets count. */
export const isCounted = (set: WorkoutSet) => set.completedAt !== null && set.setType !== 'warmup';

/**
 * Leaves out the sets that neither broke a record nor changed what a later set has to beat.
 * `shownRecords` says exactly the same for the others, but it compares every set with all before
 * it: far too slow for the thousands of sets of some years. `sets` are oldest first.
 */
export function relevantSets(sets: DoneSet[]): DoneSet[] {
  const mostReps = new Map<number, number>();
  let bestEstimate = 0;
  return sets.filter(({ weightKg, reps }) => {
    const estimate = e1rm(weightKg, reps) ?? 0;
    const before = mostReps.get(weightKg);
    const moreReps = before === undefined || reps > before;
    if (moreReps) mostReps.set(weightKg, reps);
    const better = estimate > bestEstimate;
    if (better) bestEstimate = estimate;
    return moreReps || better;
  });
}

/** The ids of the sets that broke a record. `earlier` are the relevant sets of the workouts before. */
export function recordSetIds(earlier: DoneSet[], sets: WorkoutSet[], workoutId: string, tracking: Tracking): Set<string> {
  const ids = new Set<string>();
  // Without a workout before, everything is only a start.
  if (earlier.length === 0) return ids;
  const counted = sets.filter(isCounted);
  const now = counted.map((s): DoneSet => ({
    weightKg: s.weightKg ?? 0, reps: s.reps ?? 0, durationS: s.durationS ?? 0,
    localDate: '', workoutId, completedAt: s.completedAt ?? 0,
  }));
  const events = shownRecords([...earlier, ...now], tracking).filter((e) => e.workoutId === workoutId);
  // Each event once and in order, so that only the first of two equal sets gets the trophy.
  let next = 0;
  now.forEach((set, i) => {
    const event = events[next];
    if (!event || event.weightKg !== set.weightKg || event.reps !== set.reps) return;
    ids.add(counted[i].id);
    next += 1;
  });
  return ids;
}
