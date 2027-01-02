// The words of the filter: on its chips and on the line above the results.
import { spoken } from '../components/workout/spoken.ts';
import { formatDay } from '../format/date.ts';

/** One value to choose. `name` is what is shown. */
export interface FilterOption<Id extends string = string> { id: Id; name: string }
export interface FoundTotals { workouts: number; sets: number; volumeKg: number }

export const NO_ROUTINE_NAME = 'No routine';

export const muscleName = (muscle: string): string => muscle.charAt(0).toUpperCase() + muscle.slice(1);
export const routineName = (name: string, deleted: boolean): string => (deleted ? `${name} (deleted)` : name);

/** Names of the chosen values in the order of the options, and how many are no longer offered. */
function chosenNames(options: readonly FilterOption[], chosen: readonly string[]): { names: string[]; gone: number } {
  const names = options.filter((o) => chosen.includes(o.id)).map((o) => o.name);
  return { names, gone: chosen.length - names.length };
}

/** "Chest", "Chest +2"; null without a choice, then the chip shows its own name. */
export function chipText(options: readonly FilterOption[], chosen: readonly string[]): string | null {
  if (chosen.length === 0) return null;
  const { names } = chosenNames(options, chosen);
  if (names.length === 0) return `${chosen.length} chosen`;
  return chosen.length === 1 ? names[0] : `${names[0]} +${chosen.length - 1}`;
}

/** "Muscle: Chest, Back, Core", "Muscle: all". */
export function chipSpoken(title: string, options: readonly FilterOption[], chosen: readonly string[]): string {
  if (chosen.length === 0) return `${title}: all`;
  const { names, gone } = chosenNames(options, chosen);
  if (gone > 0) names.push(names.length > 0 ? `${gone} more` : `${gone} chosen`);
  return `${title}: ${names.join(', ')}`;
}

/** "14 Dec 2026", without the name of the day. */
const day = (date: string) => formatDay(date).replace(/^\w+, /, '');

/** "14 to 20 Dec 2026", "28 Dec 2026 to 3 Jan 2027". What both days share is said once. */
export function rangeText(from: string | null, to: string | null): string {
  if (from === null) return to === null ? 'All' : `Until ${day(to)}`;
  if (to === null) return `From ${day(from)}`;
  if (from === to) return day(from);
  const a = day(from).split(' ');
  const b = day(to).split(' ');
  const shared = a[2] !== b[2] ? 0 : a[1] !== b[1] ? 1 : 2;
  return `${a.slice(0, a.length - shared).join(' ')} to ${b.join(' ')}`;
}

const counted = (n: number, word: string) => {
  // Halves come from the secondary muscles.
  const shown = Math.round(n * 10) / 10;
  return `${shown.toLocaleString('en')} ${word}${shown === 1 ? '' : 's'}`;
};

/** "12 workouts · 46.5 sets · 8,400 kg". `volume` is formatVolume of volumeKg, as on the cards. */
export function resultText({ workouts, sets }: FoundTotals, volume: string): string {
  return [counted(workouts, 'workout'), counted(sets, 'set'), volume].join(' · ');
}

/** "12 workouts, 46.5 sets, 8,400 kilograms" */
export const resultSpoken = (totals: FoundTotals, volume: string): string => spoken(resultText(totals, volume));
