import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDoneText, nextUp } from '../src/analytics/nextUp.ts';
import { shadeOf } from '../src/analytics/shade.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { findWorkouts, monthTotals } from '../src/repo/historySearch.ts';
import { routinesLastDone } from '../src/repo/nextUpRepo.ts';
import { readThisWeek } from '../src/repo/thisWeek.ts';
import { deletedWorkouts, deleteWorkout, restoreWorkout } from '../src/repo/trashRepo.ts';
import { getWorkout } from '../src/repo/workoutRepo.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

const DAY = 86_400_000;

test('K.1 next up: never done first, then the longest ago', () => {
  const { env, db, clock } = makePhone('a');
  const routines = ['Push', 'Pull', 'Legs'].map((name, position) => ({ id: saveRow(env, 'routines', { name, position }) }));
  const [push, pull, legs] = routines.map((r) => r.id);
  const bench = addExercise(env);
  const done = (routine_id: string, date: string) => {
    clock.t += DAY;
    const { workout } = addWorkout(env, bench, [[60, 8]], date);
    saveRow(env, 'workouts', { id: workout, routine_id });
    return workout;
  };
  const next = () => nextUp(routines, routinesLastDone(db))?.id;
  assert.equal(nextUp([], new Map()), null);
  assert.equal(next(), push, 'nothing done: the first');
  done(push, '2026-12-01');
  assert.equal(next(), pull);
  done(legs, '2026-12-02');
  assert.equal(next(), pull, 'never done comes before done');
  const last = done(pull, '2026-12-03');
  assert.equal(next(), push);
  done(push, '2026-12-04');
  assert.equal(next(), legs);
  assert.equal(routinesLastDone(db).get(push)?.localDate, '2026-12-04', 'the last one, not the first');
  deleteRow(env, 'workouts', last);
  assert.equal(next(), pull, 'a deleted workout does not count');
  const open = done(pull, '2026-12-05');
  saveRow(env, 'workouts', { id: open, ended_at: null });
  assert.equal(next(), pull, 'an open workout does not count');
});

test('K.2 when a routine was last done', () => {
  assert.equal(lastDoneText(undefined, '2027-01-02'), 'Not done yet');
  assert.equal(lastDoneText('2027-01-02', '2027-01-02'), 'Last done today');
  assert.equal(lastDoneText('2027-01-01', '2027-01-02'), 'Last done yesterday');
  assert.equal(lastDoneText('2026-12-28', '2027-01-02'), 'Last done 5 days ago');
  assert.equal(lastDoneText('2026-03-01', '2026-04-01'), 'Last done 31 days ago');
});

function history() {
  const { env, db, clock } = makePhone('a', Date.UTC(2026, 11, 1));
  const bench = addExercise(env, 'Bench press');
  const squat = addExercise(env, 'Squat');
  const a = addWorkout(env, bench, [[40, 10], [60, 8], [60, 7]], '2026-12-01');
  saveRow(env, 'workout_sets', { id: a.setIds[0], set_type: 'warmup' });
  clock.t += 10 * DAY;
  const b = addWorkout(env, squat, [[100, 5]], '2026-12-11');
  saveRow(env, 'workouts', { id: b.workout, name: 'Legs 50%', notes: 'Felt_good' });
  clock.t += 25 * DAY;
  const c = addWorkout(env, bench, [[62.5, 8]], '2027-01-05');
  saveRow(env, 'workout_exercises', { id: c.we, notes: 'Elbows in' });
  return { env, db, clock, a, b, c };
}

test('K.3 the search', () => {
  const { env, db, a, b, c } = history();
  const found = (text: string) => findWorkouts(db, text, 10).map((w) => w.id);
  assert.deepEqual(findWorkouts(db, '', 10), listWorkouts(db, { limit: 10 }), 'an empty search is the list');
  assert.deepEqual(findWorkouts(db, '  ', 2), listWorkouts(db, { limit: 2 }));
  assert.deepEqual(found('BENCH'), [c.workout, a.workout]);
  assert.deepEqual(found('legs'), [b.workout]);
  assert.deepEqual(found('push elbows'), [c.workout], 'every word, in different places');
  assert.deepEqual(found('push squat'), []);
  assert.deepEqual(found('50%'), [b.workout]);
  assert.deepEqual(found('%'), [b.workout], 'an ordinary character');
  assert.deepEqual(found('t_g'), [b.workout]);
  assert.deepEqual(found('_'), [b.workout]);
  assert.deepEqual(found('\\'), []);
  assert.deepEqual(findWorkouts(db, 'bench', 1).map((w) => w.id), [c.workout]);
  deleteRow(env, 'workout_exercises', c.we);
  assert.deepEqual(found('bench'), [a.workout], 'a deleted exercise is not found');
  deleteRow(env, 'workouts', a.workout);
  assert.deepEqual(found('bench'), []);
});

test('K.4 totals of the months', () => {
  const { env, db, c } = history();
  assert.deepEqual([...monthTotals(db, '')].sort(), [['2026-12', { workouts: 2, sets: 3 }], ['2027-01', { workouts: 1, sets: 1 }]]);
  assert.deepEqual([...monthTotals(db, 'bench')].sort(), [['2026-12', { workouts: 1, sets: 2 }], ['2027-01', { workouts: 1, sets: 1 }]]);
  deleteRow(env, 'workout_exercises', c.we);
  assert.deepEqual(monthTotals(db, '').get('2027-01'), { workouts: 1, sets: 0 }, 'a workout without sets is still a workout');
});

test('K.5 a deleted workout comes back with its sets', () => {
  const { env, db, clock, a } = history();
  deleteRow(env, 'workout_sets', a.setIds[2]);
  clock.t += 5000;
  const before = getWorkout(db, a.workout);
  deleteWorkout(env, a.workout);
  assert.equal(getWorkout(db, a.workout), null);
  clock.t += 5000;
  restoreWorkout(env, a.workout);
  assert.deepEqual(getWorkout(db, a.workout), before);
  assert.equal(before?.exercises[0].sets.length, 2, 'the set that was deleted earlier stays away');
  restoreWorkout(env, a.workout); // not deleted: nothing happens
  assert.deepEqual(getWorkout(db, a.workout), before);

  // As before this feature: every row has its own time.
  deleteRow({ ...env, now: () => (clock.t += 3) }, 'workouts', a.workout);
  restoreWorkout(env, a.workout);
  assert.deepEqual(getWorkout(db, a.workout), before);
});

test('K.6 recently deleted', () => {
  const { env, db, clock, a, b, c } = history();
  deleteWorkout(env, a.workout);
  clock.t += 20 * DAY;
  deleteWorkout(env, b.workout);
  saveRow(env, 'workouts', { id: c.workout, ended_at: null });
  deleteWorkout(env, c.workout);
  const ids = () => deletedWorkouts(db, clock.t).map((w) => w.id);
  assert.deepEqual(ids(), [b.workout, a.workout], 'not the discarded one');
  assert.deepEqual(deletedWorkouts(db, clock.t)[0], { id: b.workout, name: 'Legs 50%', localDate: '2026-12-11', deletedAt: clock.t });
  clock.t += 11 * DAY;
  assert.deepEqual(ids(), [b.workout]);
  restoreWorkout(env, b.workout);
  assert.deepEqual(ids(), []);
});

test('K.7 how dark a day is', () => {
  assert.deepEqual([0, 4, 9, 10, 18, 19, 27].map((sets) => shadeOf(true, sets, 27)), [1, 1, 1, 2, 2, 3, 3]);
  assert.equal(shadeOf(false, 0, 27), 0);
  assert.equal(shadeOf(true, 5, 5), 3, 'one day alone');
  assert.equal(shadeOf(true, 0, 0), 3, 'only workouts without sets');
});

test('K.1b this week: volume, sets, goal and the usual week', () => {
  const { env, db, clock } = makePhone('a');
  const bench = addExercise(env);
  const today = '2027-01-06'; // a Wednesday
  assert.equal(readThisWeek(db, today), null, 'before the first workout');
  addWorkout(env, bench, [[100, 10]], '2027-01-03');
  addWorkout(env, bench, [[50, 10], [50, 10]], '2027-01-04');
  assert.deepEqual(readThisWeek(db, today), { count: 1, goal: 3, volumeKg: 1000, sets: 2, usualKg: null }, 'no four weeks yet');
  addWorkout(env, bench, [[100, 30]], '2026-12-07');
  assert.equal(readThisWeek(db, today)?.usualKg, 1000, '4000 in four weeks');
  clock.t += 1;
  const open = addWorkout(env, bench, [[500, 10]], today);
  saveRow(env, 'workouts', { id: open.workout, ended_at: null });
  assert.equal(readThisWeek(db, today)?.volumeKg, 1000, 'the open workout does not count');
  assert.equal(readThisWeek(db, '2027-01-11')?.count, 0, 'a new week starts on Monday');
});
