import type { Db } from '../db/db.ts';
import { getSetting, setSetting } from '../db/rows.ts';

const KEY = 'last_backup_at';
const REMIND_FROM = 3;

export interface BackupStatus { lastAt: number | null; workoutsSince: number; remind: boolean }

export function backupStatus(db: Db): BackupStatus {
  const stored = Number(getSetting(db, KEY) ?? '');
  const lastAt = Number.isFinite(stored) && stored > 0 ? stored : null;
  const workoutsSince = db.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM workouts WHERE ended_at > ? AND deleted_at IS NULL', [lastAt ?? -1])!.n;
  return { lastAt, workoutsSince, remind: workoutsSince >= REMIND_FROM };
}

export function backupSaved(db: Db, now: number): void {
  setSetting(db, KEY, String(now));
}

/** A number for each day of the phone's calendar. UTC only so that every day has 24 hours. */
function dayNumber(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
}

/** "Last backup 3 days ago, 2 workouts since" */
export function backupText({ lastAt, workoutsSince }: BackupStatus, now: number): string {
  if (lastAt === null) return 'No backup yet';
  const days = dayNumber(now) - dayNumber(lastAt);
  const when = days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return `Last backup ${when}, ${workoutsSince} ${workoutsSince === 1 ? 'workout' : 'workouts'} since`;
}
