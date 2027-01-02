import type { Db } from '../db/db.ts';
import { getSetting, setSetting } from '../db/rows.ts';

const KEY = 'last_backup_at';
export const REMIND_FROM = 3;

/** workoutsSince: finished workouts that are new or changed since then. */
export interface BackupStatus { lastAt: number | null; workoutsSince: number; remind: boolean }
export interface Unsaved { added: number; changed: number }

function lastBackup(db: Db): number | null {
  const stored = Number(getSetting(db, KEY) ?? '');
  return Number.isFinite(stored) && stored > 0 ? stored : null;
}

/** Finished workouts that the last backup does not have, or has with other values. */
export function unsavedWorkouts(db: Db): Unsaved {
  const at = lastBackup(db) ?? -1;
  // Deleted exercises and sets belong to it: removing one is a change of the workout.
  return db.get<{ added: number; changed: number }>(`
    SELECT COALESCE(SUM(is_new), 0) AS added, COALESCE(SUM(1 - is_new), 0) AS changed FROM (
      SELECT w.ended_at > ? OR w.created_at > ? AS is_new FROM workouts w
      WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL AND (
        w.ended_at > ? OR w.updated_at > ? OR w.id IN (
          SELECT we.workout_id FROM workout_exercises we LEFT JOIN workout_sets s ON s.workout_exercise_id = we.id
          WHERE we.updated_at > ? OR s.updated_at > ?)))`, [at, at, at, at, at, at])!;
}

/** "2 workouts are new, 1 was changed". Empty if everything is in the backup. */
export function unsavedText({ added, changed }: Unsaved): string {
  const workouts = (n: number) => (n === 1 ? '1 workout' : `${n} workouts`);
  const were = changed === 1 ? 'was' : 'were';
  if (added && changed) return `${workouts(added)} ${added === 1 ? 'is' : 'are'} new, ${changed} ${were} changed`;
  if (added) return `${workouts(added)} ${added === 1 ? 'is' : 'are'} not in a backup yet`;
  return changed ? `${workouts(changed)} ${were} changed since the last backup` : '';
}

export function backupStatus(db: Db): BackupStatus {
  const lastAt = lastBackup(db);
  const { added, changed } = unsavedWorkouts(db);
  const workoutsSince = added + changed;
  return { lastAt, workoutsSince, remind: workoutsSince >= REMIND_FROM };
}

/** at: the time of the file. Later changes are not in it. */
export function backupSaved(db: Db, at: number): void {
  setSetting(db, KEY, String(at));
}

/** A number for each day of the phone's calendar. UTC only so that every day has 24 hours. */
function dayNumber(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
}

/** "Last backup 3 days ago" */
export function backupText({ lastAt }: BackupStatus, now: number): string {
  if (lastAt === null) return 'No backup yet';
  const days = dayNumber(now) - dayNumber(lastAt);
  return `Last backup ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}`;
}
