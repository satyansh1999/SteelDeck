import type { Db } from '../db/db.ts';
import { deleteRow, saveRow, type Env } from '../db/rows.ts';
import { activeWorkoutId } from './workoutRepo.ts';

export const TRASH_DAYS = 30;
const DAY = 86_400_000;
/** Before this file existed, the rows of one workout were deleted a few milliseconds after each other. */
const SAME_ACTION_MS = 1000;

export interface DeletedWorkout { id: string; name: string; localDate: string; deletedAt: number }

/** Deletes a workout with one time for all its rows, so that restoreWorkout knows what belongs together. */
export function deleteWorkout(env: Env, id: string): void {
  const at = env.now();
  deleteRow({ ...env, now: () => at }, 'workouts', id);
}

/** Finished workouts that were deleted in the last 30 days, the latest first. */
export function deletedWorkouts(db: Db, now: number): DeletedWorkout[] {
  return db.all<DeletedWorkout & Record<string, never>>(`
    SELECT id, name, local_date AS localDate, deleted_at AS deletedAt FROM workouts
    WHERE deleted_at > ? AND ended_at IS NOT NULL ORDER BY deleted_at DESC, started_at DESC`, [now - TRASH_DAYS * DAY]);
}

/** Brings a workout back, with what was deleted together with it. What was deleted earlier stays away. */
export function restoreWorkout(env: Env, id: string): void {
  const at = env.db.get<{ at: number | null }>('SELECT deleted_at AS at FROM workouts WHERE id = ?', [id])?.at;
  if (at === undefined || at === null) return;
  bringBack(env, id, at - SAME_ACTION_MS, at);
}

/** A discarded workout is running again after that, so there must be no other one. */
export function canRestoreDiscarded(db: Db, id: string): boolean {
  const workout = db.get<{ deletedAt: number | null; endedAt: number | null }>(
    'SELECT deleted_at AS deletedAt, ended_at AS endedAt FROM workouts WHERE id = ?', [id]);
  return !!workout && workout.deletedAt !== null && workout.endedAt === null && activeWorkoutId(db) === null;
}

/** Brings a discarded workout back as it was. False, and nothing changes, if it can't come back. */
export function restoreDiscarded(env: Env, id: string): boolean {
  if (!canRestoreDiscarded(env.db, id)) return false;
  const { at } = env.db.get<{ at: number }>('SELECT deleted_at AS at FROM workouts WHERE id = ?', [id])!;
  // deleteWorkout gave all rows this time. A set that was removed just before stays away.
  bringBack(env, id, at, at);
  return true;
}

function bringBack(env: Env, id: string, from: number, at: number): void {
  const exercises = env.db.all<{ id: string }>(
    'SELECT id FROM workout_exercises WHERE workout_id = ? AND deleted_at BETWEEN ? AND ?', [id, from, at]);
  for (const exercise of exercises) {
    const sets = env.db.all<{ id: string }>(
      'SELECT id FROM workout_sets WHERE workout_exercise_id = ? AND deleted_at BETWEEN ? AND ?', [exercise.id, from, at]);
    saveRow(env, 'workout_exercises', { id: exercise.id, deleted_at: null });
    for (const set of sets) saveRow(env, 'workout_sets', { id: set.id, deleted_at: null });
  }
  saveRow(env, 'workouts', { id, deleted_at: null });
}
