// R01: every set of a new exercise starts with its own values of last time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { saveRow, type Env } from '../src/db/rows.ts';
import { repeatWorkout, saveRoutine, startFromRoutine } from '../src/repo/routineRepo.ts';
import { previousSets } from '../src/repo/statsRepo.ts';
import {
  addExerciseToWorkout, addSet, addSetsFromLastTime, getWorkout, pairWithLastTime, startWorkout, updateSet, type SetType,
} from '../src/repo/workoutRepo.ts';
import { makePhone } from './helpers.ts';

const BENCH = 'ex-bench-press', DAY = '2027-01-01';
type Row = [type: SetType, weight: number | null, reps: number | null];
const W = (w: number, r: number): Row => ['warmup', w, r];
const S = (w: number, r: number): Row => ['working', w, r];
const D = (w: number, r: number): Row => ['drop', w, r];

/** A phone with one finished workout that has these sets of the bench press. */
function phone(...sets: Row[]) {
  const p = makePhone('a');
  seedExercises(p.db);
  const last = saveRow(p.env, 'workouts', { name: 'Push', local_date: '2026-12-25', started_at: p.clock.t, ended_at: p.clock.t });
  if (sets.length) done(p.env, last, BENCH, sets);
  p.clock.t += 1000;
  return { ...p, last };
}
function done(env: Env, workout: string, exercise: string, sets: Row[]) {
  const we = saveRow(env, 'workout_exercises', { workout_id: workout, exercise_id: exercise, position: 0 });
  sets.forEach(([set_type, weight_kg, reps], position) => saveRow(env, 'workout_sets', {
    workout_exercise_id: we, position, set_type, weight_kg, reps, rpe: 8, completed_at: env.now(),
  }));
}
type Phone = ReturnType<typeof phone>;
const STARTS: Record<string, (p: Phone, planned: number) => string> = {
  Start: ({ env }, targetSets) => startFromRoutine(env, saveRoutine(env, {
    name: 'Push', exercises: [{ exerciseId: BENCH, targetSets, repMin: 8, repMax: 12, restSeconds: null }],
  }), DAY),
  Repeat: ({ env, last }) => repeatWorkout(env, last, DAY),
  'Add exercise': ({ env }) => {
    const id = startWorkout(env, { name: '', localDate: DAY });
    addSetsFromLastTime(env, addExerciseToWorkout(env, id, BENCH));
    return id;
  },
};
const setsOf = (p: Phone, id: string) => getWorkout(p.db, id)!.exercises[0].sets;
const rows = (p: Phone, id: string): Row[] => setsOf(p, id).map((s) => [s.setType, s.weightKg, s.reps]);
const start = (p: Phone, planned: number) => rows(p, STARTS.Start(p, planned));

for (const [name, begin] of Object.entries(STARTS)) {
  test(`${name}: each set has its own values, warm-ups first, without RPE and tick`, () => {
    for (const last of [[S(60, 8), S(62.5, 6)], [W(40, 10), S(60, 8), S(62.5, 6)], [S(60, 8), D(45, 12)]]) {
      const p = phone(...last);
      const id = begin(p, last.filter(([type]) => type !== 'warmup').length);
      assert.deepEqual(rows(p, id), last);
      assert.deepEqual(setsOf(p, id).map((s) => [s.position, s.rpe, s.completedAt]), last.map((_, i) => [i, null, null]));
    }
  });
}
test('a routine with more sets than last time copies the last one, and warm-ups do not count', () => {
  assert.deepEqual(start(phone(W(40, 10), S(60, 8), S(60, 8)), 3), [W(40, 10), S(60, 8), S(60, 8), S(60, 8)]);
  assert.deepEqual(start(phone(W(40, 10), S(60, 8), S(62.5, 6)), 3), [W(40, 10), S(60, 8), S(62.5, 6), S(62.5, 6)]);
});
test('a routine with fewer sets takes the first ones', () => {
  assert.deepEqual(start(phone(S(60, 8), S(62.5, 6), S(65, 4)), 2), [S(60, 8), S(62.5, 6)]);
});
test('warm-ups that were done after a working set come first too', () => {
  assert.deepEqual(start(phone(S(60, 8), W(40, 10), S(62.5, 6)), 2), [W(40, 10), S(60, 8), S(62.5, 6)]);
});
test('never done: empty fields, and only warm-ups last time leaves the other sets empty', () => {
  const empty: Row = ['working', null, null];
  assert.deepEqual(start(phone(), 2), [empty, empty]);
  const p = phone();
  assert.deepEqual(rows(p, STARTS['Add exercise'](p, 0)), [empty]);
  assert.deepEqual(start(phone(W(40, 10)), 1), [W(40, 10), empty]);
});
test('repeating an older workout takes its number of sets and the values of the newest one', () => {
  const p = phone(S(60, 8), S(60, 8), S(60, 8));
  const newer = saveRow(p.env, 'workouts', { name: 'Push', local_date: '2026-12-28', started_at: p.clock.t, ended_at: p.clock.t });
  done(p.env, newer, BENCH, [W(40, 10), S(70, 5), S(72.5, 4)]);
  p.clock.t += 1000;
  assert.deepEqual(rows(p, repeatWorkout(p.env, p.last, DAY)), [W(40, 10), S(70, 5), S(72.5, 4), S(72.5, 4)]);
});
test('a time is kept', () => {
  const p = phone();
  const we = saveRow(p.env, 'workout_exercises', { workout_id: p.last, exercise_id: 'ex-plank', position: 1 });
  [45, 30].forEach((duration_s, position) => saveRow(p.env, 'workout_sets', { workout_exercise_id: we, position, duration_s, completed_at: p.clock.t }));
  const id = startWorkout(p.env, { name: '', localDate: DAY });
  addSetsFromLastTime(p.env, addExerciseToWorkout(p.env, id, 'ex-plank'));
  assert.deepEqual(setsOf(p, id).map((s) => s.durationS), [45, 30]);
});
test('"Add set" still copies the set above', () => {
  const p = phone(S(60, 8), S(62.5, 6));
  const id = STARTS.Start(p, 2);
  const { id: we, sets } = getWorkout(p.db, id)!.exercises[0];
  updateSet(p.env, sets[1].id, { weightKg: 65, reps: 5 });
  addSet(p.env, we);
  assert.deepEqual(rows(p, id), [S(60, 8), S(65, 5), S(65, 5)]);
});
test('"last time" pairs the sets of the same type', () => {
  const p = phone(W(40, 10), S(60, 8), S(62.5, 6));
  const last = previousSets(p.db, BENCH, startWorkout(p.env, { name: '', localDate: DAY }));
  const pairs = (...types: SetType[]) => pairWithLastTime(types.map((setType) => ({ setType })), last).map((s) => s && s.weightKg);
  assert.deepEqual(pairs('warmup', 'working', 'working'), [40, 60, 62.5]);
  assert.deepEqual(pairs('warmup', 'warmup', 'working', 'working'), [40, undefined, 60, 62.5]);
  assert.deepEqual(pairs('working', 'warmup', 'drop', 'working', 'working'), [60, 40, undefined, 62.5, undefined]);
  assert.deepEqual(pairWithLastTime([{ setType: 'working' }], []), [undefined]);
});
