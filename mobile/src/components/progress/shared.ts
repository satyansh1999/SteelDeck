// What the sections of Progress have in common.
import { chipText } from '@/analytics/filterTexts';
import { SECTIONS, type Range, type Reading as Shown, type SectionKey } from '@/analytics/sections/types';
import type { WorkoutFilter } from '@/analytics/workoutFilter';
import type { Reading } from '@/components/charts/useReading';
import { filterParams } from '@/components/filter/routeFilter';
import { useOpen } from '@/hooks/useOpen';
import type { FilterOptions } from '@/repo/filterRepo';

/** What each section gets besides its numbers. timeText: "3 months". */
export interface CardProps<Section> { section: Section; filterText: string; timeText: string }
export type Kind = 'week' | 'month';

/** For a section without data: hooks need something to look at, nobody sees it. */
export const AT_REST: Shown = { number: { value: '', spoken: '' }, detail: null, see: null };

export const sectionName = (key: SectionKey): string => SECTIONS.find((s) => s.key === key)?.name ?? '';
export const sectionId = (key: SectionKey): string => `progress-${key.replace('_', '-')}`;

/** Says what the band in a chart is, below what the section has to say. */
export const noteWith = (note: string | null | undefined, range: Range | null | undefined): string | undefined =>
  [note, range && `The band is your range, ${range.min} to ${range.max} sets a week.`].filter(Boolean).join('\n') || undefined;

/** "Volume, 13 weeks" */
export const chartTitle = (name: string, count: number, kind: Kind): string => `${name}, ${count} ${kind}${count === 1 ? '' : 's'}`;

/** "Chest +1 · Push", empty without a filter. */
export function filterText(filter: WorkoutFilter, options: FilterOptions): string {
  return [
    chipText(options.muscles, filter.muscles),
    chipText(options.routines, filter.routineIds),
    chipText(options.exercises, filter.exerciseIds),
  ].filter(Boolean).join(' · ');
}

/** Opens the list of what is behind a number. */
export function useSeeWorkouts(): (filter: WorkoutFilter) => void {
  const open = useOpen();
  return (filter) => open({ pathname: '/workouts', params: filterParams(filter) });
}

/** In the middle of a sentence: "week of 14 Dec 2026", but "December 2026". */
const inside = (title: string) => title.replace(/^(Week|This)/, (word) => word.toLowerCase());

/**
 * The texts and the button of a card for what is read, chosen, or at rest. The button follows only the
 * choice: while a finger moves it must not come and go.
 */
export function useShown(rest: Shown, items: readonly (Shown & { key: string })[], reading: Reading, timeText: string) {
  const see = useSeeWorkouts();
  const at = items.find((i) => i.key === reading.at) ?? rest;
  const chosen = items.find((i) => i.key === reading.chosen);
  const target = (chosen ?? rest).see;
  return {
    number: at.number,
    detail: at.detail ?? undefined,
    onSeeWorkouts: target ? () => see(target) : undefined,
    seeWorkoutsOf: inside(chosen?.detail ?? timeText),
  };
}
