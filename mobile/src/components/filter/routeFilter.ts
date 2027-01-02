import { NO_FILTER, type WorkoutFilter } from '@/analytics/workoutFilter';
import { MUSCLES } from '@/data/muscles';
import { parseDay } from '@/format/date';
import type { FilterOptions } from '@/repo/filterRepo';

/** Parameters of /workouts. Lists are joined with a comma, missing = no limit. */
export type FilterParams = Partial<Record<keyof WorkoutFilter, string>>;
type RawParams = Partial<Record<keyof WorkoutFilter, string | string[]>>;

/** For router.push({ pathname: '/workouts', params: filterParams(filter) }). */
export function filterParams(filter: WorkoutFilter): FilterParams {
  const params: FilterParams = {};
  if (filter.from !== null) params.from = filter.from;
  if (filter.to !== null) params.to = filter.to;
  if (filter.muscles.length > 0) params.muscles = filter.muscles.join(',');
  if (filter.routineIds.length > 0) params.routineIds = filter.routineIds.join(',');
  if (filter.exerciseIds.length > 0) params.exerciseIds = filter.exerciseIds.join(',');
  return params;
}

const dayOf = (raw: string | string[] | undefined) => (typeof raw === 'string' && parseDay(raw) ? raw : null);

/** The offered ids that are named in the parameter. */
function idsOf<Id extends string>(raw: string | string[] | undefined, offered: readonly { id: Id }[]): Id[] {
  const named = String(raw ?? '').split(',');
  return offered.filter(({ id }) => named.includes(id)).map(({ id }) => id);
}

/** Values that are broken or not offered are left out: a limit that no chip can name would look like lost workouts. */
export function readFilterParams(raw: RawParams, options: FilterOptions): WorkoutFilter {
  const [from, to] = [dayOf(raw.from), dayOf(raw.to)];
  const turned = from !== null && to !== null && from > to;
  return {
    ...(turned ? NO_FILTER : { from, to }),
    muscles: idsOf(raw.muscles, MUSCLES.map((id) => ({ id }))),
    routineIds: idsOf(raw.routineIds, options.routines),
    exerciseIds: idsOf(raw.exerciseIds, options.exercises),
  };
}
