// Arithmetic of the charts. No React in here, so that Node can test it.

export interface Axis { start: number; end: number; ticks: number[] }

const SECTIONS = 2; // = 3 grid lines, with the one at the bottom
const STEPS = [1, 2, 3, 4, 5, 6, 8];

/**
 * Starts below the smallest value, so that small progress can be seen, but below 0 only if a value is
 * negative (help from a machine). Equal values lie in the middle. `label` is the text of a tick: two ticks never read the same.
 */
export function lineAxis(values: number[], label: (v: number) => string = String): Axis {
  if (values.length === 0) return { start: 0, end: SECTIONS, ticks: [0, 1, 2] };
  const min = Math.min(...values);
  const max = Math.max(...values);
  // Equal values have no range of their own: show 5 % around them.
  const range = Math.max(max > min ? max - min : Math.abs(max) * 0.05, smallestRange(values)) || SECTIONS;
  return findAxis(range, max, label, (step) => {
    const below = min === max ? min - step : (Math.ceil(round(min / step)) - 1) * step;
    return min >= 0 ? Math.max(0, below) : below;
  });
}

/** Always from 0. `line` (the goal) must fit too. */
export function barAxis(values: number[], line?: number, label: (v: number) => string = String): Axis {
  const all = line === undefined ? values : [...values, line];
  const max = Math.max(0, ...all);
  if (max === 0) return { start: 0, end: SECTIONS, ticks: [0, 1, 2] };
  return findAxis(Math.max(max, smallestRange(all)), max, label, () => 0);
}

/** Whole numbers get no half steps: nobody does 1.5 workouts. */
function smallestRange(values: number[]): number {
  return values.every(Number.isInteger) ? SECTIONS : 0;
}

/** The first round step that covers everything and gives three different texts. */
function findAxis(range: number, max: number, label: (v: number) => string, startFor: (step: number) => number): Axis {
  const power = Math.floor(Math.log10(range / SECTIONS));
  let axis: Axis = { start: 0, end: max, ticks: [0, max] };
  for (let p = power; p < power + 4; p++) {
    for (const factor of STEPS) {
      const step = round(factor * 10 ** p);
      if (step * SECTIONS < range - 1e-9) continue;
      const start = round(startFor(step));
      const ticks = Array.from({ length: SECTIONS + 1 }, (_, i) => round(start + i * step));
      axis = { start, end: ticks[SECTIONS], ticks };
      if (axis.end >= max && new Set(ticks.map(label)).size === ticks.length) return axis;
    }
  }
  return axis;
}

/** 0.1 + 0.2 is 0.3 here. */
function round(value: number): number {
  return Number(value.toPrecision(12));
}

/** Which points get a label: evenly spread and always the newest one. */
export function labelIndexes(count: number, most = 6): number[] {
  if (count <= 0) return [];
  const max = Math.max(1, Math.floor(most));
  if (max === 1) return [count - 1];
  const every = Math.max(1, Math.ceil((count - 1) / (max - 1)));
  const result: number[] = [];
  for (let i = count - 1; i >= 0; i -= every) result.unshift(i);
  return result;
}

/** Room for the numbers beside a chart. A digit of the font of the iPhone is up to 0.65 of its size wide. */
export function axisTextWidth(ticks: readonly string[], fontSize: number): number {
  return Math.ceil(Math.max(...ticks.map((text) => text.length)) * fontSize * 0.7);
}

/** How many labels of this width fit next to each other, at most 6. */
export function labelsThatFit(width: number, labelWidth: number): number {
  return Math.min(6, Math.max(1, Math.floor(width / labelWidth)));
}

/** Left edge of a label centred at x, moved so that it stays inside the width. */
export function labelLeft(x: number, labelWidth: number, width: number): number {
  return Math.max(0, Math.min(x - labelWidth / 2, width - labelWidth));
}

export interface Slots { first: number; spacing: number }

/** Points of a line from edge to edge; a single point stands in the middle. */
export function pointSlots(count: number, width: number, inset: number): Slots {
  if (count <= 1) return { first: width / 2, spacing: 0 };
  return { first: inset, spacing: (width - 2 * inset) / (count - 1) };
}

/** Middles of bars that share the width equally. */
export function barSlots(count: number, width: number): Slots {
  const spacing = width / Math.max(1, count);
  return { first: spacing / 2, spacing };
}

/** The point next to a tap. */
export function nearestIndex(x: number, count: number, { first, spacing }: Slots): number {
  if (spacing === 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round((x - first) / spacing)));
}

/** Whole percentages that add up to exactly 100. All 0 if there is nothing. */
export function percentages(counts: number[]): number[] {
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (total === 0) return counts.map(() => 0);
  const exact = counts.map((n) => (n * 100) / total);
  const result = exact.map(Math.floor);
  const missing = 100 - result.reduce((sum, n) => sum + n, 0);
  exact.map((value, i) => ({ i, rest: value - result[i] }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
    .slice(0, missing)
    .forEach(({ i }) => { result[i]++; });
  return result;
}
