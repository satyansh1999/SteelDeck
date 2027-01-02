// U.* are the checks of docs/test-plans/steps-26-36.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { perWeek } from '../src/analytics/consistency.ts';
import { addDays } from '../src/analytics/strength.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { exerciseHistory, muscleExercises, targetSets } from '../src/repo/overviewRepo.ts';
import { weeklyMuscleSets, workoutDates } from '../src/repo/statsRepo.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

const BENCH = 'ex-bench-press';

test('U.7 targetSets ignores sets that were not ticked', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  const { setIds } = addWorkout(env, bench, [[60, 12], [70, 3]]);
  saveRow(env, 'workout_sets', { id: setIds[1], completed_at: null });
  clock.t += 1000;
  const now = addWorkout(env, bench, [[60, 1]]).workout;
  assert.deepEqual(targetSets(db, bench, now).map((s) => s.weightKg), [60]);
});

test('U.11 muscleExercises', () => {
  const { env, db } = makePhone('a');
  seedExercises(db);
  const bench = addWorkout(env, BENCH, [[20, 10], [60, 8], [60, 8], [60, 8], [60, 8]], '2026-12-28');
  saveRow(env, 'workout_sets', { id: bench.setIds[0], set_type: 'warmup' });
  deleteRow(env, 'workout_sets', bench.setIds[4]);
  addWorkout(env, 'ex-triceps-pushdown', [[20, 10], [20, 10]], '2027-01-03');
  addWorkout(env, 'ex-triceps-pushdown', [[20, 10]], '2026-12-27'); // the Sunday before
  addWorkout(env, 'ex-triceps-pushdown', [[20, 10]], '2027-01-04'); // the Monday after
  const list = muscleExercises(db, 'triceps', '2026-12-28');
  assert.deepEqual(list, [
    { id: 'ex-triceps-pushdown', name: 'Triceps pushdown', sets: 2 }, { id: BENCH, name: 'Bench press', sets: 1.5 }]);
  assert.equal(list.reduce((n, e) => n + e.sets, 0), 3.5);
  assert.equal(weeklyMuscleSets(db, '2026-12-28', '2027-01-03').get('2026-12-28')!.get('triceps'), 3.5);
  assert.deepEqual(muscleExercises(db, 'calves', '2026-12-28'), []);
});

test('U.13 one week on both sides of New Year', () => {
  const { env, db } = makePhone('a');
  const bench = addExercise(env);
  for (const day of ['2026-12-29', '2027-01-01']) addWorkout(env, bench, [[60, 8]], day);
  const dates = workoutDates(db, '2026-10-12', '2027-01-04');
  const weeks = perWeek(dates, '2026-10-12', '2027-01-02');
  assert.equal(weeks.length, 12);
  assert.deepEqual(weeks.at(-1), { week: '2026-12-28', count: 2 });
  assert.deepEqual(perWeek(dates, '2026-10-19', '2027-01-04').at(-1), { week: '2027-01-04', count: 0 });
});

test('U.23 exerciseHistory', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  const add = (sets: [number, number][], day: string) => { clock.t += 1000; return addWorkout(env, bench, sets, day); };
  for (let i = 0; i < 21; i++) add([[50, 8]], addDays('2026-11-01', i));
  const last = add([[20, 10], [62.5, 10], [40, 12]], '2026-12-31');
  saveRow(env, 'workout_sets', { id: last.setIds[0], set_type: 'warmup' });
  saveRow(env, 'workout_sets', { id: last.setIds[2], set_type: 'drop' });
  const again = saveRow(env, 'workout_exercises', { workout_id: last.workout, exercise_id: bench, position: 1 });
  saveRow(env, 'workout_sets', { workout_exercise_id: again, position: 0, weight_kg: 55, reps: 6, completed_at: clock.t });
  deleteRow(env, 'workouts', add([[70, 1]], '2027-01-01').workout);
  const warmup = add([[20, 5]], '2027-01-01');
  saveRow(env, 'workout_sets', { id: warmup.setIds[0], set_type: 'warmup' });
  saveRow(env, 'workouts', { id: add([[80, 1]], '2027-01-02').workout, ended_at: null });

  const list = exerciseHistory(db, bench, 20);
  assert.equal(list.length, 20);
  assert.deepEqual(list[0], { workoutId: last.workout, name: 'Push', localDate: '2026-12-31', sets: [
    { weightKg: 62.5, reps: 10, durationS: 0, setType: 'working' },
    { weightKg: 40, reps: 12, durationS: 0, setType: 'drop' },
    { weightKg: 55, reps: 6, durationS: 0, setType: 'working' }] });
  assert.deepEqual([list[1].localDate, list[19].localDate], ['2026-11-21', '2026-11-03']);
});
