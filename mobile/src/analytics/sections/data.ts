// What all sections are calculated from: read once, then only looked at.
import { MUSCLES, type Muscle, type Tracking } from '../../data/muscles.ts';
import { bucketsOf, type Bucket } from '../progressTime.ts';
import { findsWorkout, setShare, type FilterSet, type FilterWorkout, type WorkoutFilter } from '../workoutFilter.ts';
import type { AnalysisInput, AnalysisSettings } from './types.ts';

export interface AnalysisExercise extends FilterSet { name: string; tracking: Tracking }
export interface AnalysisSet { exercise: AnalysisExercise; weightKg: number; reps: number; durationS: number }
/** A finished workout with its counted sets, in their order. lengthMs: from start to end as stored, so it can be 0, less, or days. */
export interface AnalysisWorkout extends FilterWorkout { id: string; lengthMs: number; sets: AnalysisSet[] }
/** workouts: oldest first. first: day of the first one, null without any. */
export interface AnalysisData { workouts: AnalysisWorkout[]; first: string | null }

export interface Context extends AnalysisInput, AnalysisSettings {
  data: AnalysisData;
  first: string;
  buckets: Bucket[];
  kind: Bucket['kind'];
  from: string;
  to: string;
  /** The workouts that time and filter find, all of them and by bucket. */
  found: AnalysisWorkout[];
  byBucket: AnalysisWorkout[][];
  /** How much a set of this exercise counts with the filter. */
  shareOf: (exercise: AnalysisExercise) => number;
  /** Sets of each muscle, as if it alone were chosen. Only the muscles that are offered. */
  muscleSets: (workouts: AnalysisWorkout[]) => Map<Muscle, number>;
  /** All, or those of the muscle filter, in the order of MUSCLES. */
  muscles: readonly Muscle[];
}

/** null without a finished workout. */
export function contextOf(data: AnalysisData, input: AnalysisInput, settings: AnalysisSettings): Context | null {
  if (data.first === null) return null;
  const buckets = bucketsOf(input.time, input.today, data.first);
  const { kind, from } = buckets[0];
  const { to } = buckets[buckets.length - 1];
  const dated = { ...input.filter, from, to };
  const found = data.workouts.filter((w) => findsWorkout(dated, w, w.sets.map((s) => s.exercise)));
  const byBucket: AnalysisWorkout[][] = buckets.map(() => []);
  for (const w of found) byBucket[buckets.findIndex((b) => w.localDate <= b.to)].push(w);
  const { muscles: chosen } = input.filter;
  const muscles = chosen.length === 0 ? MUSCLES : MUSCLES.filter((m) => chosen.includes(m));

  // All sets of an exercise count alike, so each exercise is asked once.
  const shareOf = remember((exercise: AnalysisExercise): number => setShare(input.filter, exercise));
  const muscleShares = remember((exercise: AnalysisExercise) => muscles
    .map((muscle) => ({ muscle, share: setShare({ ...input.filter, muscles: [muscle] }, exercise) }))
    .filter(({ share }) => share > 0));
  const muscleSets = (workouts: AnalysisWorkout[]) => {
    const sets = new Map<Muscle, number>(muscles.map((m) => [m, 0]));
    for (const w of workouts) {
      for (const { exercise } of w.sets) {
        for (const { muscle, share } of muscleShares(exercise)) sets.set(muscle, (sets.get(muscle) ?? 0) + share);
      }
    }
    return sets;
  };
  return { ...input, ...settings, data, first: data.first, buckets, kind, from, to, found, byBucket, shareOf, muscleSets, muscles };
}

function remember<K, V>(ask: (key: K) => V): (key: K) => V {
  const known = new Map<K, V>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, value = ask(key));
    return value;
  };
}

/** What "See workouts" opens: these dates, the filters of the tab, and what the section adds. */
export function seeFilter({ filter }: Context, { from, to }: { from: string; to: string }, add: Partial<WorkoutFilter> = {}): WorkoutFilter {
  return { ...filter, from, to, ...add };
}

/** The workouts of other days than the time, with the same filters. Those without a matching set do no harm: they add nothing. */
export function workoutsBetween({ data, filter }: Context, from: string, to: string): AnalysisWorkout[] {
  const dated = { ...filter, from, to };
  return data.workouts.filter((w) => findsWorkout(dated, w, w.sets.map((s) => s.exercise)));
}

/** Sets of other workouts are missing with one of these, so the range for a week says nothing. */
export function rangeOfSets({ filter, setsMin, setsMax }: Context): { min: number; max: number } | null {
  return filter.routineIds.length > 0 || filter.exerciseIds.length > 0 ? null : { min: setsMin, max: setsMax };
}
