// The sections with one bar for each week or month that count something.
import { MUSCLES, type Muscle } from '../../data/muscles.ts';
import { fromKg } from '../../format/format.ts';
import { weekStreak } from '../consistency.ts';
import type { Bucket } from '../progressTime.ts';
import type { WorkoutFilter } from '../workoutFilter.ts';
import { muscleName } from '../filterTexts.ts';
import { rangeOfSets, seeFilter, type AnalysisWorkout, type Context } from './data.ts';
import { countNumber, manyNumber, plural, pointOf, round1, setsNumber, textOf, volumeNumber } from './texts.ts';
import type { Tally } from './tally.ts';
import type { BigNumber, EmptySection, MuscleTimeSection, SectionPoint, SetsSection, VolumeSection, WorkoutsSection } from './types.ts';

export const NO_WORKOUTS: EmptySection = { state: 'empty', text: 'No workouts in this time' };
export const NO_SETS: EmptySection = { state: 'empty', text: 'No sets in this time' };

/** Of the full weeks or months, empty ones count as 0. null if there are fewer than 2. */
export function averageOf(buckets: Bucket[], values: number[]): number | null {
  const full = values.filter((_, i) => buckets[i].averaged);
  return full.length < 2 ? null : sum(full) / full.length;
}

const sum = (values: number[]) => values.reduce((n, v) => n + v, 0);

/** Nothing is behind a 0, so it opens nothing. */
function pointsOf(ctx: Context, values: number[], number: (value: number) => BigNumber, add?: Partial<WorkoutFilter>): SectionPoint[] {
  return ctx.buckets.map((bucket, i) =>
    pointOf(bucket, { value: values[i], number: number(values[i]), see: values[i] > 0 ? seeFilter(ctx, bucket, add) : null }));
}

export function workoutsSection(ctx: Context): WorkoutsSection | EmptySection {
  const { filter, weeklyGoal, kind } = ctx;
  const values = ctx.byBucket.map((list) => list.length);
  const total = sum(values);
  if (total === 0) return NO_WORKOUTS;
  const average = averageOf(ctx.buckets, values);
  // A part of the workouts can't be held against the goal.
  const withGoal = kind === 'week' && filter.muscles.length + filter.routineIds.length + filter.exerciseIds.length === 0;
  const streak = withGoal ? weekStreak(ctx.data.workouts.map((w) => w.localDate), weeklyGoal, ctx.today) : 0;
  const number = (n: number) => countNumber(n, 'workout');
  return {
    state: 'ready', total, average, points: pointsOf(ctx, values, number), number: number(total),
    detail: average === null ? null : `${round1(average)} a ${kind} on average`, see: seeFilter(ctx, ctx),
    goal: withGoal ? weeklyGoal : null,
    note: streak >= 2 ? `${streak} weeks in a row with ${weeklyGoal} ${plural(weeklyGoal, 'workout')}` : null,
  };
}

/** In kg. Help from a machine (negative weight) counts as 0. */
function volumeOf(workouts: AnalysisWorkout[], shareOf: Context['shareOf']): number {
  let kg = 0;
  for (const w of workouts) for (const s of w.sets) kg += Math.max(0, s.weightKg) * s.reps * shareOf(s.exercise);
  return kg;
}

export function volumeSection(ctx: Context): VolumeSection | EmptySection {
  if (ctx.found.length === 0) return NO_WORKOUTS;
  const kilos = ctx.byBucket.map((list) => volumeOf(list, ctx.shareOf));
  const total = sum(kilos);
  if (total === 0) return { state: 'empty', text: 'These workouts have no weight to add up' };
  const average = averageOf(ctx.buckets, kilos);
  const number = (kg: number) => volumeNumber(kg, ctx.unit);
  return {
    state: 'ready', total: fromKg(total, ctx.unit), average: average === null ? null : fromKg(average, ctx.unit),
    points: pointsOf(ctx, kilos, number).map((p, i) => ({ ...p, value: fromKg(kilos[i], ctx.unit) })),
    number: number(total), detail: average === null ? null : `${textOf(number(average))} a ${ctx.kind} on average`, see: seeFilter(ctx, ctx),
  };
}

/** All counted sets, each once: of a muscle that is not the main one it is half a set, as in all sections. */
export function setsSection(ctx: Context, { byBucket }: Tally): SetsSection | EmptySection {
  const total = sum(byBucket);
  if (total === 0) return NO_SETS;
  const average = averageOf(ctx.buckets, byBucket);
  const number = (n: number) => manyNumber(n, 'set');
  return {
    state: 'ready', total, average, points: pointsOf(ctx, byBucket, number), number: number(total),
    detail: average === null ? null : `${number(average).value} a ${ctx.kind} on average`, see: seeFilter(ctx, ctx),
  };
}

/** The remembered muscle if it is offered, else the one with the most sets, of equals the first in MUSCLES. */
function pickMuscle({ muscle, muscles }: Context, total: Map<Muscle, number>): Muscle {
  const remembered = muscles.find((m) => m === muscle);
  return remembered ?? muscles.reduce((best, m) => ((total.get(m) ?? 0) > (total.get(best) ?? 0) ? m : best), muscles[0] ?? MUSCLES[0]);
}

export function muscleTimeSection(ctx: Context): MuscleTimeSection {
  const muscle = pickMuscle(ctx, ctx.muscleSets(ctx.found));
  const name = muscleName(muscle);
  const which = { muscle, muscleName: name, options: ctx.muscles };
  const values = ctx.byBucket.map((list) => ctx.muscleSets(list).get(muscle) ?? 0);
  const total = sum(values);
  if (total === 0) return { ...which, state: 'empty', text: `No sets for ${name} in this time` };
  const average = averageOf(ctx.buckets, values);
  const add = { muscles: [muscle] };
  return {
    ...which, state: 'ready', total, average, points: pointsOf(ctx, values, (n) => setsNumber(n), add),
    number: average === null ? setsNumber(total) : setsNumber(average, ctx.kind),
    detail: average === null ? `${name}, in this time` : `${name}, on average`,
    see: seeFilter(ctx, ctx, add), range: ctx.kind === 'week' ? rangeOfSets(ctx) : null,
  };
}
