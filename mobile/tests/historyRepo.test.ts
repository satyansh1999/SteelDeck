import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

test('history: newest first, pages, dates, totals without warm-ups', () => {
  const { env, db, clock } = makePhone('a');
  seedExercises(db);
  const ids: string[] = [];
  for (const d of ['2026-12-01', '2026-12-08', '2027-01-01']) {
    clock.t += 1_000_000;
    const { workout, setIds } = addWorkout(env, 'ex-bench-press', [[40, 10], [60, 8], [60, 7]], d);
    saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
    saveRow(env, 'workouts', { id: workout, ended_at: clock.t + 90_000 });
    ids.push(workout);
  }
  const all = listWorkouts(db, { limit: 10 });
  assert.deepEqual(all.map((w) => w.id), [...ids].reverse());
  assert.deepEqual({ ...all[0], id: '', startedAt: 0 }, { id: '', name: 'Push', localDate: '2027-01-01', startedAt: 0, durationS: 90, sets: 2, volumeKg: 900, exercises: ['Bench press'] });
  const page = listWorkouts(db, { limit: 2 });
  assert.deepEqual(listWorkouts(db, { limit: 2, before: page[1].startedAt }).map((w) => w.id), [ids[0]]);
  assert.deepEqual(listWorkouts(db, { limit: 10, from: '2026-12-02', to: '2026-12-31' }).map((w) => w.id), [ids[1]]);
  deleteRow(env, 'workouts', ids[1]);
  saveRow(env, 'workouts', { id: ids[0], ended_at: null });
  assert.deepEqual(listWorkouts(db, { limit: 10 }).map((w) => w.id), [ids[2]]);
});
test('a workout of machine-assisted and timed sets has volume 0, not less', () => {
  const { env, db } = makePhone('a');
  seedExercises(db);
  addWorkout(env, 'ex-pull-up', [[-20, 8]]);
  assert.equal(listWorkouts(db, { limit: 1 })[0].volumeKg, 0);
});
