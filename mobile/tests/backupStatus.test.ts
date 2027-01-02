import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backupSaved, backupStatus } from '../src/backup/backupStatus.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

test('counts finished workouts since the last backup and reminds from 3 on', () => {
  const { env, db, clock } = makePhone('a');
  const ex = addExercise(env);
  assert.deepEqual(backupStatus(db), { lastAt: null, workoutsSince: 0, remind: false });
  addWorkout(env, ex, [[60, 8]]);
  addWorkout(env, ex, [[60, 8]]);
  assert.deepEqual(backupStatus(db), { lastAt: null, workoutsSince: 2, remind: false });
  const { workout } = addWorkout(env, ex, [[60, 8]]);
  assert.deepEqual(backupStatus(db), { lastAt: null, workoutsSince: 3, remind: true });

  clock.t += 10;
  backupSaved(db, clock.t);
  assert.deepEqual(backupStatus(db), { lastAt: clock.t, workoutsSince: 0, remind: false });

  const saved = clock.t;
  clock.t += 10;
  addWorkout(env, ex, [[60, 8]]);
  assert.deepEqual(backupStatus(db), { lastAt: saved, workoutsSince: 1, remind: false });
  deleteRow(env, 'workouts', workout); // from before the backup
  assert.equal(backupStatus(db).workoutsSince, 1);
});

test('an open or deleted workout does not count', () => {
  const { env, db } = makePhone('a');
  const { workout } = addWorkout(env, addExercise(env), [[60, 8]]);
  deleteRow(env, 'workouts', workout);
  saveRow(env, 'workouts', { name: 'Open', local_date: '2027-01-02', started_at: env.now() });
  assert.equal(backupStatus(db).workoutsSince, 0);
});
