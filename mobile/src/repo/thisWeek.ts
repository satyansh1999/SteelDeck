import { compareWeek } from '../analytics/overview.ts';
import { addDays, weekStart } from '../analytics/strength.ts';
import type { Db } from '../db/db.ts';
import { readSettings } from '../settings.ts';
import { listWorkouts } from './historyRepo.ts';

export interface ThisWeek {
  /** Finished workouts since Monday, and how many are the goal. */
  count: number;
  goal: number;
  volumeKg: number;
  sets: number;
  /** Average volume of the 4 weeks before. null as long as there are no 4 weeks, or nothing was lifted in them. */
  usualKg: number | null;
}

/** null before the first finished workout. */
export function readThisWeek(db: Db, today: string): ThisWeek | null {
  const first = db.get<{ date: string | null }>('SELECT MIN(local_date) AS date FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL')?.date;
  if (!first) return null;
  const monday = weekStart(today);
  const recent = listWorkouts(db, { limit: 1000, from: addDays(monday, -28), to: addDays(monday, 6) });
  const { thisWeek, average } = compareWeek(recent.map((w) => ({ localDate: w.localDate, value: w.volumeKg })), today);
  const now = recent.filter((w) => w.localDate >= monday);
  return {
    count: now.length,
    goal: readSettings(db).weeklyGoal,
    volumeKg: thisWeek,
    sets: now.reduce((n, w) => n + w.sets, 0),
    usualKg: weekStart(first) <= addDays(monday, -28) && average > 0 ? average : null,
  };
}
