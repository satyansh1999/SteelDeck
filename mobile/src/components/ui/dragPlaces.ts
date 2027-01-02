// Where the items of a DragList are, and which place belongs to a finger. Runs on the UI thread, and in Node for the tests.

/** Between two items. */
export const GAP = 8;
/** Around the whole list. */
export const PADDING = 16;
/** A finger so close to the upper or lower end of the page scrolls it. */
const EDGE = 72;
/** In dp a second, with the finger at the very end. */
const MOST_SPEED = 600;
/** So much nearer must the next place be. Else a finger that trembles between two makes the rows jump. */
const STICKY = 4;

/** All items in their order. Those that can be dragged lie together: `count` of them, from `first` on. */
export interface DragShape {
  keys: readonly string[];
  heights: Readonly<Record<string, number>>;
  first: number;
  count: number;
}
/** height: of the whole list. */
export interface Places { tops: Record<string, number>; height: number }

export function sameKeys(a: readonly string[], b: readonly string[]): boolean {
  'worklet';
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

export function placesOf(order: readonly string[], heights: DragShape['heights']): Places {
  'worklet';
  const tops: Record<string, number> = {};
  let y = 0;
  for (const key of order) {
    tops[key] = y;
    y += heights[key] + GAP;
  }
  return { tops, height: Math.max(0, y - GAP) };
}

/** From the upper edge of the first item that can be dragged to the lower edge of the last one. */
export function groupOf({ keys, heights, first, count }: DragShape): { top: number; bottom: number } {
  'worklet';
  let top = 0;
  for (let i = 0; i < first; i++) top += heights[keys[i]] + GAP;
  let bottom = top;
  for (let i = first; i < first + count; i++) bottom += heights[keys[i]] + GAP;
  return { top, bottom: Math.max(top, bottom - GAP) };
}

/**
 * The item in the hand, and the order that belongs to it. It never leaves its group, and goes to the place that is the
 * nearest to it. Measured from middle to middle, a high one could never get past a low one at the end.
 * @param order the present one, in which the others have already made room
 * @param y where its upper edge would be if it could go anywhere
 */
export function dragTo(shape: DragShape, order: readonly string[], key: string, y: number): { y: number; order: readonly string[] } {
  'worklet';
  const { heights, first, count } = shape;
  const { top, bottom } = groupOf(shape);
  const inside = Math.min(Math.max(y, top), Math.max(top, bottom - heights[key]));
  const now = order.indexOf(key) - first;
  const others = order.slice(first, first + count).filter((k) => k !== key);
  let place = 0;
  let nearest = Infinity;
  let slot = top;
  for (let i = 0; i <= others.length; i++) {
    const away = Math.abs(inside - slot) - (i === now ? STICKY : 0);
    if (away < nearest) {
      nearest = away;
      place = i;
    }
    if (i < others.length) slot += heights[others[i]] + GAP;
  }
  if (place === now) return { y: inside, order };
  others.splice(place, 0, key);
  return { y: inside, order: [...order.slice(0, first), ...others, ...order.slice(first + count)] };
}

/** How fast the page scrolls by itself, in dp a second: negative is up. finger: from the upper end of the page. */
export function edgeSpeed(finger: number, page: number): number {
  'worklet';
  // On a very low page the two ends must leave something between them.
  const edge = Math.min(EDGE, page / 3);
  if (edge <= 0) return 0;
  const up = Math.min(1, (edge - finger) / edge);
  const down = Math.min(1, (finger - (page - edge)) / edge);
  if (up > 0) return -MOST_SPEED * up;
  return down > 0 ? MOST_SPEED * down : 0;
}

/** Scrolls on for a moment, until the first or the last item that can be dragged is in view. Never the other way. */
export function scrollOn(shape: DragShape, offset: number, speed: number, seconds: number, page: number): number {
  'worklet';
  const { top, bottom } = groupOf(shape);
  const next = offset + speed * seconds;
  if (speed < 0) return Math.min(offset, Math.max(next, top));
  return Math.max(offset, Math.min(next, bottom + 2 * PADDING - page));
}

/** Scrolls just so far that the item is in view with some room around it. One that is higher than the page: its upper end. */
export function intoView(top: number, height: number, offset: number, page: number): number {
  'worklet';
  const lowest = PADDING + top + height + GAP - page;
  const highest = PADDING + top - GAP;
  return Math.max(0, Math.min(Math.max(offset, lowest), highest));
}
