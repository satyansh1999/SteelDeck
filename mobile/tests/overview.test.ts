import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareWeek } from '../src/analytics/overview.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow } from '../src/db/rows.ts';
import { topExercises } from '../src/repo/overviewRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

const v = (localDate: string, value: number) => ({ localDate, value });
test('compareWeek: this week against the 4 full weeks before', () => {
  const values = [v('2026-12-28', 100), v('2026-12-21', 200), v('2026-12-07', 200), v('2026-11-23', 999)];
  assert.deepEqual(compareWeek(values, '2027-01-01'), { thisWeek: 100, average: 100, percent: 0 });
  assert.deepEqual(compareWeek([...values, v('2027-01-01', 50)], '2027-01-01'), { thisWeek: 150, average: 100, percent: 50 });
  // 2026-11-30 is the first day that counts, 2026-11-29 the last that does not
  assert.equal(compareWeek([v('2026-11-30', 40), v('2026-11-29', 40)], '2027-01-01').average, 10);
});
test('compareWeek without earlier values', () => {
  assert.deepEqual(compareWeek([], '2027-01-01'), { thisWeek: 0, average: 0, percent: null });
  assert.deepEqual(compareWeek([v('2026-12-30', 10)], '2027-01-01'), { thisWeek: 10, average: 0, percent: null });
});
test('topExercises: by number of workouts, not sets', () => {
  const { env, db } = makePhone('a');
  seedExercises(db);
  addWorkout(env, 'ex-squat', [[80, 5]], '2026-06-01'); // too old
  addWorkout(env, 'ex-squat', [[80, 5], [80, 5], [80, 5]], '2026-12-01');
  for (const d of ['2026-12-02', '2026-12-04']) addWorkout(env, 'ex-bench-press', [[60, 8]], d);
  const gone = addWorkout(env, 'ex-dip', [[0, 8]], '2026-12-05');
  deleteRow(env, 'workouts', gone.workout);
  assert.deepEqual(topExercises(db, '2026-10-01', 5), [
    { id: 'ex-bench-press', name: 'Bench press', workouts: 2 }, { id: 'ex-squat', name: 'Squat', workouts: 1 }]);
  assert.equal(topExercises(db, '2026-10-01', 1).length, 1);
});
