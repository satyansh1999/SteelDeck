import type { Db } from '../db/db.ts';
import type { WorkoutSummary } from './historyRepo.ts';

export interface MonthTotal { workouts: number; sets: number }

/** Every word must be found in the workout (name, note) or in one of its exercises (name, note). */
function matching(text: string): { sql: string; params: string[] } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return {
    sql: words.map(() => `AND (w.name LIKE ? ESCAPE '\\' OR w.notes LIKE ? ESCAPE '\\' OR EXISTS (
      SELECT 1 FROM workout_exercises x JOIN exercises e ON e.id = x.exercise_id
      WHERE x.workout_id = w.id AND x.deleted_at IS NULL AND (e.name LIKE ? ESCAPE '\\' OR x.notes LIKE ? ESCAPE '\\')))`).join(' '),
    params: words.flatMap((word) => Array<string>(4).fill(`%${word.replace(/[\\%_]/g, '\\$&')}%`)),
  };
}

// The same conditions as in listWorkouts.
const COUNTED_SETS = `
    LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
    LEFT JOIN workout_sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND s.set_type <> 'warmup'
    WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL`;

/** Like listWorkouts, but only those with all words of `text`. An empty text finds all. */
export function findWorkouts(db: Db, text: string, limit: number): WorkoutSummary[] {
  const { sql, params } = matching(text);
  const rows = db.all<Omit<WorkoutSummary, 'exercises' | 'durationS'> & { endedAt: number }>(`
    SELECT w.id, w.name, w.local_date AS localDate, w.started_at AS startedAt, w.ended_at AS endedAt,
      COUNT(s.id) AS sets, COALESCE(SUM(MAX(COALESCE(s.weight_kg, 0), 0) * COALESCE(s.reps, 0)), 0) AS volumeKg
    FROM workouts w ${COUNTED_SETS} ${sql}
    GROUP BY w.id ORDER BY w.started_at DESC LIMIT ?`, [...params, limit]);
  return rows.map(({ endedAt, ...w }) => ({
    ...w,
    durationS: Math.round((endedAt - w.startedAt) / 1000),
    exercises: db.all<{ name: string }>(`SELECT e.name FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
      WHERE we.workout_id = ? AND we.deleted_at IS NULL ORDER BY we.position`, [w.id]).map((e) => e.name),
  }));
}

/** By month, "2027-01", of the workouts that findWorkouts finds without a limit. */
export function monthTotals(db: Db, text: string): Map<string, MonthTotal> {
  const { sql, params } = matching(text);
  const rows = db.all<MonthTotal & { month: string }>(`
    SELECT substr(w.local_date, 1, 7) AS month, COUNT(DISTINCT w.id) AS workouts, COUNT(s.id) AS sets
    FROM workouts w ${COUNTED_SETS} ${sql} GROUP BY month`, params);
  return new Map(rows.map(({ month, workouts, sets }) => [month, { workouts, sets }]));
}
