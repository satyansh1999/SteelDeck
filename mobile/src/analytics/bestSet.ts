import type { Tracking } from '../data/muscles.ts';
import { formatDuration, formatWeight, type Unit } from '../format/format.ts';
import { e1rm, MAX_REPS_FOR_E1RM } from './strength.ts';

export interface SetValues { weightKg: number | null; reps: number | null; durationS: number | null }

/** What makes a set better, the most important number first. */
function score(set: SetValues, tracking: Tracking): number[] {
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  if (tracking === 'duration') return [set.durationS ?? 0];
  if (tracking === 'bodyweight_reps') return [weight, reps];
  // No estimate above 12 reps, so a longer set counts like one of 12.
  return [e1rm(weight, Math.min(reps, MAX_REPS_FOR_E1RM)) ?? 0, weight, reps];
}

/** The best of the sets, the first one of equals. Pass counted sets only. */
export function bestSet<T extends SetValues>(sets: T[], tracking: Tracking): T | null {
  let best: T | null = null;
  for (const set of sets) {
    if (best === null) { best = set; continue; }
    const mine = score(set, tracking);
    const other = score(best, tracking);
    const i = mine.findIndex((value, k) => value !== other[k]);
    if (i >= 0 && mine[i] > other[i]) best = set;
  }
  return best;
}

/** "62.5 kg × 8", "+5 kg × 8", "10 reps", "1:15" */
export function setText(set: SetValues, tracking: Tracking, unit: Unit): string {
  if (tracking === 'duration') return formatDuration(set.durationS ?? 0);
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  if (weight === 0) return reps === 1 ? '1 rep' : `${reps} reps`;
  const plus = tracking === 'bodyweight_reps' && weight > 0 ? '+' : '';
  return `${plus}${formatWeight(weight, unit)} × ${reps}`;
}
