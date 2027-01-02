import { useState } from 'react';
import { chipSpoken, chipText, rangeText, type FilterOption } from '@/analytics/filterTexts';
import { historyRange, PROGRESS_TIMES, type ProgressTime } from '@/analytics/progressTime';
import { NO_FILTER, type WorkoutFilter } from '@/analytics/workoutFilter';
import { FilterBar, type FilterChip } from '@/components/filter/FilterBar';
import { timeOf } from '@/components/filter/filterTime';
import { ChoiceSheet } from '@/components/ui';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { useToday } from '@/hooks/useToday';
import { filterOptions } from '@/repo/filterRepo';

type Props = {
  filter: WorkoutFilter;
  onChange: (next: WorkoutFilter) => void;
  /** With the chip "Time". Progress has its own chips for that. */
  withTime?: boolean;
  /** If more than the filter is emptied, such as a search. Else "Clear all" calls onChange. */
  onClearAll?: () => void;
};
type SheetKey = 'time' | 'muscle' | 'routine' | 'exercise';
/** From so many options on the sheet has a search field. */
const MANY = 10;

// "All" first: in the history it is the normal case.
const TIMES = [...PROGRESS_TIMES].sort((a, b) => Number(b.value === 'all') - Number(a.value === 'all'));

const sameValues = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v) => b.includes(v));

/** The filter bar with its sheets, for Progress, History and /workouts. */
export function WorkoutFilters({ filter, onChange, withTime = false, onClearAll }: Props) {
  const options = useFocusedQuery(filterOptions);
  const today = useToday();
  const [open, setOpen] = useState<SheetKey | null>(null);
  const close = () => setOpen(null);

  const chip = (key: SheetKey, name: string, values: readonly FilterOption[], chosen: readonly string[], none: Partial<WorkoutFilter>): FilterChip => ({
    key,
    name,
    value: chipText(values, chosen),
    spoken: chipSpoken(name, values, chosen),
    onOpen: () => setOpen(key),
    onClear: () => onChange({ ...filter, ...none }),
  });
  const timeText = rangeOrTime(filter, today);
  const chips = [
    chip('muscle', 'Muscle', options.muscles, filter.muscles, { muscles: [] }),
    chip('routine', 'Routine', options.routines, filter.routineIds, { routineIds: [] }),
    chip('exercise', 'Exercise', options.exercises, filter.exerciseIds, { exerciseIds: [] }),
  ];
  if (withTime) {
    chips.unshift({
      key: 'time',
      name: 'Time',
      value: timeText,
      spoken: `Time: ${timeText ?? 'all'}`,
      onOpen: () => setOpen('time'),
      onClear: () => onChange({ ...filter, from: null, to: null }),
    });
  }
  // Without the chip "Time" the dates are not ours to clear.
  const clearAll = onClearAll ?? (() => onChange(withTime ? NO_FILTER : { ...NO_FILTER, from: filter.from, to: filter.to }));

  /** What a sheet with several choices needs. Nothing changed: the list stays where it is. */
  const several = <Id extends string>(key: SheetKey, values: readonly FilterOption<Id>[], chosen: readonly Id[], set: (ids: Id[]) => Partial<WorkoutFilter>) => ({
    several: true as const,
    visible: open === key,
    options: values.map(({ id, name }) => ({ key: id, label: name, testID: `filter-${key}-${id}` })),
    values: chosen,
    onDone: (ids: Id[]) => { if (!sameValues(ids, chosen)) onChange({ ...filter, ...set(ids) }); },
    onClose: close,
    testID: `filter-${key}-sheet`,
  });
  return (
    <>
      <FilterBar chips={chips} onClearAll={clearAll} testID="filter-bar" />
      {withTime ? <TimeSheet visible={open === 'time'} today={today} filter={filter} onChange={onChange} onClose={close} /> : null}
      <ChoiceSheet
        title="Muscle"
        search={options.muscles.length >= MANY ? 'Find a muscle' : undefined}
        {...several('muscle', options.muscles, filter.muscles, (muscles) => ({ muscles }))}
      />
      <ChoiceSheet
        title="Routine"
        search={options.routines.length >= MANY ? 'Find a routine' : undefined}
        {...several('routine', options.routines, filter.routineIds, (routineIds) => ({ routineIds }))}
      />
      <ChoiceSheet
        title="Exercise"
        search={options.exercises.length >= MANY ? 'Find an exercise' : undefined}
        {...several('exercise', options.exercises, filter.exerciseIds, (exerciseIds) => ({ exerciseIds }))}
      />
    </>
  );
}

/** "4 weeks", or the days if they came from Progress. null = no limit. */
function rangeOrTime(filter: WorkoutFilter, today: string): string | null {
  if (filter.from === null && filter.to === null) return null;
  const time = timeOf(filter, today);
  return PROGRESS_TIMES.find((t) => t.value === time)?.label ?? rangeText(filter.from, filter.to);
}

/** One choice. Days that came from Progress are one more value until another one is chosen. */
function TimeSheet({ visible, today, filter, onChange, onClose }: Pick<Props, 'filter' | 'onChange'> & { visible: boolean; today: string; onClose: () => void }) {
  const time = timeOf(filter, today);
  const options: { key: ProgressTime | 'range'; label: string; testID: string }[] =
    TIMES.map(({ value, label }) => ({ key: value, label, testID: `filter-time-${value}` }));
  if (time === null) options.push({ key: 'range', label: rangeText(filter.from, filter.to), testID: 'filter-time-range' });
  return (
    <ChoiceSheet
      visible={visible}
      title="Time"
      options={options}
      value={time ?? 'range'}
      onChoose={(key) => { if (key !== 'range' && key !== time) onChange({ ...filter, ...historyRange(key, today) }); }}
      onClose={onClose}
      testID="filter-time-sheet"
    />
  );
}
