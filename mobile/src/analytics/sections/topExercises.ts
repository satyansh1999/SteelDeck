import { seeFilter, type Context } from './data.ts';
import { NO_SETS } from './overTime.ts';
import type { Tally } from './tally.ts';
import { manyNumber, textOf } from './texts.ts';
import { TOP_AT_FIRST, type EmptySection, type TopExercisesSection } from './types.ts';

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The exercises by their counted sets, equal ones by name. */
export function topExercisesSection(ctx: Context, { byExercise }: Tally): TopExercisesSection | EmptySection {
  const rows = [...byExercise]
    // The id last: two exercises can have the same name, and their order must not change by itself.
    .sort(([a, sets], [b, others]) => others - sets || compare(a.name.toLowerCase(), b.name.toLowerCase()) || compare(a.exerciseId, b.exerciseId))
    .map(([{ exerciseId: key, name }, value]) => {
      const number = manyNumber(value, 'set');
      return { key, name, value, text: textOf(number), spoken: `${name}, ${number.spoken}` };
    });
  if (rows.length === 0) return NO_SETS;
  const [first] = rows;
  return {
    state: 'ready', rows, more: rows.length > TOP_AT_FIRST ? `Show all ${rows.length}` : null,
    number: manyNumber(first.value, 'set'), detail: first.name, see: seeFilter(ctx, ctx, { exerciseIds: [first.key] }),
  };
}
