import type { Db } from '../db/db.ts';
import { deleteRow, saveRow, type Env } from '../db/rows.ts';
import { addExerciseToWorkout, addSetsFromLastTime, getWorkout, startWorkout } from './workoutRepo.ts';

export interface RoutineExercise { exerciseId: string; name: string; targetSets: number; repMin: number | null; repMax: number | null; restSeconds: number | null }
export interface Routine { id: string; name: string; exercises: RoutineExercise[] }
export interface RoutineInput { id?: string; name: string; exercises: Omit<RoutineExercise, 'name'>[] }

export function getRoutine(db: Db, id: string): Routine | null {
  const r = db.get<{ id: string; name: string }>('SELECT id, name FROM routines WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!r) return null;
  return { ...r, exercises: db.all<RoutineExercise>(`
    SELECT re.exercise_id AS exerciseId, e.name, re.target_sets AS targetSets, re.rep_min AS repMin, re.rep_max AS repMax, re.rest_seconds AS restSeconds
    FROM routine_exercises re JOIN exercises e ON e.id = re.exercise_id
    WHERE re.routine_id = ? AND re.deleted_at IS NULL ORDER BY re.position`, [id]) };
}

export function listRoutines(db: Db): Routine[] {
  return db.all<{ id: string }>('SELECT id FROM routines WHERE deleted_at IS NULL ORDER BY position, created_at').map((r) => getRoutine(db, r.id)!);
}

/** Saves the routine; its list of exercises is replaced by the given one. */
export function saveRoutine(env: Env, input: RoutineInput): string {
  const name = input.name.trim();
  if (!name) throw new Error('NAME_REQUIRED');
  if (input.exercises.length === 0) throw new Error('NO_EXERCISES');
  const id = input.id
    ? saveRow(env, 'routines', { id: input.id, name })
    : saveRow(env, 'routines', { name, position: listRoutines(env.db).length });
  for (const old of env.db.all<{ id: string }>('SELECT id FROM routine_exercises WHERE routine_id = ? AND deleted_at IS NULL', [id])) {
    deleteRow(env, 'routine_exercises', old.id);
  }
  input.exercises.forEach((e, position) => saveRow(env, 'routine_exercises', {
    routine_id: id, exercise_id: e.exerciseId, position, target_sets: e.targetSets,
    rep_min: e.repMin, rep_max: e.repMax, rest_seconds: e.restSeconds,
  }));
  return id;
}

export function startFromRoutine(env: Env, routineId: string, localDate: string): string {
  const routine = getRoutine(env.db, routineId)!;
  const workoutId = startWorkout(env, { name: routine.name, localDate, routineId });
  for (const e of routine.exercises) {
    const we = addExerciseToWorkout(env, workoutId, e.exerciseId, e.restSeconds);
    addSetsFromLastTime(env, we, e.targetSets);
  }
  return workoutId;
}

/** A new workout with the same exercises and the same number of sets, warm-ups as last time. */
export function repeatWorkout(env: Env, workoutId: string, localDate: string): string {
  const old = getWorkout(env.db, workoutId)!;
  const id = startWorkout(env, { name: old.name, localDate, routineId: old.routineId });
  for (const e of old.exercises) {
    const we = addExerciseToWorkout(env, id, e.exerciseId, e.restSeconds);
    addSetsFromLastTime(env, we, e.sets.filter((s) => s.setType !== 'warmup').length);
  }
  return id;
}

/** A finished workout as a routine: the same exercises, warm-ups not counted. */
export function routineFromWorkout(env: Env, workoutId: string): string {
  const workout = getWorkout(env.db, workoutId)!;
  return saveRoutine(env, {
    name: workout.name,
    exercises: workout.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      targetSets: Math.max(1, e.sets.filter((s) => s.setType !== 'warmup').length),
      repMin: 8,
      repMax: 12,
      restSeconds: e.restSeconds,
    })),
  });
}
