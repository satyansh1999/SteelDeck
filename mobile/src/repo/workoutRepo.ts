import type { Db, SqlValue } from '../db/db.ts';
import type { Tracking } from '../data/muscles.ts';
import { deleteRow, saveRow, type Env } from '../db/rows.ts';
import { previousSets, type PreviousSet } from './statsRepo.ts';

export type SetType = 'warmup' | 'working' | 'drop';
export interface WorkoutSet { id: string; position: number; setType: SetType; weightKg: number | null; reps: number | null; durationS: number | null; rpe: number | null; completedAt: number | null }
export interface WorkoutExercise { id: string; exerciseId: string; name: string; tracking: Tracking; position: number; restSeconds: number | null; notes: string | null; sets: WorkoutSet[] }
export interface Workout { id: string; name: string; routineId: string | null; localDate: string; startedAt: number; endedAt: number | null; notes: string | null; exercises: WorkoutExercise[] }

export function activeWorkoutId(db: Db): string | null {
  return db.get<{ id: string }>('SELECT id FROM workouts WHERE ended_at IS NULL AND deleted_at IS NULL ORDER BY started_at DESC LIMIT 1')?.id ?? null;
}

export function startWorkout(env: Env, input: { name: string; localDate: string; routineId?: string | null }): string {
  if (activeWorkoutId(env.db)) throw new Error('WORKOUT_ACTIVE');
  return saveRow(env, 'workouts', { name: input.name.trim() || 'Workout', local_date: input.localDate, routine_id: input.routineId ?? null, started_at: env.now() });
}

export function getWorkout(db: Db, id: string): Workout | null {
  const w = db.get<Omit<Workout, 'exercises'> & Record<string, SqlValue>>(`
    SELECT id, name, routine_id AS routineId, local_date AS localDate, started_at AS startedAt, ended_at AS endedAt, notes
    FROM workouts WHERE id = ? AND deleted_at IS NULL`, [id]);
  if (!w) return null;
  const exercises = db.all<Omit<WorkoutExercise, 'sets'>>(`
    SELECT we.id, we.exercise_id AS exerciseId, e.name, e.tracking, we.position, we.rest_seconds AS restSeconds, we.notes
    FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
    WHERE we.workout_id = ? AND we.deleted_at IS NULL ORDER BY we.position, we.created_at`, [id]);
  return {
    ...w,
    exercises: exercises.map((e) => ({
      ...e,
      sets: db.all<WorkoutSet>(`
        SELECT id, position, set_type AS setType, weight_kg AS weightKg, reps, duration_s AS durationS, rpe, completed_at AS completedAt
        FROM workout_sets WHERE workout_exercise_id = ? AND deleted_at IS NULL ORDER BY position, created_at`, [e.id]),
    })),
  };
}

export function addExerciseToWorkout(env: Env, workoutId: string, exerciseId: string, restSeconds: number | null = null): string {
  const last = env.db.get<{ p: number | null }>('SELECT MAX(position) AS p FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL', [workoutId])!.p;
  return saveRow(env, 'workout_exercises', { workout_id: workoutId, exercise_id: exerciseId, position: last === null ? 0 : last + 1, rest_seconds: restSeconds });
}

export function moveExercise(env: Env, workoutExerciseId: string, direction: -1 | 1): void {
  const me = env.db.get<{ workout_id: string }>('SELECT workout_id FROM workout_exercises WHERE id = ?', [workoutExerciseId]);
  if (!me) return;
  const list = getWorkout(env.db, me.workout_id)!.exercises.map((e) => e.id);
  const i = list.indexOf(workoutExerciseId);
  const j = i + direction;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((id, position) => saveRow(env, 'workout_exercises', { id, position }));
}

/** New set, filled from the set before it, else from the same set of the previous workout. */
export function addSet(env: Env, workoutExerciseId: string): string {
  const we = env.db.get<{ workout_id: string; exercise_id: string }>('SELECT workout_id, exercise_id FROM workout_exercises WHERE id = ?', [workoutExerciseId])!;
  const sets = getWorkout(env.db, we.workout_id)!.exercises.find((e) => e.id === workoutExerciseId)!.sets;
  const from = sets.at(-1) ?? previousSets(env.db, we.exercise_id, we.workout_id)[0];
  // Also behind the removed ones: "Undo" brings them back to their old place, before the new set.
  const last = env.db.get<{ p: number | null }>('SELECT MAX(position) AS p FROM workout_sets WHERE workout_exercise_id = ?', [workoutExerciseId])!.p;
  return saveRow(env, 'workout_sets', {
    workout_exercise_id: workoutExerciseId, position: last === null ? 0 : last + 1,
    weight_kg: from?.weightKg ?? null, reps: from?.reps ?? null, duration_s: from?.durationS ?? null,
  });
}

/**
 * The sets of a new exercise, each with the values and the type of the same set of last time: first
 * its warm-ups, then `planned` other sets. Without `planned` as many as last time. More than last
 * time: copies of the last one. Never done before: empty. Never without any set.
 */
export function addSetsFromLastTime(env: Env, workoutExerciseId: string, planned?: number): void {
  const we = env.db.get<{ workout_id: string; exercise_id: string }>('SELECT workout_id, exercise_id FROM workout_exercises WHERE id = ?', [workoutExerciseId])!;
  const last = previousSets(env.db, we.exercise_id, we.workout_id);
  const warmups = last.filter((s) => s.setType === 'warmup');
  const others = last.filter((s) => s.setType !== 'warmup');
  const count = Math.max(planned ?? others.length, warmups.length ? 0 : 1);
  const sets = [...warmups, ...Array.from({ length: count }, (_, i) => others[i] ?? others.at(-1))];
  sets.forEach((from, position) => saveRow(env, 'workout_sets', {
    workout_exercise_id: workoutExerciseId, position, set_type: from?.setType ?? 'working',
    weight_kg: from?.weightKg ?? null, reps: from?.reps ?? null, duration_s: from?.durationS ?? null,
  }));
}

/** "Last time" for each set: the first working set has the first working set of last time, and so on for each type. */
export function pairWithLastTime(sets: Pick<WorkoutSet, 'setType'>[], last: PreviousSet[]): (PreviousSet | undefined)[] {
  const seen = new Map<SetType, number>();
  return sets.map(({ setType }) => {
    const n = seen.get(setType) ?? 0;
    seen.set(setType, n + 1);
    return last.filter((s) => s.setType === setType)[n];
  });
}

/** What stands before each set. Only working sets are numbered. */
export function setLabels(sets: readonly Pick<WorkoutSet, 'setType'>[]): string[] {
  let n = 0;
  return sets.map(({ setType }) => {
    if (setType === 'warmup') return 'W';
    if (setType === 'drop') return 'D';
    n += 1;
    return String(n);
  });
}

/** As a screen reader should say it, inside a sentence: "set 3", "warm-up set". */
export function spokenSet(setType: SetType, label: string): string {
  if (setType === 'warmup') return 'warm-up set';
  if (setType === 'drop') return 'drop set';
  return `set ${label}`;
}

export type SetPatch = Partial<Pick<WorkoutSet, 'setType' | 'weightKg' | 'reps' | 'durationS' | 'rpe'>>;

export function updateSet(env: Env, id: string, patch: SetPatch): void {
  const columns: Record<keyof SetPatch, string> = { setType: 'set_type', weightKg: 'weight_kg', reps: 'reps', durationS: 'duration_s', rpe: 'rpe' };
  const values: Record<string, SqlValue> = { id };
  for (const key of Object.keys(patch) as (keyof SetPatch)[]) values[columns[key]] = patch[key] ?? null;
  saveRow(env, 'workout_sets', values);
}

export function setCompleted(env: Env, id: string, completed: boolean): void {
  if (completed) {
    const s = env.db.get<{ reps: number | null; duration_s: number | null }>('SELECT reps, duration_s FROM workout_sets WHERE id = ?', [id])!;
    if (!s.reps && !s.duration_s) throw new Error('SET_EMPTY');
  }
  saveRow(env, 'workout_sets', { id, completed_at: completed ? env.now() : null });
}

/** Ends the workout and removes sets that were never ticked. */
export function finishWorkout(env: Env, id: string): void {
  const w = getWorkout(env.db, id)!;
  if (!w.exercises.some((e) => e.sets.some((s) => s.completedAt !== null))) throw new Error('WORKOUT_EMPTY');
  for (const e of w.exercises) {
    const open = e.sets.filter((s) => s.completedAt === null);
    if (open.length === e.sets.length) deleteRow(env, 'workout_exercises', e.id);
    else for (const s of open) deleteRow(env, 'workout_sets', s.id);
  }
  saveRow(env, 'workouts', { id, ended_at: env.now() });
}
