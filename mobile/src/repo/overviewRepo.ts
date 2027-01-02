import type { Db } from '../db/db.ts';
import { addDays, type DoneSet } from '../analytics/strength.ts';

/** Exercises by number of finished workouts since `from`, most first, then by name. Deleted rows don't count. */
export function topExercises(db: Db, from: string, limit: number): { id: string; name: string; workouts: number }[] {
  return db.all<{ id: string; name: string; workouts: number }>(`
    SELECT e.id, e.name, COUNT(DISTINCT w.id) AS workouts
    FROM workout_exercises we
    JOIN workouts w ON w.id = we.workout_id
    JOIN exercises e ON e.id = we.exercise_id
    WHERE w.ended_at IS NOT NULL AND w.local_date >= ?
      AND we.deleted_at IS NULL AND w.deleted_at IS NULL AND e.deleted_at IS NULL
    GROUP BY e.id ORDER BY workouts DESC, e.name COLLATE NOCASE LIMIT ?`, [from, limit]);
}

// The same conditions as in statsRepo.ts.
const COUNTED_FROM = `
  FROM workout_sets s
  JOIN workout_exercises we ON we.id = s.workout_exercise_id
  JOIN workouts w ON w.id = we.workout_id
  JOIN exercises e ON e.id = we.exercise_id
  WHERE s.completed_at IS NOT NULL AND s.set_type <> 'warmup'
    AND s.deleted_at IS NULL AND we.deleted_at IS NULL AND w.deleted_at IS NULL`;

// The same columns as `doneSets`.
const COUNTED_SETS = `
  SELECT COALESCE(s.weight_kg, 0) AS weightKg, COALESCE(s.reps, 0) AS reps, COALESCE(s.duration_s, 0) AS durationS,
         w.local_date AS localDate, w.id AS workoutId, s.completed_at AS completedAt
  ${COUNTED_FROM}`;

/** Every counted set since `from` of the exercises with weight and reps, oldest first. */
export function recentSets(db: Db, from: string): DoneSet[] {
  return db.all<DoneSet & Record<string, never>>(`${COUNTED_SETS}
    AND e.tracking = 'weight_reps' AND w.local_date >= ?
    ORDER BY w.local_date, w.started_at, we.position, s.position`, [from]);
}

/**
 * The sets that count for the target of today, oldest first: no drop sets, and like
 * `previousSets` only finished workouts that began before the current one.
 */
export function targetSets(db: Db, exerciseId: string, currentWorkoutId: string): DoneSet[] {
  return db.all<DoneSet & Record<string, never>>(`${COUNTED_SETS}
    AND s.set_type = 'working' AND we.exercise_id = ? AND w.id <> ? AND w.ended_at IS NOT NULL
    AND w.started_at <= COALESCE((SELECT started_at FROM workouts WHERE id = ?), 9e15)
    ORDER BY w.started_at, we.position, s.position`, [exerciseId, currentWorkoutId, currentWorkoutId]);
}

export interface HistorySet { weightKg: number; reps: number; durationS: number; setType: 'working' | 'drop' }
export interface HistoryEntry { workoutId: string; name: string; localDate: string; sets: HistorySet[] }

/** The last `limit` finished workouts with counted sets of the exercise, newest first, each with its sets in order. */
export function exerciseHistory(db: Db, exerciseId: string, limit: number): HistoryEntry[] {
  const rows = db.all<HistorySet & { workoutId: string; name: string; localDate: string }>(`
    SELECT w.id AS workoutId, w.name, w.local_date AS localDate, s.set_type AS setType,
           COALESCE(s.weight_kg, 0) AS weightKg, COALESCE(s.reps, 0) AS reps, COALESCE(s.duration_s, 0) AS durationS
    ${COUNTED_FROM} AND we.exercise_id = ? AND w.ended_at IS NOT NULL
    ORDER BY w.started_at DESC, w.id, we.position, s.position`, [exerciseId]);
  const entries = new Map<string, HistoryEntry>();
  for (const { workoutId, name, localDate, ...set } of rows) {
    const entry = entries.get(workoutId) ?? { workoutId, name, localDate, sets: [] };
    entries.set(workoutId, entry);
    entry.sets.push(set);
  }
  return [...entries.values()].slice(0, limit);
}

/**
 * The exercises behind one number of `weeklyMuscleSets`: main muscle 1 per set, secondary 0.5, in
 * the week that starts on `monday`. Most sets first, then by name.
 */
export function muscleExercises(db: Db, muscle: string, monday: string): { id: string; name: string; sets: number }[] {
  const rows = db.all<{ id: string; name: string; main: string; secondary: string; n: number }>(`
    SELECT e.id, e.name, e.primary_muscle AS main, e.secondary_muscles AS secondary, COUNT(*) AS n
    ${COUNTED_FROM} AND w.local_date BETWEEN ? AND ?
    GROUP BY e.id ORDER BY e.name COLLATE NOCASE`, [monday, addDays(monday, 6)]);
  return rows.map(({ id, name, main, secondary, n }) => {
    const share = (main === muscle ? 1 : 0) + (JSON.parse(secondary) as string[]).filter((m) => m === muscle).length * 0.5;
    return { id, name, sets: n * share };
  }).filter((e) => e.sets > 0).sort((a, b) => b.sets - a.sets);
}
