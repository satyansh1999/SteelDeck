import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareWithBefore } from '../src/analytics/compare.ts';
import { compareWeek } from '../src/analytics/overview.ts';
import { recordTimeline, repMaxTable, repRanges } from '../src/analytics/records.ts';
import { sessionPoints } from '../src/analytics/strength.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { averages, listBodyWeights, saveBodyWeight } from '../src/repo/bodyWeightRepo.ts';
import { recentSets, topExercises } from '../src/repo/overviewRepo.ts';
import { doneSets } from '../src/repo/statsRepo.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

const v = (localDate: string, value: number) => ({ localDate, value });

test('compareWeek: one week on both sides of New Year', () => {
  // Monday 2026-12-28 to Sunday 2027-01-03
  const values = [v('2026-12-27', 400), v('2026-12-28', 10), v('2027-01-03', 20), v('2027-01-04', 999)];
  assert.deepEqual(compareWeek(values, '2027-01-02'), { thisWeek: 30, average: 100, percent: -70 });
  assert.deepEqual(compareWeek(values, '2027-01-04'), { thisWeek: 999, average: 107.5, percent: 829 });
});
test('compareWeek: percent is whole, never -0, and -100 for an empty week', () => {
  assert.equal(compareWeek([v('2026-12-21', 4000), v('2026-12-28', 999)], '2027-01-01').percent, 0);
  assert.equal(compareWeek([v('2026-12-21', 400)], '2027-01-01').percent, -100);
});

test('zero weight: no estimate, but more reps are a record', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  addWorkout(env, bench, [[0, 8]]);
  clock.t += 1000;
  const second = addWorkout(env, bench, [[0, 10]], '2027-01-08').workout;
  const sets = doneSets(db, bench);
  assert.deepEqual(recordTimeline(sets).map((r) => [r.weightKg, r.reps, r.kinds]), [[0, 10, ['reps_at_weight']]]);
  assert.deepEqual(repMaxTable(sets).at(-1), { reps: 10, weightKg: 0, localDate: '2027-01-08' });
  const compared = compareWithBefore(sessionPoints(sets), second)!;
  assert.deepEqual([compared.volumeDiffKg, compared.e1rmDiffKg], [0, null]);
});
test('two workouts on one day are compared with each other', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  const morning = addWorkout(env, bench, [[60, 8]]).workout;
  clock.t += 1000;
  const evening = addWorkout(env, bench, [[60, 10]]).workout;
  const points = sessionPoints(doneSets(db, bench));
  assert.equal(compareWithBefore(points, morning)!.before, null);
  const compared = compareWithBefore(points, evening)!;
  assert.deepEqual([compared.before!.workoutId, compared.volumeDiffKg], [morning, 120]);
  assert.equal(topExercises(db, '2027-01-01', 5)[0].workouts, 2);
});

test('topExercises: once per workout, by name for equal counts, nothing deleted or open', () => {
  const { env, db } = makePhone('a');
  const [squat, bench, curl, row, dip] = ['Squat', 'bench press', 'Curl', 'Row', 'Dip'].map((n) => addExercise(env, n));
  const { workout } = addWorkout(env, squat, [[80, 5]]);
  saveRow(env, 'workout_exercises', { workout_id: workout, exercise_id: squat, position: 1 });
  addWorkout(env, bench, [[60, 8]]);
  deleteRow(env, 'workout_exercises', addWorkout(env, curl, [[10, 8]]).we);
  addWorkout(env, row, [[50, 8]]);
  deleteRow(env, 'exercises', row);
  saveRow(env, 'workouts', { id: addWorkout(env, dip, [[5, 8]]).workout, ended_at: null });
  assert.deepEqual(topExercises(db, '2027-01-01', 5).map((e) => [e.name, e.workouts]), [['bench press', 1], ['Squat', 1]]);
});
test('recentSets: the same columns as doneSets, without deleted, open and warm-up sets', () => {
  const { env, db } = makePhone('a');
  const bench = addExercise(env);
  const { setIds } = addWorkout(env, bench, [[20, 10], [60, 8], [60, 7], [60, 6], [40, 15]]);
  saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
  deleteRow(env, 'workout_sets', setIds[2]);
  saveRow(env, 'workout_sets', { id: setIds[3], completed_at: null });
  saveRow(env, 'workout_sets', { id: setIds[4], set_type: 'drop' });
  const sets = recentSets(db, '2027-01-01');
  assert.deepEqual(sets, doneSets(db, bench));
  assert.deepEqual(repRanges(sets), { low: 0, middle: 1, high: 1 });
});

test('body weight: the second entry of a day replaces the first, in the same row', () => {
  const { env, db } = makePhone('a');
  const first = saveBodyWeight(env, '2027-01-01', 80);
  assert.equal(saveBodyWeight(env, '2027-01-01', 82), first);
  assert.equal(db.all('SELECT id FROM body_weights').length, 1);
  assert.deepEqual(averages(listBodyWeights(db)), [{ localDate: '2027-01-01', value: 82 }]);
});
test('body weight: 20 and 400 are allowed, a refused value changes nothing', () => {
  const { env, db } = makePhone('a');
  saveBodyWeight(env, '2027-01-01', 20);
  saveBodyWeight(env, '2027-01-02', 400);
  for (const kg of [0, 19.9, 400.1, Infinity]) assert.throws(() => saveBodyWeight(env, '2027-01-01', kg), /WEIGHT_INVALID/);
  assert.deepEqual(listBodyWeights(db).map((b) => b.weightKg), [20, 400]);
});
test('body weight: averages over New Year, without deleted entries', () => {
  const { env, db } = makePhone('a');
  for (const [day, kg] of [['2026-12-26', 90], ['2026-12-27', 80], ['2026-12-30', 60], ['2027-01-02', 82]] as const) saveBodyWeight(env, day, kg);
  deleteRow(env, 'body_weights', 'bw-2026-12-30');
  assert.deepEqual(averages(listBodyWeights(db)).at(-1), { localDate: '2027-01-02', value: 81 });
});
