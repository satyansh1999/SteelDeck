import { muscleName, NO_ROUTINE_NAME, routineName, type FilterOption } from '../analytics/filterTexts.ts';
import { NO_ROUTINE } from '../analytics/workoutFilter.ts';
import { MUSCLES, type Muscle } from '../data/muscles.ts';
import type { Db } from '../db/db.ts';

export interface FilterOptions {
  muscles: FilterOption<Muscle>[];
  /** Routines in the order of the first tab, then deleted ones with a finished workout, then "No routine". */
  routines: FilterOption[];
  /** Those with a counted set in a finished workout, also archived ones, by name. */
  exercises: FilterOption[];
}

/** What can be chosen in the filters of Progress and History. */
export function filterOptions(db: Db): FilterOptions {
  const routines = db.all<{ id: string; name: string; deleted: number }>(`
    SELECT r.id, r.name, r.deleted_at IS NOT NULL AS deleted FROM routines r
    WHERE r.deleted_at IS NULL
      OR EXISTS (SELECT 1 FROM workouts w WHERE w.routine_id = r.id AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL)
    ORDER BY deleted, CASE WHEN r.deleted_at IS NULL THEN r.position END, CASE WHEN r.deleted_at IS NULL THEN r.created_at END, r.name COLLATE NOCASE`);
  const exercises = db.all<FilterOption>(`
    SELECT e.id, e.name FROM exercises e WHERE EXISTS (
      SELECT 1 FROM workout_exercises we
      JOIN workouts w ON w.id = we.workout_id AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL
      JOIN workout_sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND s.set_type <> 'warmup'
      WHERE we.exercise_id = e.id AND we.deleted_at IS NULL)
    ORDER BY e.name COLLATE NOCASE`);
  return {
    muscles: MUSCLES.map((id) => ({ id, name: muscleName(id) })),
    routines: [
      ...routines.map(({ id, name, deleted }) => ({ id, name: routineName(name, deleted === 1) })),
      { id: NO_ROUTINE, name: NO_ROUTINE_NAME },
    ],
    exercises,
  };
}
