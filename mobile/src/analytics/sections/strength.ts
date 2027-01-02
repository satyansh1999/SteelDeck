// "Am I getting stronger?": the best of each week or month, for the exercises that were done the most.
import { fromKg, type Unit } from '../../format/format.ts';
import { shownE1rm } from '../progress.ts';
import { bucketTitle, type Bucket } from '../progressTime.ts';
import { shortDay } from '../../format/date.ts';
import { e1rm } from '../strength.ts';
import { seeFilter, type AnalysisExercise, type AnalysisSet, type Context } from './data.ts';
import { measureNumber, pointOf, round2, textOf } from './texts.ts';
import type { EmptySection, Measure, SectionPoint, StrengthRow, StrengthSection } from './types.ts';

const MOST_ROWS = 5;
const NOTHING = 'No sets to compare in this time';

/** The highest number, null if none can be compared. */
function highest(sets: AnalysisSet[], value: (set: AnalysisSet) => number | null): number | null {
  let best: number | null = null;
  for (const set of sets) {
    const mine = value(set);
    if (mine !== null && (best === null || mine > best)) best = mine;
  }
  return best;
}

/** The best of each bucket, as shown. `sets` are those of one exercise by bucket. */
function valuesOf(sets: AnalysisSet[][], { tracking }: AnalysisExercise, unit: Unit): { measure: Measure; values: (number | null)[] } {
  if (tracking === 'duration') {
    return { measure: 'duration', values: sets.map((list) => highest(list, (s) => (s.durationS > 0 ? s.durationS : null))) };
  }
  if (tracking === 'weight_reps') {
    const best = sets.map((list) => highest(list, (s) => e1rm(s.weightKg, s.reps)));
    return { measure: 'one_rep_max', values: best.map((kg) => (kg === null ? null : shownE1rm(kg, unit))) };
  }
  const done = sets.map((list) => list.filter((s) => s.reps > 0));
  const weights = done.map((list) => highest(list, (s) => s.weightKg));
  // The same weight everywhere says nothing, then the reps do.
  if (new Set(weights.filter((kg) => kg !== null)).size > 1) {
    return { measure: 'added_weight', values: weights.map((kg) => (kg === null ? null : fromKg(kg, unit))) };
  }
  return { measure: 'reps', values: done.map((list) => highest(list, (s) => s.reps)) };
}

/** "5 Oct" for a week, "October 2026" for a month. */
const sinceText = (bucket: Bucket) => (bucket.kind === 'week' ? shortDay(bucket.from) : bucketTitle({ ...bucket, running: false }));

/** Value and change at rest, from the numbers as shown, so that they add up on screen. */
function atRest(buckets: Bucket[], values: (number | null)[], measure: Measure, unit: Unit): Pick<StrengthRow, 'number' | 'detail' | 'less'> & { spokenDetail: string } {
  const points = buckets.flatMap((bucket, i) => {
    const value = values[i];
    return value === null ? [] : [{ bucket, value }];
  });
  const plain = (detail: string) => ({ detail, spokenDetail: detail, less: false });
  if (points.length === 0) return { number: null, ...plain(NOTHING) };
  const newest = points[points.length - 1];
  if (points.length === 1) {
    return { number: measureNumber(measure, newest.value, unit), ...plain(`Do it in one more ${newest.bucket.kind} and you see a line here`) };
  }
  // One light day in the running week would look like a loss.
  const last = newest.bucket.running && newest.value < points[points.length - 2].value ? points[points.length - 2] : newest;
  const number = measureNumber(measure, last.value, unit);
  if (last === points[0]) return { number, ...plain(bucketTitle(last.bucket)) };
  const diff = round2(last.value - points[0].value);
  const since = `since ${sinceText(points[0].bucket)}`;
  if (diff === 0) return { number, ...plain(`No change ${since}`) };
  // The size alone: the sign stands before it.
  const size = measureNumber(measure === 'added_weight' ? 'one_rep_max' : measure, Math.abs(diff), unit);
  return { number, detail: `${diff > 0 ? '+' : '-'}${textOf(size)} ${since}`, spokenDetail: `${size.spoken} ${diff > 0 ? 'more' : 'less'} ${since}`, less: diff < 0 };
}

function rowOf(ctx: Context, exercise: AnalysisExercise, sets: AnalysisSet[][]): StrengthRow {
  const { buckets, unit } = ctx;
  const { exerciseId: key, name, tracking } = exercise;
  const { measure, values } = valuesOf(sets, exercise, unit);
  const add = { exerciseIds: [key] };
  const points: SectionPoint[] = buckets.map((bucket, i) => {
    const value = values[i];
    return pointOf(bucket, value === null
      ? { value, number: { value: '–', spoken: 'nothing to compare' }, see: null }
      : { value, number: measureNumber(measure, value, unit), see: seeFilter(ctx, bucket, add) });
  });
  const { spokenDetail, ...rest } = atRest(buckets, values, measure, unit);
  return {
    key, name, tracking, measure, points, ...rest,
    spoken: [name, rest.number?.spoken, spokenDetail].filter(Boolean).join(', '),
    line: values.filter((v) => v !== null).length > 1,
    see: sets.some((list) => list.length > 0) ? seeFilter(ctx, ctx, add) : null,
  };
}

export function strengthSection(ctx: Context): StrengthSection | EmptySection {
  const { filter, buckets } = ctx;
  interface Entry { exercise: AnalysisExercise; workouts: number; sets: AnalysisSet[][] }
  const entries = new Map<string, Entry>();
  const entryOf = (exercise: AnalysisExercise): Entry => {
    const entry = entries.get(exercise.exerciseId) ?? { exercise, workouts: 0, sets: buckets.map(() => []) };
    entries.set(exercise.exerciseId, entry);
    return entry;
  };
  // Chosen ones are listed even if they were not done in this time.
  if (filter.exerciseIds.length > 0) {
    for (const w of ctx.data.workouts) for (const { exercise } of w.sets) if (filter.exerciseIds.includes(exercise.exerciseId)) entryOf(exercise);
  }
  ctx.byBucket.forEach((list, i) => {
    for (const w of list) {
      const sets = w.sets.filter((s) => ctx.shareOf(s.exercise) > 0);
      for (const exercise of new Set(sets.map((s) => s.exercise))) entryOf(exercise).workouts++;
      for (const set of sets) entryOf(set.exercise).sets[i].push(set);
    }
  });
  const name = (e: Entry) => e.exercise.name.toLowerCase();
  const order = [...entries.values()].sort((a, b) => b.workouts - a.workouts || (name(a) < name(b) ? -1 : 1));
  const rows = order.slice(0, filter.exerciseIds.length > 0 ? undefined : MOST_ROWS).map((e) => rowOf(ctx, e.exercise, e.sets));
  // At first one that has something to draw.
  const first = rows.find((r) => r.number !== null);
  if (!first) return { state: 'empty', text: NOTHING };
  return { state: 'ready', drawn: (rows.find((r) => r.key === ctx.exerciseId) ?? first).key, rows };
}
