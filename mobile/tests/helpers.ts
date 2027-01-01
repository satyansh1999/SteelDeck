import { migrate } from '../src/db/migrations.ts';
import { openNodeDb } from '../src/db/nodeDb.ts';
import { saveRow, type Env } from '../src/db/rows.ts';

let ids = 0;
/** A phone for tests, with a clock that the test moves by hand. */
export function makePhone(deviceId: string, start = 1_000_000) {
  const clock = { t: start };
  const db = openNodeDb();
  migrate(db);
  const env: Env = { db, deviceId, now: () => clock.t, newId: () => `id-${++ids}` };
  return { env, db, clock };
}

export function addExercise(env: Env, name = 'Bench press'): string {
  return saveRow(env, 'exercises', { name, primary_muscle: 'chest', equipment: 'barbell', tracking: 'weight_reps' });
}

export function addWorkout(env: Env, exerciseId: string, sets: [number, number][], date = '2027-01-01') {
  const workout = saveRow(env, 'workouts', { name: 'Push', local_date: date, started_at: env.now(), ended_at: env.now() });
  const we = saveRow(env, 'workout_exercises', { workout_id: workout, exercise_id: exerciseId, position: 0 });
  const setIds = sets.map(([weight_kg, reps], position) =>
    saveRow(env, 'workout_sets', { workout_exercise_id: we, position, weight_kg, reps, completed_at: env.now() }));
  return { workout, we, setIds };
}
