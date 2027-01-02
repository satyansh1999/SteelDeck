// The counted sets of the time, added up once for all sections that only need sums.
import type { AnalysisExercise, Context } from './data.ts';

/** Every set with its share of the filter: 1, or 0.5 if only a secondary muscle was chosen. */
export interface Tally {
  /** Sets of each week or month. */
  byBucket: number[];
  /** Only exercises with a set that matches. */
  byExercise: Map<AnalysisExercise, number>;
  /** 1 to 5 reps, 6 to 12, 13 and more. */
  ranges: [heavy: number, medium: number, light: number];
  /** Held for a time, or saved with 0 reps. */
  withoutReps: number;
}

export function tallyOf({ byBucket: found, shareOf }: Context): Tally {
  const tally: Tally = { byBucket: [], byExercise: new Map(), ranges: [0, 0, 0], withoutReps: 0 };
  for (const workouts of found) {
    let sets = 0;
    for (const { exercise, reps } of workouts.flatMap((w) => w.sets)) {
      const share = shareOf(exercise);
      if (share === 0) continue;
      sets += share;
      tally.byExercise.set(exercise, (tally.byExercise.get(exercise) ?? 0) + share);
      if (exercise.tracking === 'duration' || reps < 1) tally.withoutReps += share;
      else tally.ranges[reps >= 13 ? 2 : reps >= 6 ? 1 : 0] += share;
    }
    tally.byBucket.push(sets);
  }
  return tally;
}
