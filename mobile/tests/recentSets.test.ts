import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { recentSets } from '../src/repo/overviewRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

test('counted sets of all weight exercises since a date', () => {
  const { env, db } = makePhone('a');
  seedExercises(db);
  addWorkout(env, 'ex-squat', [[80, 5]], '2026-11-30');
  const { setIds } = addWorkout(env, 'ex-squat', [[40, 10], [80, 5]], '2026-12-01');
  saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
  addWorkout(env, 'ex-bench-press', [[60, 8]], '2026-12-02');
  addWorkout(env, 'ex-pull-up', [[0, 8]], '2026-12-03');
  deleteRow(env, 'workouts', addWorkout(env, 'ex-bench-press', [[70, 1]], '2026-12-04').workout);
  assert.deepEqual(recentSets(db, '2026-12-01').map((s) => [s.weightKg, s.reps, s.localDate]), [[80, 5, '2026-12-01'], [60, 8, '2026-12-02']]);
});
