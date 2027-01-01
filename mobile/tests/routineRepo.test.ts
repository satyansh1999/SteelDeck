import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow } from '../src/db/rows.ts';
import { getRoutine, listRoutines, repeatWorkout, saveRoutine, startFromRoutine } from '../src/repo/routineRepo.ts';
import { getWorkout } from '../src/repo/workoutRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

function phone() { const p = makePhone('a'); seedExercises(p.db); return p; }
const ex = (exerciseId: string, targetSets = 3) => ({ exerciseId, targetSets, repMin: 8, repMax: 12, restSeconds: 90 });

test('save, list and edit', () => {
  const { env, db } = phone();
  const push = saveRoutine(env, { name: ' Push ', exercises: [ex('ex-bench-press'), ex('ex-dip', 2)] });
  saveRoutine(env, { name: 'Pull', exercises: [ex('ex-pull-up')] });
  assert.deepEqual(listRoutines(db).map((r) => r.name), ['Push', 'Pull']);
  assert.deepEqual(getRoutine(db, push)!.exercises[1], { ...ex('ex-dip', 2), name: 'Dip' });
  saveRoutine(env, { id: push, name: 'Push A', exercises: [ex('ex-dip'), ex('ex-cable-fly')] });
  assert.deepEqual(getRoutine(db, push)!.exercises.map((e) => e.name), ['Dip', 'Cable fly']);
  assert.deepEqual(listRoutines(db).map((r) => r.name), ['Push A', 'Pull']); // the order stays
  deleteRow(env, 'routines', push);
  assert.deepEqual(listRoutines(db).map((r) => r.name), ['Pull']);
});
test('rules', () => {
  const { env } = phone();
  assert.throws(() => saveRoutine(env, { name: '', exercises: [ex('ex-dip')] }), /NAME_REQUIRED/);
  assert.throws(() => saveRoutine(env, { name: 'x', exercises: [] }), /NO_EXERCISES/);
});
test('starting a routine adds its sets, filled from last time', () => {
  const { env, db, clock } = phone();
  addWorkout(env, 'ex-bench-press', [[60, 8]], '2026-12-25');
  clock.t += 1000;
  const r = saveRoutine(env, { name: 'Push', exercises: [ex('ex-bench-press', 3), ex('ex-dip', 2)] });
  const w = getWorkout(db, startFromRoutine(env, r, '2027-01-01'))!;
  assert.equal(w.name, 'Push'); assert.equal(w.routineId, r); assert.equal(w.localDate, '2027-01-01');
  assert.deepEqual(w.exercises.map((e) => [e.name, e.sets.length, e.restSeconds]), [['Bench press', 3, 90], ['Dip', 2, 90]]);
  assert.deepEqual(w.exercises[0].sets.map((s) => [s.weightKg, s.reps, s.completedAt]), Array(3).fill([60, 8, null]));
});
test('repeating a workout', () => {
  const { env, db, clock } = phone();
  const { workout } = addWorkout(env, 'ex-bench-press', [[60, 8], [60, 7]], '2026-12-25');
  clock.t += 1000;
  const w = getWorkout(db, repeatWorkout(env, workout, '2027-01-01'))!;
  assert.notEqual(w.id, workout);
  assert.equal(w.exercises[0].sets.length, 2);
  assert.equal(w.endedAt, null);
});
