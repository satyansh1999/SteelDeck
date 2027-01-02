import { formatWeight, type Unit } from '../format/format.ts';
import { suggestNext, type DoneSet, type Suggestion } from './strength.ts';

/** The sets of the newest workout that is not the current one. `sets` are oldest first. */
function lastSets(sets: DoneSet[], currentWorkoutId: string): DoneSet[] {
  const last = sets.filter((s) => s.workoutId !== currentWorkoutId).at(-1);
  return last ? sets.filter((s) => s.workoutId === last.workoutId) : [];
}

export function targetFor(sets: DoneSet[], currentWorkoutId: string, repMin: number, repMax: number, stepKg: number): Suggestion | null {
  return suggestNext(lastSets(sets, currentWorkoutId), repMin, repMax, stepKg);
}

export interface TargetText {
  weightKg: number;
  reps: number;
  /** The top weight of last time: "Use" fills the open working sets that had it. */
  lastTopKg: number;
  title: string;
  detail: string;
}

/**
 * The target for today with its two lines. `sets` must come from `targetSets`:
 * the ones of `doneSets` contain drop sets, which would pass for lighter sets.
 */
export function targetText(sets: DoneSet[], currentWorkoutId: string, repMin: number, repMax: number, stepKg: number, unit: Unit): TargetText | null {
  const last = lastSets(sets, currentWorkoutId);
  const next = suggestNext(last, repMin, repMax, stepKg);
  if (!next) return null;
  const lastTopKg = Math.max(...last.map((s) => s.weightKg));
  const atTop = last.filter((s) => s.weightKg === lastTopKg);
  const lighter = last.length - atTop.length;
  const result = (title: string, detail: string): TargetText =>
    ({ weightKg: next.weightKg, reps: next.reps, lastTopKg, title, detail });

  const title = `Try ${formatWeight(next.weightKg, unit)} × ${next.reps}`;
  if (next.reason === 'add_weight') {
    const more = last.some((s) => s.reps > repMax) ? ' or more' : '';
    return result(title, `All sets had ${repMax}${more} ${repMax === 1 && !more ? 'rep' : 'reps'} last time`);
  }
  if (next.reason === 'repeat') return result(title, `Last time a set had fewer than ${repMin}`);
  // suggestNext calls this "add_rep" too, but every set with the top weight is already at repMax.
  if (atTop.every((s) => s.reps >= repMax)) {
    return result(`${title} in every set`, `${lighter === 1 ? 'One set was' : 'Some sets were'} lighter last time`);
  }
  return result(title, 'One rep more than your weakest set');
}
