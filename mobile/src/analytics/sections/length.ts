// "How long do I train?": the average length of the workouts of each week or month.
import { bucketTitle } from '../progressTime.ts';
import { seeFilter, type AnalysisWorkout, type Context } from './data.ts';
import { NO_WORKOUTS } from './overTime.ts';
import { lengthNumber, plural, pointOf } from './texts.ts';
import type { EmptySection, LengthSection } from './types.ts';

const MINUTE = 60_000;
/** Longer ones were left open by mistake. */
const LONGEST_MS = 300 * MINUTE;

const counts = ({ lengthMs }: AnalysisWorkout) => lengthMs > 0 && lengthMs <= LONGEST_MS;

/** minutes: null if none counts. whole: none was left out, so the list shows exactly these. */
function measure(found: AnalysisWorkout[]): { workouts: number; minutes: number | null; whole: boolean } {
  const measured = found.filter(counts);
  const workouts = measured.length;
  const minutes = workouts === 0 ? null : measured.reduce((ms, w) => ms + w.lengthMs, 0) / workouts / MINUTE;
  return { workouts, minutes, whole: workouts === found.length };
}

const many = (n: number) => `${n} ${plural(n, 'workout')}`;

export function lengthSection(ctx: Context): LengthSection | EmptySection {
  const { buckets, byBucket, found, kind } = ctx;
  if (found.length === 0) return NO_WORKOUTS;
  const values = byBucket.map(measure);
  const all = measure(found);
  if (all.minutes === null) return { state: 'empty', text: 'These workouts have no length to show' };

  // Each workout counts the same, in a full week as in an empty one. The running week is in no average.
  const full = buckets.filter((b, i) => b.averaged && values[i].workouts > 0);
  const last = buckets.reduce((at, b, i) => (b.averaged ? i : at), -1);
  const before = full.length < 2 ? null : measure(byBucket.slice(0, last + 1).flat());
  const shown = before ?? all;
  const without = before !== null && all.workouts > before.workouts ? `, without this ${kind}` : '';
  const left = found.length - all.workouts;
  return {
    state: 'ready', workouts: shown.workouts, average: before?.minutes ?? null,
    points: buckets.map((bucket, i) => {
      const { minutes, workouts, whole } = values[i];
      if (minutes === null) return pointOf(bucket, { value: null, number: { value: '–', spoken: 'nothing to measure' }, see: null });
      const number = lengthNumber(minutes);
      const detail = `${bucketTitle(bucket)}, ${many(workouts)}`;
      return { ...pointOf(bucket, { value: minutes, number, see: whole ? seeFilter(ctx, bucket) : null }), detail, spoken: `${detail}, ${number.spoken} on average` };
    }),
    number: lengthNumber(shown.minutes ?? 0),
    detail: shown.workouts === 1 ? '1 workout' : `average of ${many(shown.workouts)}${without}`,
    see: shown.whole ? seeFilter(ctx, { from: ctx.from, to: before ? buckets[last].to : ctx.to }) : null,
    note: left > 0 ? `${many(left)} left out: longer than 5 hours, or without a length` : null,
  };
}
