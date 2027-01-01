import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { saveRow } from '../src/db/rows.ts';
import { getRoutine, routineFromWorkout } from '../src/repo/routineRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

test('a finished workout becomes a routine; warm-ups are not counted', () => {
  const { env, db } = makePhone('a');
  seedExercises(db);
  const { workout, we, setIds } = addWorkout(env, 'ex-bench-press', [[40, 10], [60, 8], [60, 8]]);
  saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
  saveRow(env, 'workout_exercises', { id: we, rest_seconds: 150 });
  const r = getRoutine(db, routineFromWorkout(env, workout))!;
  assert.equal(r.name, 'Push');
  assert.deepEqual(r.exercises, [{ exerciseId: 'ex-bench-press', name: 'Bench press', targetSets: 2, repMin: 8, repMax: 12, restSeconds: 150 }]);
});
test('an exercise with only warm-ups still gets one set', () => {
  const { env, db } = makePhone('a');
  seedExercises(db);
  const { workout, setIds } = addWorkout(env, 'ex-dip', [[0, 10]]);
  saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
  assert.equal(getRoutine(db, routineFromWorkout(env, workout))!.exercises[0].targetSets, 1);
});
