// Shapes and places inside the charts of Progress. No React in here, so that Node can test it.
import { nearestIndex, type Slots } from './scale.ts';

export interface Place { x: number; y: number }

const two = (n: number) => Number(n.toFixed(2));

/** A bar that is round only at its top. */
export function barPath(x: number, y: number, width: number, height: number, corner: number): string {
  const r = Math.max(0, Math.min(corner, width / 2, height));
  const [left, right, top, bottom] = [x, x + width, y, y + height].map(two);
  const [a, b, c] = [x + r, x + width - r, y + r].map(two);
  return `M ${left} ${bottom} V ${c} Q ${left} ${top} ${a} ${top} H ${b} Q ${right} ${top} ${right} ${c} V ${bottom} Z`;
}

/** Straight from point to point. Points without a value are left out before, so gaps are crossed. */
export function linePath(places: readonly Place[]): string {
  return places.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'} ${two(x)} ${two(y)}`).join(' ');
}

/** Which points can be read: a gap in a line has nothing to say. */
export function readable(values: readonly (number | null)[]): number[] {
  return values.flatMap((value, i) => (value === null ? [] : [i]));
}

/** The point with a value that is nearest to the finger. null if there is none. */
export function nearestReadable(x: number, values: readonly (number | null)[], slots: Slots): number | null {
  const indexes = readable(values);
  if (indexes.length === 0) return null;
  const direct = nearestIndex(x, values.length, slots);
  if (values[direct] !== null) return direct;
  const away = (i: number) => Math.abs(slots.first + i * slots.spacing - x);
  return indexes.reduce((best, i) => (away(i) < away(best) ? i : best));
}

/** The next point with a value to one side, for the screen reader. It stays at the last one. */
export function stepReadable(from: number, by: 1 | -1, values: readonly (number | null)[]): number {
  const beside = readable(values).filter((i) => (by === 1 ? i > from : i < from));
  return (by === 1 ? beside[0] : beside[beside.length - 1]) ?? from;
}

/** Share of the whole width in percent, for bars that are measured by the phone. */
export function percentOf(value: number, most: number): number {
  return most <= 0 ? 0 : two(Math.max(0, Math.min(100, (value * 100) / most)));
}
