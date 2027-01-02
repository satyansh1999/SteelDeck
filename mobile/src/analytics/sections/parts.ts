// The sections that split a whole into parts: ranges of reps, days of the week, groups of muscles.
import { percentages } from '../../components/charts/scale.ts';
import type { Muscle } from '../../data/muscles.ts';
import { setShare } from '../workoutFilter.ts';
import type { WorkoutFilter } from '../workoutFilter.ts';
import { seeFilter, type Context } from './data.ts';
import { NO_SETS, NO_WORKOUTS } from './overTime.ts';
import type { Tally } from './tally.ts';
import { listText, manyNumber, textOf } from './texts.ts';
import type { EmptySection, PartsSection } from './types.ts';

interface Part { key: string; name: string; about?: string; value: number; see?: WorkoutFilter | null }
interface Whole {
  parts: Part[];
  /** What is counted: "set". */
  one: string;
  /** What several equal parts are called: "days". */
  many: string;
  /** Each row says its part in percent, else its number. */
  percent: boolean;
  note?: string | null;
}

/** At rest the part with the most, or all that have as many. At least one value is not 0. */
function partsOf({ parts, one, many, percent, note = null }: Whole): PartsSection {
  const total = parts.reduce((n, p) => n + p.value, 0);
  const percents = percentages(parts.map((p) => p.value));
  const number = (n: number) => manyNumber(n, one);
  const rows = parts.map(({ key, name, about, value, see = null }, i) => {
    const title = about ? `${name}, ${about}` : name;
    return {
      key, name, about, value, text: percent ? `${percents[i]}%` : number(value).value,
      number: number(value), detail: percent ? `${title}, ${percents[i]}%` : title,
      spoken: [title, number(value).spoken, percent && `${percents[i]} percent`].filter(Boolean).join(', '), see,
    };
  });
  const most = Math.max(...parts.map((p) => p.value));
  const first = rows.filter((r) => r.value === most);
  const of = `${number(most).value} of ${textOf(number(total))}`;
  const head = { state: 'ready' as const, rows, note, see: null };
  if (first.length > 2) {
    const value = `${first.length} ${many}`;
    return { ...head, number: { value, unit: 'equally often', spoken: `${value} equally often` }, detail: `${of} each` };
  }
  if (first.length === 2) {
    // Days keep their capital, other words don't stand at the start.
    const value = listText([first[0].name, percent ? first[1].name.toLowerCase() : first[1].name]);
    return { ...head, number: { value, spoken: value }, detail: `${of} each` };
  }
  const [{ name, about, text }] = first;
  return {
    ...head, detail: about ? `${about}, ${of}` : of,
    number: percent ? { value: name, unit: text, spoken: `${name}, ${text.replace('%', ' percent')}` } : { value: name, spoken: name },
  };
}

export function repRangesSection({ ranges: [heavy, medium, light], withoutReps }: Tally): PartsSection | EmptySection {
  if (heavy + medium + light === 0) return { state: 'empty', text: 'No sets with reps in this time' };
  return partsOf({
    one: 'set', many: 'ranges', percent: true,
    parts: [
      { key: 'heavy', name: 'Heavy', about: '1 to 5 reps', value: heavy },
      { key: 'medium', name: 'Medium', about: '6 to 12 reps', value: medium },
      { key: 'light', name: 'Light', about: '13 and more reps', value: light },
    ],
    note: withoutReps > 0 ? 'Sets without reps are not counted here.' : null,
  });
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** By the day on the phone's calendar when it was done, not by the clock of today. */
export function weekdaysSection({ found }: Context): PartsSection | EmptySection {
  if (found.length === 0) return NO_WORKOUTS;
  const values = DAYS.map(() => 0);
  for (const { localDate } of found) {
    const [year, month, day] = localDate.split('-').map(Number);
    values[(new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7]++;
  }
  return partsOf({
    one: 'workout', many: 'days', percent: false,
    parts: DAYS.map((name, i) => ({ key: name.toLowerCase(), name, value: values[i] })),
  });
}

const GROUPS: readonly { key: string; name: string; muscles: readonly Muscle[] }[] = [
  { key: 'push', name: 'Push', muscles: ['chest', 'shoulders', 'triceps'] },
  { key: 'pull', name: 'Pull', muscles: ['back', 'biceps', 'forearms'] },
  { key: 'legs', name: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { key: 'core', name: 'Core', muscles: ['core'] },
];

/** Each set once, in the group of its main muscle: with halves for the others a bench press would be push twice. */
export function balanceSection(ctx: Context, { byExercise }: Tally): PartsSection | EmptySection {
  if (byExercise.size === 0) return NO_SETS;
  const { filter, shareOf } = ctx;
  /** What the opened list would say: there a secondary muscle of the group counts too. */
  const opened = (muscles: readonly Muscle[]) => {
    let sets = 0;
    for (const [exercise, counted] of byExercise) sets += (counted / shareOf(exercise)) * setShare({ ...filter, muscles }, exercise);
    return sets;
  };
  return partsOf({
    one: 'set', many: 'groups', percent: true,
    parts: GROUPS.map(({ key, name, muscles }) => {
      let value = 0;
      for (const [exercise, counted] of byExercise) if (muscles.includes(exercise.primaryMuscle)) value += counted;
      // Never more than what the filter of the tab lets through. An empty list would mean all muscles.
      const asked = filter.muscles.length === 0 ? muscles : muscles.filter((m) => filter.muscles.includes(m));
      const see = value > 0 && asked.length > 0 && opened(asked) === value ? seeFilter(ctx, ctx, { muscles: asked }) : null;
      return { key, name, value, see };
    }),
    note: 'Each set counts once, for its main muscle. Push: chest, shoulders and triceps. Pull: back, biceps and forearms.',
  });
}
