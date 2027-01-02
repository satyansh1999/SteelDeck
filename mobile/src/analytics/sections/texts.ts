// Numbers of the analysis in words, for the eye and for a screen reader.
import { formatDuration, fromKg, type Unit } from '../../format/format.ts';
import { formatLength } from '../../format/length.ts';
import { bucketLabel, bucketTitle, type Bucket } from '../progressTime.ts';
import type { BigNumber, Measure, SectionPoint } from './types.ts';

/** At most one decimal. */
export const round1 = (n: number): number => Math.round(n * 10) / 10;
/** 0.1 + 0.2 is 0.3 here. */
export const round2 = (n: number): number => Math.round(n * 100) / 100;
export const plural = (n: number, one: string): string => (Math.abs(n) === 1 ? one : `${one}s`);

const spokenUnit = (n: number, unit: Unit) => plural(n, unit === 'kg' ? 'kilogram' : 'pound');

/** "3 workouts" */
export function countNumber(n: number, one: string): BigNumber {
  return { value: String(n), unit: plural(n, one), spoken: `${n} ${plural(n, one)}` };
}

/** "8.5 sets", "9.5 sets a week" */
export function setsNumber(sets: number, per?: Bucket['kind']): BigNumber {
  const n = round1(sets);
  const unit = `${plural(n, 'set')}${per ? ` a ${per}` : ''}`;
  return { value: String(n), unit, spoken: `${n} ${unit}` };
}

/** "1,234 sets", "0.5 sets", "1 workout": a count that can be large or have halves. */
export function manyNumber(count: number, one: string): BigNumber {
  const n = round1(count);
  const value = n.toLocaleString('en');
  return { value, unit: plural(n, one), spoken: `${value} ${plural(n, one)}` };
}

/** "Mon", "Mon and Tue", "Mon, Tue and Wed" */
export function listText(names: readonly string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Minutes as on the page of a workout: "47 min", "1 h 5 min". */
export function lengthNumber(minutes: number): BigNumber {
  const seconds = Math.round(minutes * 60);
  // Under a minute formatLength says seconds, else whole minutes.
  return { value: formatLength(seconds), spoken: spokenDuration(seconds < 60 ? seconds : Math.round(seconds / 60) * 60) };
}

/** Whole numbers like formatVolume, which Node can't load. */
export function volumeNumber(kg: number, unit: Unit): BigNumber {
  const n = Math.round(fromKg(kg, unit));
  const value = n.toLocaleString('en');
  return { value, unit, spoken: `${value} ${spokenUnit(n, unit)}` };
}

export function textOf({ value, unit }: BigNumber): string {
  return unit ? `${value} ${unit}` : value;
}

function spokenDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const parts: [number, string][] = [[Math.floor(s / 3600), 'hour'], [Math.floor((s % 3600) / 60), 'minute'], [s % 60, 'second']];
  return parts.filter(([n]) => n > 0).map(([n, word]) => `${n} ${plural(n, word)}`).join(' ') || '0 seconds';
}

/** A value of Strength, as it is in a point. */
export function measureNumber(measure: Measure, value: number, unit: Unit): BigNumber {
  if (measure === 'duration') return { value: formatDuration(value), spoken: spokenDuration(value) };
  if (measure === 'reps') return countNumber(value, 'rep');
  const plus = measure === 'added_weight' && value > 0 ? '+' : '';
  return { value: `${plus}${value}`, unit, spoken: `${plus ? 'plus ' : ''}${value} ${spokenUnit(value, unit)}` };
}

/** A number at the axis, without a unit: "12,000", "82.5", "1:15". */
export function axisText(value: number, measure?: Measure): string {
  return measure === 'duration' ? formatDuration(value) : round2(value).toLocaleString('en');
}

/** The point of a bucket without its value. */
export function pointOf(bucket: Bucket, { value, number, see }: Pick<SectionPoint, 'value' | 'number' | 'see'>): SectionPoint {
  const title = bucketTitle(bucket);
  return {
    key: `${bucket.kind}-${bucket.from}`, label: bucketLabel(bucket), detail: title,
    spoken: `${title}, ${number.spoken}`, value, number, running: bucket.running, see,
  };
}
