import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportBackup, importBackup } from '../src/backup/backup.ts';
import { discardText } from '../src/components/workout/discardText.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { saveRow } from '../src/db/rows.ts';
import { removeSet } from '../src/repo/removedSets.ts';
import { deletedWorkouts, deleteWorkout, restoreDiscarded, restoreWorkout } from '../src/repo/trashRepo.ts';
import {
  activeWorkoutId, addExerciseToWorkout, addSet, finishWorkout, getWorkout, setCompleted, startWorkout, updateSet,
} from '../src/repo/workoutRepo.ts';
import { NO_OFFER, stillPossible, undoText, withOneMore } from '../src/undoOffer.ts';
import { makePhone } from './helpers.ts';

/** A running workout: bench press with three sets, two of them ticked, and plank without a set. */
function running() {
  const p = makePhone('a');
  seedExercises(p.db);
  const id = startWorkout(p.env, { name: 'Push', localDate: '2027-01-02' });
  saveRow(p.env, 'workouts', { id, notes: 'Felt strong' });
  const bench = addExerciseToWorkout(p.env, id, 'ex-bench-press');
  addExerciseToWorkout(p.env, id, 'ex-plank');
  const sets = [60, 65, 70].map((weightKg, i) => {
    p.clock.t += 60_000;
    const set = addSet(p.env, bench);
    updateSet(p.env, set, { weightKg, reps: 8, rpe: 7 + i });
    if (i < 2) setCompleted(p.env, set, true);
    return set;
  });
  p.clock.t += 60_000;
  const openOnes = () => p.db.all('SELECT id FROM workouts WHERE ended_at IS NULL AND deleted_at IS NULL').length;
  return { ...p, id, bench, sets, openOnes };
}

/** Another one with a ticked set. */
function startAnother(p: ReturnType<typeof running>): string {
  const id = startWorkout(p.env, { name: 'Legs', localDate: '2027-01-02' });
  const set = addSet(p.env, addExerciseToWorkout(p.env, id, 'ex-squat'));
  updateSet(p.env, set, { weightKg: 100, reps: 5 });
  setCompleted(p.env, set, true);
  return id;
}

test('a discarded workout comes back exactly as it was and is running again', () => {
  const p = running();
  const before = getWorkout(p.db, p.id);
  deleteWorkout(p.env, p.id);
  assert.equal(activeWorkoutId(p.db), null);
  assert.deepEqual(deletedWorkouts(p.db, p.clock.t), [], 'not in "Recently deleted"');
  p.clock.t += 5000;
  assert.equal(restoreDiscarded(p.env, p.id), true);
  assert.deepEqual(getWorkout(p.db, p.id), before);
  assert.equal(activeWorkoutId(p.db), p.id);
  assert.equal(restoreDiscarded(p.env, p.id), false, 'a second tap does nothing');
});

test('a set removed just before stays removed', () => {
  const p = running();
  removeSet(p.env, p.sets[2], true);
  p.clock.t += 500;
  const before = getWorkout(p.db, p.id);
  deleteWorkout(p.env, p.id);
  p.clock.t += 1000;
  restoreDiscarded(p.env, p.id);
  assert.deepEqual(getWorkout(p.db, p.id), before);
  assert.deepEqual(before!.exercises[0].sets.map((s) => s.id), p.sets.slice(0, 2));
});

test('never two running workouts: once another one is started, it can not come back', () => {
  const p = running();
  deleteWorkout(p.env, p.id);
  const offer = withOneMore(NO_OFFER, 'discarded', p.id);
  assert.equal(stillPossible(p.db, offer), offer);
  const other = startAnother(p);
  const before = getWorkout(p.db, other);
  assert.deepEqual(stillPossible(p.db, offer).ids, []);
  assert.equal(restoreDiscarded(p.env, p.id), false, 'a tap that arrives late');
  assert.equal(p.openOnes(), 1);
  assert.deepEqual(getWorkout(p.db, other), before);
});

test('two discarded in a row: only the last one is on offer', () => {
  const p = running();
  deleteWorkout(p.env, p.id);
  const other = startAnother(p);
  deleteWorkout(p.env, other);
  const offer = withOneMore(withOneMore(NO_OFFER, 'discarded', p.id), 'discarded', other);
  assert.deepEqual(offer.ids, [other]);
  assert.deepEqual(stillPossible(p.db, offer).ids, [other]);
  restoreDiscarded(p.env, other);
  assert.equal(p.openOnes(), 1);
});

test('what the bar names is what comes back', () => {
  const p = running();
  const finished = startAnotherAfterDiscard();
  // Deleted from the history, then discarded, and the other way round.
  const deleted = withOneMore(NO_OFFER, 'workout', finished);
  assert.deepEqual(withOneMore(deleted, 'discarded', p.id), { kind: 'discarded', open: false, ids: [p.id] });
  assert.deepEqual(withOneMore(withOneMore(NO_OFFER, 'discarded', p.id), 'workout', finished), deleted);
  assert.deepEqual([undoText(1, 'discarded'), undoText(1, 'workout')], ['Workout discarded', 'Workout deleted']);
  // Only a running one can be discarded. A finished one has its own way back.
  deleteWorkout(p.env, finished);
  assert.equal(restoreDiscarded(p.env, finished), false);
  restoreWorkout(p.env, finished);
  assert.ok(getWorkout(p.db, finished)?.endedAt);

  function startAnotherAfterDiscard(): string {
    deleteWorkout(p.env, p.id);
    const id = startAnother(p);
    finishWorkout(p.env, id);
    return id;
  }
});

test('a backup made while it was discarded does not take it away again', () => {
  const p = running();
  const before = getWorkout(p.db, p.id);
  deleteWorkout(p.env, p.id);
  const file = exportBackup(p.env);
  p.clock.t += 2000;
  restoreDiscarded(p.env, p.id);
  importBackup(p.env, file);
  assert.deepEqual(getWorkout(p.db, p.id), before);

  const empty = makePhone('b');
  seedExercises(empty.db);
  importBackup(empty.env, file);
  assert.equal(activeWorkoutId(empty.db), null);
  assert.deepEqual(deletedWorkouts(empty.db, p.clock.t), []);
});

test('the question says what is lost', () => {
  const p = running();
  const text = () => discardText(getWorkout(p.db, p.id)!);
  assert.equal(text(), 'This workout and its 2 ticked sets will be removed.');
  removeSet(p.env, p.sets[0], true);
  assert.equal(text(), 'This workout and its 1 ticked set will be removed.');
  setCompleted(p.env, p.sets[1], false);
  assert.equal(text(), 'No set is ticked yet. This workout will be removed.');
  assert.equal(discardText({ exercises: [] }), 'No set is ticked yet. This workout will be removed.');
});
