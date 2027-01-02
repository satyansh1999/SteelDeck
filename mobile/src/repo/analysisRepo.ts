// Reads once what all sections of the tab Progress need. What counts is said in docs/specs/v2.0-product.md, 3.
import { analyse } from '../analytics/sections/analyse.ts';
import type { AnalysisData, AnalysisExercise, AnalysisWorkout } from '../analytics/sections/data.ts';
import type { Analysis, AnalysisInput } from '../analytics/sections/types.ts';
import type { Muscle, Tracking } from '../data/muscles.ts';
import type { Db } from '../db/db.ts';
import { readSettings } from '../settings.ts';

const FINISHED = 'w.ended_at IS NOT NULL AND w.deleted_at IS NULL';

/** All finished workouts with their counted sets. The exercises come on their own, or their names would be read for every set. */
export function readAnalysisData(db: Db): AnalysisData {
  const workouts = db.all<Omit<AnalysisWorkout, 'sets'>>(`
    SELECT w.id, w.local_date AS localDate, w.routine_id AS routineId, w.ended_at - w.started_at AS lengthMs
    FROM workouts w WHERE ${FINISHED} ORDER BY w.started_at, w.id`)
    .map((w): AnalysisWorkout => ({ ...w, sets: [] }));
  const byId = new Map(workouts.map((w) => [w.id, w]));
  const exercises = new Map(db.all<{ id: string; name: string; main: Muscle; secondary: string; tracking: Tracking }>(`
    SELECT id, name, primary_muscle AS main, secondary_muscles AS secondary, tracking FROM exercises`)
    .map(({ id, name, main, secondary, tracking }): [string, AnalysisExercise] =>
      [id, { exerciseId: id, name, tracking, primaryMuscle: main, secondaryMuscles: JSON.parse(secondary) as Muscle[] }]));
  const sets = db.all<{ workout: string; exercise: string; weightKg: number; reps: number; durationS: number }>(`
    SELECT we.workout_id AS workout, we.exercise_id AS exercise,
      COALESCE(s.weight_kg, 0) AS weightKg, COALESCE(s.reps, 0) AS reps, COALESCE(s.duration_s, 0) AS durationS
    FROM workout_sets s
    JOIN workout_exercises we ON we.id = s.workout_exercise_id
    JOIN workouts w ON w.id = we.workout_id
    WHERE s.completed_at IS NOT NULL AND s.set_type <> 'warmup' AND s.deleted_at IS NULL AND we.deleted_at IS NULL AND ${FINISHED}
    ORDER BY w.started_at, w.id, we.position, s.position`);
  for (const { workout, exercise: id, weightKg, reps, durationS } of sets) {
    const exercise = exercises.get(id);
    if (exercise) byId.get(workout)?.sets.push({ exercise, weightKg, reps, durationS });
  }
  const first = workouts.reduce<string | null>((day, w) => (day === null || w.localDate < day ? w.localDate : day), null);
  return { workouts, first };
}

/** Everything that the tab shows. With data from `readAnalysisData`, `analyse` does the same without the database. */
export function readAnalysis(db: Db, input: AnalysisInput): Analysis {
  return analyse(readAnalysisData(db), input, readSettings(db));
}
