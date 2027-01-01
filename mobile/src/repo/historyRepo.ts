import type { Db } from '../db/db.ts';

export interface WorkoutSummary { id: string; name: string; localDate: string; startedAt: number; durationS: number; sets: number; volumeKg: number; exercises: string[] }

/** Finished workouts, newest first. For the next page pass startedAt of the last one as `before`. */
export function listWorkouts(db: Db, options: { limit: number; before?: number; from?: string; to?: string }): WorkoutSummary[] {
  const rows = db.all<Omit<WorkoutSummary, 'exercises' | 'durationS'> & { endedAt: number }>(`
    SELECT w.id, w.name, w.local_date AS localDate, w.started_at AS startedAt, w.ended_at AS endedAt,
      COUNT(s.id) AS sets, COALESCE(SUM(MAX(COALESCE(s.weight_kg, 0), 0) * COALESCE(s.reps, 0)), 0) AS volumeKg
    FROM workouts w
    LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
    LEFT JOIN workout_sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND s.set_type <> 'warmup'
    WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL AND w.started_at < ? AND w.local_date BETWEEN ? AND ?
    GROUP BY w.id ORDER BY w.started_at DESC LIMIT ?`,
    [options.before ?? 9e15, options.from ?? '0000-01-01', options.to ?? '9999-12-31', options.limit]);
  return rows.map(({ endedAt, ...w }) => ({
    ...w,
    durationS: Math.round((endedAt - w.startedAt) / 1000),
    exercises: db.all<{ name: string }>(`SELECT e.name FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
      WHERE we.workout_id = ? AND we.deleted_at IS NULL ORDER BY we.position`, [w.id]).map((e) => e.name),
  }));
}
