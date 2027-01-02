// Sets per muscle: an average week, and what changed.
import type { Muscle } from '../../data/muscles.ts';
import { addDays, weekStart } from '../strength.ts';
import { muscleName } from '../filterTexts.ts';
import { rangeOfSets, seeFilter, workoutsBetween, type Context } from './data.ts';
import { round1, setsNumber } from './texts.ts';
import type { ChangeRow, ChangesSection, EmptySection, MuscleRow, MusclesSection, Range } from './types.ts';

/** The full weeks that lie wholly in the time, not before the first workout; else the running one. */
function weeksOf({ from, first, today }: Context): { from: string; to: string; weeks: number; running: boolean } {
  const monday = weekStart(today);
  const firstMonday = weekStart(addDays(from, 6)); // the first one that is not before `from`
  const start = weekStart(first) > firstMonday ? weekStart(first) : firstMonday;
  if (start >= monday) return { from: monday, to: addDays(monday, 6), weeks: 1, running: true };
  let weeks = 0;
  for (let week = start; week < monday; week = addDays(week, 7)) weeks++;
  return { from: start, to: addDays(monday, -1), weeks, running: false };
}

/** From the number as shown, so that "10" is never "below 10". */
function rangeText(shown: number, { min, max }: Range): string {
  if (shown < min) return `${round1(min - shown)} below your range`;
  return shown > max ? `${round1(shown - max)} above your range` : 'in your range';
}

export function musclesSection(ctx: Context): MusclesSection | EmptySection {
  if (!ctx.found.some((w) => w.sets.some((s) => ctx.shareOf(s.exercise) > 0))) return { state: 'empty', text: 'No sets in this time' };
  const { from, to, weeks, running } = weeksOf(ctx);
  const workouts = workoutsBetween(ctx, from, to);
  const sets = ctx.muscleSets(workouts);
  const range = rangeOfSets(ctx);
  // A week that is not over has no "a week".
  const number = (n: number) => setsNumber(n, running ? undefined : 'week');
  const rows = ctx.muscles.map((key): MuscleRow => {
    const exact = (sets.get(key) ?? 0) / weeks;
    const value = round1(exact);
    const name = muscleName(key);
    const detail = range ? `${name}, ${rangeText(value, range)}` : name;
    return {
      key, name, value, text: String(value), number: number(value), detail,
      spoken: [name, number(value).spoken, range && rangeText(value, range)].filter(Boolean).join(', '),
      see: exact > 0 ? seeFilter(ctx, { from, to }, { muscles: [key] }) : null,
    };
  }).sort((a, b) => a.value - b.value);
  const head = { state: 'ready' as const, rows, range, note: running ? 'This week so far' : null, weeks, from, to, see: null };
  if (range) {
    const enough = rows.filter((r) => r.value >= range.min).length;
    const value = `${enough} of ${rows.length}`;
    return { ...head, number: { value, unit: 'muscles', spoken: `${value} muscles` }, detail: `with ${range.min} or more sets a week` };
  }
  const all = workouts.reduce((n, w) => n + w.sets.reduce((k, s) => k + ctx.shareOf(s.exercise), 0), 0);
  return { ...head, number: number(all / weeks), detail: 'All muscles together, each set once' };
}

const MOST_CHANGES = 3;
const SUBTITLE = 'Last 4 full weeks against the 4 before';

/** Full weeks only, so it does not follow the time of the tab. */
export function changesSection(ctx: Context): ChangesSection {
  const monday = weekStart(ctx.today);
  const [start, middle, end] = [addDays(monday, -56), addDays(monday, -28), addDays(monday, -1)];
  if (weekStart(ctx.first) > start) return { subtitle: SUBTITLE, state: 'empty', text: 'Shows after 8 full weeks' };
  const before = ctx.muscleSets(workoutsBetween(ctx, start, addDays(middle, -1)));
  const now = ctx.muscleSets(workoutsBetween(ctx, middle, end));
  const changes = ctx.muscles
    .map((key) => ({ key, was: (before.get(key) ?? 0) / 4, is: (now.get(key) ?? 0) / 4 }))
    .filter(({ was, is }) => Math.abs(is - was) >= 1)
    .sort((a, b) => Math.abs(b.is - b.was) - Math.abs(a.is - a.was));
  const shown = [
    ...changes.filter(({ was, is }) => is > was).slice(0, MOST_CHANGES),
    ...changes.filter(({ was, is }) => is < was).slice(0, MOST_CHANGES),
  ];
  if (shown.length === 0) return { subtitle: SUBTITLE, state: 'empty', text: 'About the same as before' };
  const row = ({ key, was, is }: { key: Muscle; was: number; is: number }): ChangeRow => {
    // From the numbers as shown, so that they add up on screen.
    const change = round1(round1(is) - round1(was));
    const name = muscleName(key);
    const detail = was === 0 ? 'new' : `${round1(was)} to ${round1(is)} sets a week`;
    return {
      key, name, change, detail, text: `${change > 0 ? '+' : ''}${change}`,
      spoken: `${name}, ${setsNumber(Math.abs(change), 'week').spoken} ${change > 0 ? 'more' : 'less'}, ${detail}`,
      see: seeFilter(ctx, { from: is > 0 ? middle : start, to: end }, { muscles: [key] }),
    };
  };
  return { subtitle: SUBTITLE, state: 'ready', rows: shown.map(row) };
}
