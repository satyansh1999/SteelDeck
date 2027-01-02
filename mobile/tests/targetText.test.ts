import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DoneSet } from '../src/analytics/strength.ts';
import { targetText } from '../src/analytics/target.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { toKg } from '../src/format/format.ts';
import { targetSets } from '../src/repo/overviewRepo.ts';
import { doneSets } from '../src/repo/statsRepo.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

const last = (...sets: [number, number][]): DoneSet[] => sets.map(([weightKg, reps], i) =>
  ({ weightKg, reps, durationS: 0, workoutId: 'last', localDate: '2027-01-01', completedAt: i }));
const lines = (sets: DoneSet[], repMin = 8, repMax = 12) => {
  const t = targetText(sets, 'now', repMin, repMax, 2.5, 'kg');
  return t && [t.title, t.detail];
};

test('the four cases', () => {
  assert.deepEqual(lines(last([60, 12], [60, 12])), ['Try 62.5 kg × 8', 'All sets had 12 reps last time']);
  assert.deepEqual(lines(last([60, 10], [60, 8])), ['Try 60 kg × 9', 'One rep more than your weakest set']);
  assert.deepEqual(lines(last([60, 10], [60, 7])), ['Try 60 kg × 8', 'Last time a set had fewer than 8']);
  assert.deepEqual(lines(last([60, 12], [60, 12], [50, 12])), ['Try 60 kg × 12 in every set', 'One set was lighter last time']);
});
test('never says something untrue', () => {
  assert.equal(lines([]), null);
  assert.equal(lines(last([60, 14], [60, 12]))![1], 'All sets had 12 or more reps last time');
  assert.equal(lines(last([60, 12], [50, 12], [50, 9]))![1], 'Some sets were lighter last time');
  assert.deepEqual(lines(last([60, 11], [50, 12])), ['Try 60 kg × 12', 'One rep more than your weakest set']);
  assert.deepEqual(lines(last([100, 1]), 1, 1), ['Try 102.5 kg × 1', 'All sets had 1 rep last time']);
});
test('values for "Use", and no weight', () => {
  const t = targetText(last([60, 12], [60, 12]), 'now', 8, 12, 2.5, 'kg')!;
  assert.deepEqual([t.weightKg, t.reps, t.lastTopKg], [62.5, 8, 60]);
  assert.equal(lines(last([0, 12]))![0], 'Try 2.5 kg × 8');
  assert.equal(lines(last([0, 9]))![0], 'Try 0 kg × 10');
});
test('in pounds', () => {
  const t = targetText(last([toKg(135, 'lb'), 12]), 'now', 8, 12, toKg(5, 'lb'), 'lb')!;
  assert.equal(t.title, 'Try 140 lb × 8');
});

test('targetSets: drop sets and warm-ups do not prevent more weight', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  const { setIds } = addWorkout(env, bench, [[20, 10], [60, 12], [60, 12], [40, 15]]);
  saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
  saveRow(env, 'workout_sets', { id: setIds[3], set_type: 'drop' });
  clock.t += 1000;
  const now = addWorkout(env, bench, [[62.5, 5]], '2027-01-03').workout;
  assert.equal(doneSets(db, bench).length, 4);
  const sets = targetSets(db, bench, now);
  assert.deepEqual(sets.map((s) => [s.weightKg, s.reps]), [[60, 12], [60, 12]]);
  assert.equal(targetText(sets, now, 8, 12, 2.5, 'kg')!.title, 'Try 62.5 kg × 8');
});
test('targetSets: nothing deleted, unfinished, later or of another exercise', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  const { setIds } = addWorkout(env, bench, [[50, 8], [50, 9]], '2027-01-01');
  deleteRow(env, 'workout_sets', setIds[1]);
  clock.t += 1000;
  deleteRow(env, 'workouts', addWorkout(env, bench, [[55, 8]], '2027-01-02').workout);
  addWorkout(env, addExercise(env, 'Squat'), [[80, 5]], '2027-01-02');
  saveRow(env, 'workouts', { id: addWorkout(env, bench, [[57, 8]], '2027-01-02').workout, ended_at: null });
  clock.t += 1000;
  const now = addWorkout(env, bench, [[60, 8]], '2027-01-03').workout;
  clock.t += 1000;
  addWorkout(env, bench, [[65, 8]], '2027-01-04');
  assert.deepEqual(targetSets(db, bench, now).map((s) => s.weightKg), [50]);
});
