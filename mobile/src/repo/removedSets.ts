import type { Db } from '../db/db.ts';
import { deleteRow, saveRow, type Env } from '../db/rows.ts';
import { setLabels, spokenSet, type SetType } from './workoutRepo.ts';

/** Nothing, if the exercise or the workout of the set is gone. */
function findSet(db: Db, id: string) {
  return db.get<{ deletedAt: number | null; endedAt: number | null }>(`
    SELECT s.deleted_at AS deletedAt, w.ended_at AS endedAt
    FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id JOIN workouts w ON w.id = we.workout_id
    WHERE s.id = ? AND we.deleted_at IS NULL AND w.deleted_at IS NULL`, [id]);
}

/**
 * Removes one set. `open`: whether the screen shows an open workout. False, and nothing changes, if
 * the screen is behind: a second tap before it is drawn again, or a workout that was just finished.
 */
export function removeSet(env: Env, id: string, open: boolean): boolean {
  const set = findSet(env.db, id);
  if (!set || set.deletedAt !== null || (set.endedAt === null) !== open) return false;
  deleteRow(env, 'workout_sets', id);
  return true;
}

/** A set removed from an open workout must not come back after "Finish": it may not be ticked. */
export function canRestoreSet(db: Db, id: string, open: boolean): boolean {
  const set = findSet(db, id);
  return !!set && set.deletedAt !== null && (set.endedAt === null) === open;
}

/** Brings sets back as they were. Returns the ids of those that could come back. */
export function restoreSets(env: Env, ids: readonly string[], open: boolean): string[] {
  const possible = ids.filter((id) => canRestoreSet(env.db, id, open));
  for (const id of possible) saveRow(env, 'workout_sets', { id, deleted_at: null });
  return possible;
}

/** What was brought back, for a screen reader: "Set 3 is back". */
export function restoredText(db: Db, ids: readonly string[]): string {
  if (ids.length !== 1) return `${ids.length} sets are back`;
  const sets = db.all<{ id: string; setType: SetType }>(`
    SELECT id, set_type AS setType FROM workout_sets
    WHERE deleted_at IS NULL AND workout_exercise_id = (SELECT workout_exercise_id FROM workout_sets WHERE id = ?)
    ORDER BY position, created_at`, [ids[0]]);
  const i = sets.findIndex((set) => set.id === ids[0]);
  const name = i < 0 ? 'set' : spokenSet(sets[i].setType, setLabels(sets)[i]);
  return `${name[0].toUpperCase()}${name.slice(1)} is back`;
}
