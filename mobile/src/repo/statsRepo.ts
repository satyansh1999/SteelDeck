// Read-only questions for the "previous" column and for all charts.
//
// A set COUNTS when it is ticked (completed_at), is not a warm-up, and neither
// it nor its exercise nor its workout is deleted.
import type { Db } from '../db/db.ts';
import type { DoneSet } from '../analytics/strength.ts';
import { weekStart } from '../analytics/strength.ts';

const COUNTED = `
  FROM workout_sets s
  JOIN workout_exercises we ON we.id = s.workout_exercise_id
  JOIN workouts w ON w.id = we.workout_id
  WHERE s.completed_at IS NOT NULL AND s.set_type <> 'warmup'
    AND s.deleted_at IS NULL AND we.deleted_at IS NULL AND w.deleted_at IS NULL`;

/** Every counted set of an exercise, oldest first. */
export function doneSets(db: Db, exerciseId: string): DoneSet[] {
  return db.all<DoneSet & Record<string, never>>(`
    SELECT COALESCE(s.weight_kg, 0) AS weightKg, COALESCE(s.reps, 0) AS reps, COALESCE(s.duration_s, 0) AS durationS,
           w.local_date AS localDate, w.id AS workoutId, s.completed_at AS completedAt
    ${COUNTED} AND we.exercise_id = ?
    ORDER BY w.started_at, we.position, s.position`, [exerciseId]);
}

export interface PreviousSet { weightKg: number | null; reps: number | null; durationS: number | null; setType: string }

/** All ticked sets (with warm-ups) of the latest earlier workout that has this exercise. */
export function previousSets(db: Db, exerciseId: string, currentWorkoutId: string): PreviousSet[] {
  const last = db.get<{ id: string }>(`
    SELECT we.id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
    WHERE we.exercise_id = ? AND w.id <> ? AND w.ended_at IS NOT NULL
      AND we.deleted_at IS NULL AND w.deleted_at IS NULL
      AND w.started_at <= COALESCE((SELECT started_at FROM workouts WHERE id = ?), 9e15)
      AND EXISTS (SELECT 1 FROM workout_sets s WHERE s.workout_exercise_id = we.id AND s.completed_at IS NOT NULL AND s.deleted_at IS NULL)
    ORDER BY w.started_at DESC, we.position LIMIT 1`, [exerciseId, currentWorkoutId, currentWorkoutId]);
  if (!last) return [];
  return db.all(`
    SELECT weight_kg AS weightKg, reps, duration_s AS durationS, set_type AS setType FROM workout_sets
    WHERE workout_exercise_id = ? AND completed_at IS NOT NULL AND deleted_at IS NULL ORDER BY position`, [last.id]);
}

/** Local dates with at least one finished workout, one entry per workout, oldest first. */
export function workoutDates(db: Db, from: string, to: string): string[] {
  return db.all<{ d: string }>(`
    SELECT local_date AS d FROM workouts
    WHERE ended_at IS NOT NULL AND deleted_at IS NULL AND local_date BETWEEN ? AND ? ORDER BY local_date`, [from, to]).map((r) => r.d);
}

/**
 * Hard sets per muscle and week: Monday -> muscle -> sets. The main muscle
 * counts 1, every secondary muscle 0.5.
 */
export function weeklyMuscleSets(db: Db, from: string, to: string): Map<string, Map<string, number>> {
  const rows = db.all<{ d: string; primary: string; secondary: string; n: number }>(`
    SELECT w.local_date AS d, e.primary_muscle AS "primary", e.secondary_muscles AS secondary, COUNT(*) AS n
    ${COUNTED.replace('WHERE', 'JOIN exercises e ON e.id = we.exercise_id WHERE')}
      AND w.local_date BETWEEN ? AND ?
    GROUP BY w.local_date, e.id`, [from, to]);
  const weeks = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const week = weekStart(r.d);
    const muscles = weeks.get(week) ?? new Map<string, number>();
    weeks.set(week, muscles);
    const add = (m: string, sets: number) => muscles.set(m, (muscles.get(m) ?? 0) + sets);
    add(r.primary, r.n);
    for (const m of JSON.parse(r.secondary) as string[]) add(m, r.n * 0.5);
  }
  return weeks;
}
