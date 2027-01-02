import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { canRestoreSet, removeSet, restoredText, restoreSets } from '../src/repo/removedSets.ts';
import { previousSets } from '../src/repo/statsRepo.ts';
import {
  addExerciseToWorkout, addSet, finishWorkout, getWorkout, pairWithLastTime, setCompleted, setLabels, spokenSet, startWorkout, updateSet,
} from '../src/repo/workoutRepo.ts';
import { NO_OFFER, stillPossible, undoText, withOneMore } from '../src/undoOffer.ts';
import { addWorkout, makePhone } from './helpers.ts';

/** An open workout with bench press: three sets of 60, 61, 62 kg. */
function started(count = 3) {
  const p = makePhone('a');
  seedExercises(p.db);
  const id = startWorkout(p.env, { name: 'Push', localDate: '2027-01-01' });
  const bench = addExerciseToWorkout(p.env, id, 'ex-bench-press');
  const ids = Array.from({ length: count }, (_, i) => {
    const set = addSet(p.env, bench);
    updateSet(p.env, set, { weightKg: 60 + i, reps: 8 });
    p.clock.t += 10;
    return set;
  });
  const sets = () => getWorkout(p.db, id)!.exercises.find((e) => e.id === bench)?.sets ?? [];
  const order = () => sets().map((s) => s.id);
  return { ...p, id, bench, ids, sets, order };
}

test('a set in the middle goes and comes back exactly as it was', () => {
  const { env, clock, ids, sets, order } = started();
  updateSet(env, ids[1], { setType: 'drop', rpe: 8.5, weightKg: 42.5, reps: 11 });
  setCompleted(env, ids[1], true);
  const before = sets();
  clock.t += 500;
  assert.equal(removeSet(env, ids[1], true), true);
  assert.deepEqual(order(), [ids[0], ids[2]]);
  clock.t += 500;
  assert.deepEqual(restoreSets(env, [ids[1]], true), [ids[1]]);
  assert.deepEqual(sets(), before, 'values, type, RPE, time of the tick and place');
});

test('the only set and the last set', () => {
  const one = started(1);
  removeSet(one.env, one.ids[0], true);
  assert.deepEqual(one.order(), []);
  restoreSets(one.env, one.ids, true);
  assert.deepEqual(one.order(), one.ids);
  const { env, ids, order } = started();
  removeSet(env, ids[2], true);
  assert.deepEqual(order(), ids.slice(0, 2));
  restoreSets(env, [ids[2]], true);
  assert.deepEqual(order(), ids);
});

test('removing the same set twice removes one: a second tap before the card is drawn again', () => {
  const { env, clock, ids, order, db } = started();
  assert.equal(removeSet(env, ids[2], true), true);
  const at = db.get('SELECT updated_at, deleted_at FROM workout_sets WHERE id = ?', [ids[2]]);
  clock.t += 50;
  assert.equal(removeSet(env, ids[2], true), false);
  assert.deepEqual(db.get('SELECT updated_at, deleted_at FROM workout_sets WHERE id = ?', [ids[2]]), at, 'nothing is written');
  assert.deepEqual(order(), ids.slice(0, 2));
});

test('sets added in the meantime stay behind the ones that come back', () => {
  const { env, ids, order } = started();
  removeSet(env, ids[2], true);
  removeSet(env, ids[1], true);
  const a = addSet(env, env.db.get<{ we: string }>('SELECT workout_exercise_id AS we FROM workout_sets WHERE id = ?', [ids[0]])!.we);
  const b = addSet(env, env.db.get<{ we: string }>('SELECT workout_exercise_id AS we FROM workout_sets WHERE id = ?', [ids[0]])!.we);
  assert.deepEqual(order(), [ids[0], a, b]);
  restoreSets(env, [ids[2], ids[1]], true);
  assert.deepEqual(order(), [...ids, a, b]);
});

test('a new set copies the last one that is left, and the first one again the last workout', () => {
  const p = makePhone('a');
  seedExercises(p.db);
  addWorkout(p.env, 'ex-bench-press', [[57.5, 10]], '2026-12-25');
  p.clock.t += 1000;
  const id = startWorkout(p.env, { name: 'Push', localDate: '2027-01-01' });
  const bench = addExerciseToWorkout(p.env, id, 'ex-bench-press');
  const first = addSet(p.env, bench);
  updateSet(p.env, first, { weightKg: 60, reps: 8 });
  const second = addSet(p.env, bench);
  updateSet(p.env, second, { weightKg: 100, reps: 1 });
  const values = () => getWorkout(p.db, id)!.exercises[0].sets.map((s) => [s.weightKg, s.reps]);
  removeSet(p.env, second, true);
  addSet(p.env, bench);
  assert.deepEqual(values(), [[60, 8], [60, 8]]);
  for (const s of getWorkout(p.db, id)!.exercises[0].sets) removeSet(p.env, s.id, true);
  addSet(p.env, bench);
  assert.deepEqual(values(), [[57.5, 10]]);
});

test('labels and "last time" follow', () => {
  const { env, ids, sets } = started(4);
  updateSet(env, ids[0], { setType: 'warmup' });
  const last = [1, 2, 3].map((n) => ({ weightKg: n, reps: n, durationS: null, setType: 'working' as const }));
  removeSet(env, ids[1], true);
  assert.deepEqual(setLabels(sets()), ['W', '1', '2']);
  assert.deepEqual(pairWithLastTime(sets(), last).map((s) => s?.weightKg), [undefined, 1, 2]);
  restoreSets(env, [ids[1]], true);
  assert.deepEqual(setLabels(sets()), ['W', '1', '2', '3']);
});

test('the exercise or the workout is gone in the meantime: nothing comes back', () => {
  const { env, db, id, bench, ids, order } = started();
  removeSet(env, ids[1], true);
  deleteRow(env, 'workout_exercises', bench);
  assert.equal(canRestoreSet(db, ids[1], true), false);
  assert.deepEqual(restoreSets(env, [ids[1]], true), []);
  assert.deepEqual(order(), []);
  const other = started();
  removeSet(other.env, other.ids[0], true);
  deleteRow(other.env, 'workouts', other.id);
  assert.deepEqual(restoreSets(other.env, [other.ids[0]], true), []);
  assert.equal(getWorkout(db, id)!.exercises.length, 0);
});

test('a finished workout gets no set back from before "Finish", ticked or not', () => {
  const { env, clock, ids, order } = started();
  setCompleted(env, ids[0], true);
  setCompleted(env, ids[2], true);
  removeSet(env, ids[1], true);
  removeSet(env, ids[2], true);
  clock.t += 1000;
  finishWorkout(env, env.db.get<{ id: string }>('SELECT id FROM workouts')!.id);
  assert.deepEqual(restoreSets(env, [ids[1], ids[2]], true), []);
  assert.deepEqual(order(), [ids[0]]);
  assert.equal(removeSet(env, ids[0], true), false, 'the page of the open workout is still leaving the screen');
  assert.deepEqual(order(), [ids[0]]);
});

test('an old workout that is being corrected: also a set without a tick, and the statistics follow', () => {
  const p = makePhone('a');
  seedExercises(p.db);
  const { we, setIds } = addWorkout(p.env, 'ex-bench-press', [[60, 8], [62.5, 6]]);
  const open = saveRow(p.env, 'workout_sets', { workout_exercise_id: we, position: 2, weight_kg: 65, reps: 5 });
  p.clock.t += 1000;
  const weights = () => previousSets(p.db, 'ex-bench-press', 'another').map((s) => s.weightKg);
  assert.equal(removeSet(p.env, setIds[1], false), true);
  assert.equal(removeSet(p.env, open, false), true);
  assert.deepEqual(weights(), [60]);
  assert.deepEqual(restoreSets(p.env, [setIds[1], open], false), [setIds[1], open]);
  assert.deepEqual(weights(), [60, 62.5]);
  assert.equal(removeSet(p.env, setIds[1], true), false);
});

test('unknown ids do nothing', () => {
  const { env, db } = started();
  assert.equal(removeSet(env, 'nothing', true), false);
  assert.equal(canRestoreSet(db, 'nothing', true), false);
  assert.deepEqual(restoreSets(env, ['nothing'], true), []);
});

test('what is on offer: several of one kind add up, another kind takes its place', () => {
  const one = withOneMore(NO_OFFER, 'set', 'a', true);
  const two = withOneMore(one, 'set', 'b', true);
  assert.deepEqual(two, { kind: 'set', open: true, ids: ['a', 'b'] });
  assert.deepEqual(withOneMore(two, 'set', 'a', true).ids, ['b', 'a'], 'removed again after Undo');
  assert.deepEqual(withOneMore(two, 'workout', 'w'), { kind: 'workout', open: false, ids: ['w'] });
  assert.deepEqual(withOneMore(withOneMore(NO_OFFER, 'workout', 'w'), 'workout', 'x').ids, ['w', 'x']);
  assert.deepEqual(withOneMore(withOneMore(NO_OFFER, 'workout', 'w'), 'set', 'a', true).ids, ['a']);
  assert.deepEqual(withOneMore(two, 'set', 'c', false).ids, ['c'], 'an old workout after an open one');
});

test('what can no longer come back is no longer on offer', () => {
  const { env, db, id, ids } = started();
  const fly = addExerciseToWorkout(env, id, 'ex-cable-fly');
  const flySet = addSet(env, fly);
  let offer = NO_OFFER;
  for (const set of [ids[0], flySet]) { removeSet(env, set, true); offer = withOneMore(offer, 'set', set, true); }
  assert.equal(stillPossible(db, offer), offer, 'the same object, so nobody draws again');
  deleteRow(env, 'workout_exercises', fly);
  offer = stillPossible(db, offer);
  assert.deepEqual(offer.ids, [ids[0]]);
  setCompleted(env, ids[1], true);
  finishWorkout(env, id);
  assert.deepEqual(stillPossible(db, offer).ids, []);
  const workouts = withOneMore(NO_OFFER, 'workout', 'w');
  assert.equal(stillPossible(db, workouts), workouts, 'workouts stay as they are');
});

test('texts', () => {
  assert.deepEqual([undoText(1, 'set'), undoText(2, 'set')], ['Set removed', '2 sets removed']);
  assert.deepEqual([undoText(1), undoText(2)], ['Workout deleted', '2 workouts deleted']);
  assert.deepEqual([spokenSet('working', '3'), spokenSet('warmup', 'W'), spokenSet('drop', 'D')], ['set 3', 'warm-up set', 'drop set']);
  const { env, db, ids } = started();
  updateSet(env, ids[0], { setType: 'warmup' });
  assert.equal(restoredText(db, [ids[2]]), 'Set 2 is back');
  assert.equal(restoredText(db, [ids[0]]), 'Warm-up set is back');
  assert.equal(restoredText(db, ids.slice(0, 2)), '2 sets are back');
});
