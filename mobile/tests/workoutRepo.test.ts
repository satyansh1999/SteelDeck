import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow } from '../src/db/rows.ts';
import {
  activeWorkoutId, addExerciseToWorkout, addSet, finishWorkout, getWorkout, moveExercise, setCompleted, startWorkout, updateSet,
} from '../src/repo/workoutRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

const DAY = '2027-01-01';
function phone() { const p = makePhone('a'); seedExercises(p.db); return p; }
function started() {
  const p = phone();
  const id = startWorkout(p.env, { name: 'Push', localDate: DAY });
  return { ...p, id, bench: addExerciseToWorkout(p.env, id, 'ex-bench-press', 120) };
}

test('start: only one active workout, and an empty name becomes Workout', () => {
  const { env, db } = phone();
  assert.equal(activeWorkoutId(db), null);
  const id = startWorkout(env, { name: ' ', localDate: DAY });
  assert.equal(activeWorkoutId(db), id);
  assert.equal(getWorkout(db, id)!.name, 'Workout');
  assert.throws(() => startWorkout(env, { name: 'x', localDate: DAY }), /WORKOUT_ACTIVE/);
  deleteRow(env, 'workouts', id); // discard
  assert.equal(activeWorkoutId(db), null);
  assert.equal(getWorkout(db, id), null);
});
test('exercises keep their order and can move', () => {
  const { env, db, id, bench } = started();
  const fly = addExerciseToWorkout(env, id, 'ex-cable-fly');
  const dip = addExerciseToWorkout(env, id, 'ex-dip');
  const order = () => getWorkout(db, id)!.exercises.map((e) => e.id);
  assert.deepEqual(order(), [bench, fly, dip]);
  moveExercise(env, dip, -1);
  assert.deepEqual(order(), [bench, dip, fly]);
  moveExercise(env, bench, -1); moveExercise(env, fly, 1); // already first and last
  assert.deepEqual(order(), [bench, dip, fly]);
  assert.equal(getWorkout(db, id)!.exercises[0].restSeconds, 120);
  assert.equal(getWorkout(db, id)!.exercises[1].name, 'Dip');
});
test('the first set is empty without history; the next ones copy the set before', () => {
  const { env, db, id, bench } = started();
  const first = addSet(env, bench);
  assert.equal(getWorkout(db, id)!.exercises[0].sets[0].weightKg, null);
  updateSet(env, first, { weightKg: 60, reps: 8, rpe: 8.5 });
  addSet(env, bench);
  const sets = getWorkout(db, id)!.exercises[0].sets;
  assert.deepEqual(sets.map((s) => [s.position, s.weightKg, s.reps, s.rpe, s.setType]), [[0, 60, 8, 8.5, 'working'], [1, 60, 8, null, 'working']]);
});
test('the first set comes from the previous workout', () => {
  const p = phone();
  addWorkout(p.env, 'ex-bench-press', [[57.5, 10], [60, 8]], '2026-12-25');
  p.clock.t += 1000;
  const id = startWorkout(p.env, { name: 'Push', localDate: DAY });
  addSet(p.env, addExerciseToWorkout(p.env, id, 'ex-bench-press'));
  const [s] = getWorkout(p.db, id)!.exercises[0].sets;
  assert.deepEqual([s.weightKg, s.reps, s.completedAt], [57.5, 10, null]);
});
test('updateSet changes only what is given, and null clears', () => {
  const { env, db, id, bench } = started();
  const s = addSet(env, bench);
  updateSet(env, s, { weightKg: 60, reps: 8 });
  updateSet(env, s, { reps: 9, setType: 'warmup' });
  updateSet(env, s, { weightKg: null });
  const [set] = getWorkout(db, id)!.exercises[0].sets;
  assert.deepEqual([set.weightKg, set.reps, set.setType], [null, 9, 'warmup']);
});
test('ticking needs reps or a time, and can be undone', () => {
  const { env, db, clock, id, bench } = started();
  const s = addSet(env, bench);
  assert.throws(() => setCompleted(env, s, true), /SET_EMPTY/);
  updateSet(env, s, { reps: 8 });
  clock.t += 50;
  setCompleted(env, s, true);
  assert.equal(getWorkout(db, id)!.exercises[0].sets[0].completedAt, clock.t);
  setCompleted(env, s, false);
  assert.equal(getWorkout(db, id)!.exercises[0].sets[0].completedAt, null);
});
test('finish removes what was not done', () => {
  const { env, db, clock, id, bench } = started();
  addExerciseToWorkout(env, id, 'ex-dip');
  assert.throws(() => finishWorkout(env, id), /WORKOUT_EMPTY/);
  const done = addSet(env, bench);
  updateSet(env, done, { weightKg: 60, reps: 8 });
  addSet(env, bench);
  setCompleted(env, done, true);
  clock.t += 3_600_000;
  finishWorkout(env, id);
  const w = getWorkout(db, id)!;
  assert.equal(w.endedAt, clock.t);
  assert.deepEqual(w.exercises.map((e) => e.sets.map((s) => s.id)), [[done]]);
  assert.equal(activeWorkoutId(db), null);
});
test('a deleted set does not come back, and the next one gets a later position', () => {
  const { env, db, id, bench } = started();
  const a = addSet(env, bench); const b = addSet(env, bench); 
  deleteRow(env, 'workout_sets', a);
  const c = addSet(env, bench);
  assert.deepEqual(getWorkout(db, id)!.exercises[0].sets.map((s) => s.id), [b, c]);
});
