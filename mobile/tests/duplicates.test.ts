import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeAtStart, mergeDuplicates } from '../src/backup/duplicates.ts';
import { backupSaved, backupStatus } from '../src/backup/backupStatus.ts';
import { importWithReport } from '../src/backup/backup.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import type { Db, Row } from '../src/db/db.ts';
import { getSetting, saveRow, setSetting } from '../src/db/rows.ts';
import { getExercise, listExercises } from '../src/repo/exerciseRepo.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { listRoutines, saveRoutine } from '../src/repo/routineRepo.ts';
import { doneSets } from '../src/repo/statsRepo.ts';
import { deletedWorkouts } from '../src/repo/trashRepo.ts';
import { copyOf, liveRows, newPhone, oldPhone, own, setIdsOf, start, train } from './dataHelpers.ts';

const named = (db: Db, name: string) => listExercises(db, { includeArchived: true }).filter((e) => e.name.toLowerCase() === name.toLowerCase());
const routine = (name: string, ids: string[], targetSets = 3) => ({
  name, exercises: ids.map((exerciseId) => ({ exerciseId, targetSets, repMin: 8, repMax: 12, restSeconds: 90 })),
});
/** An import without rows: what is there twice is merged all the same. */
const NOTHING = JSON.stringify({ app: 'ironbook', schemaVersion: 1, records: [] });

test('an own exercise becomes the new starter one, with everything that points to it', () => {
  const p = oldPhone('a');
  const mine = own(p.env, 'hip  Adduction ', { notes: 'Seat 4' });
  const { we } = train(p, mine, [[40, 12], [45, 10]]);
  saveRow(p.env, 'workout_exercises', { id: train(p, mine).we, deleted_at: p.clock.t });
  saveRoutine(p.env, routine('Legs', [mine]));
  setSetting(p.db, 'progress_exercise', mine);
  start(p.env);

  assert.equal(named(p.db, 'hip adduction').length, 1);
  const stays = getExercise(p.db, 'ex-hip-adduction')!;
  assert.deepEqual([stays.name, stays.primaryMuscle, stays.secondaryMuscles, stays.equipment, stays.notes, stays.archived],
    ['Hip adduction', 'quads', ['core'], 'other', 'Seat 4', false]);
  assert.equal(doneSets(p.db, 'ex-hip-adduction').length, 2);
  assert.equal(p.db.get<Row>('SELECT exercise_id FROM workout_exercises WHERE id = ?', [we])!.exercise_id, 'ex-hip-adduction');
  // Also the deleted one.
  assert.equal(p.db.all('SELECT 1 FROM workout_exercises WHERE exercise_id = ? UNION ALL SELECT 1 FROM routine_exercises WHERE exercise_id = ?', [mine, mine]).length, 0);
  assert.equal(listRoutines(p.db)[0].exercises[0].name, 'Hip adduction');
  assert.equal(getSetting(p.db, 'progress_exercise'), 'ex-hip-adduction');

  const before = liveRows(p);
  p.clock.t += 9;
  start(p.env);
  assert.deepEqual(liveRows(p), before);
});

test('a starter exercise that was made and archived by hand does not come back', () => {
  const p = oldPhone('a');
  train(p, own(p.env, 'Glute bridge', { tracking: 'bodyweight_reps', archived: 1 }));
  start(p.env);
  assert.deepEqual(named(p.db, 'glute bridge').map((e) => [e.id, e.archived]), [['ex-glute-bridge', true]]);
  assert.equal(doneSets(p.db, 'ex-glute-bridge').length, 1);
});

test('same name, other tracking: both stay', () => {
  const p = newPhone('a');
  const ids = [own(p.env, 'Carry'), own(p.env, 'carry', { tracking: 'duration' })];
  start(p.env);
  assert.deepEqual(named(p.db, 'carry').map((e) => e.id).sort(), ids.sort());
});

test('a renamed starter exercise keeps its history', () => {
  const p = oldPhone('a');
  saveRow(p.env, 'exercises', { id: 'ex-wrist-curl', name: 'Dumbbell wrist curl' });
  saveRow(p.env, 'exercises', { id: 'ex-lunge', name: 'reverse LUNGE', notes: 'left first' });
  saveRow(p.env, 'exercises', { id: 'ex-shrug', name: 'Barbell shrug', notes: 'straps' });
  for (const id of ['ex-wrist-curl', 'ex-lunge', 'ex-shrug']) train(p, id);
  start(p.env);
  for (const [name, notes] of [['dumbbell wrist curl', null], ['reverse lunge', 'left first'], ['barbell shrug', 'straps']] as const) {
    const found = named(p.db, name);
    assert.deepEqual(found.map((e) => e.notes), [notes], name);
    assert.equal(doneSets(p.db, found[0].id).length, 1, name);
  }
});

test('three alike at once: the oldest stays and gets a note that it did not have', () => {
  const p = newPhone('a');
  const ids = [3, 1, 2].map((t) => own(p.env, 'Sled push', { created_at: t, notes: t === 3 ? 'blue sled' : null }));
  for (const id of ids) train(p, id);
  assert.equal(p.db.transaction(() => mergeDuplicates(p.env, { imported: false })), 2);
  assert.deepEqual(named(p.db, 'sled push').map((e) => [e.id, e.notes]), [[ids[1], 'blue sled']]);
  assert.equal(doneSets(p.db, ids[1]).length, 3);
});

test('routines: the same only with the same exercises, sets and reps in the same order', () => {
  const p = newPhone('a');
  const first = saveRoutine(p.env, routine('Push', ['ex-dip', 'ex-bench-press']));
  p.clock.t += 5;
  const second = saveRoutine(p.env, routine('push  ', ['ex-dip', 'ex-bench-press']));
  saveRoutine(p.env, routine('Push', ['ex-bench-press', 'ex-dip']));
  saveRoutine(p.env, routine('Push', ['ex-dip', 'ex-bench-press'], 4));
  // Gaps in the positions do not count, only the order.
  for (const { id, position } of p.db.all<{ id: string; position: number }>('SELECT id, position FROM routine_exercises WHERE routine_id = ?', [second])) {
    saveRow(p.env, 'routine_exercises', { id, position: position * 3 + 2 });
  }
  const { workout } = train(p, 'ex-dip');
  saveRow(p.env, 'workouts', { id: workout, routine_id: second });
  start(p.env);
  const left = listRoutines(p.db).map((r) => r.id);
  assert.equal(left.length, 3);
  assert.ok(left.includes(first) && !left.includes(second));
  assert.equal(p.db.get<Row>('SELECT routine_id FROM workouts')!.routine_id, first);
});

test('workouts: merged on import, not at a start, and not in "Recently deleted"', () => {
  const p = newPhone('a', Date.UTC(2027, 0, 1));
  const { workout } = train(p, 'ex-squat', [[100, 5], [100, 4]]);
  copyOf(p, workout, { created_at: p.clock.t + 5, name: 'Other', notes: 'hot' });
  start(p.env);
  assert.equal(listWorkouts(p.db, { limit: 9 }).length, 2);
  assert.deepEqual(importWithReport(p.env, NOTHING), { rows: 0, merged: 1, settings: 0 });
  assert.deepEqual(listWorkouts(p.db, { limit: 9 }).map((w) => [w.id, w.name, w.sets]), [[workout, 'Push', 2]]);
  assert.equal(p.db.get<Row>('SELECT notes FROM workouts WHERE id = ?', [workout])!.notes, 'hot');
  assert.deepEqual(deletedWorkouts(p.db, p.clock.t), []);
});

test('removed sets leave gaps: workouts are compared by the order of what is left', () => {
  const p = newPhone('a');
  const { workout, setIds } = train(p, 'ex-squat', [[100, 5], [60, 9], [100, 4], [90, 4]]);
  const other = copyOf(p, workout, { created_at: p.clock.t + 1 });
  saveRow(p.env, 'workout_sets', { id: setIds[1], deleted_at: p.clock.t }); // 0, 2, 3
  assert.equal(importWithReport(p.env, NOTHING).merged, 0);
  const theirs = setIdsOf(p, other);
  saveRow(p.env, 'workout_sets', { id: theirs[1], deleted_at: p.clock.t });
  [0, 2, 3].forEach((i, position) => saveRow(p.env, 'workout_sets', { id: theirs[i], position })); // 0, 1, 2
  p.db.all<{ id: string }>('SELECT id FROM workout_exercises WHERE workout_id = ?', [other])
    .forEach(({ id }) => saveRow(p.env, 'workout_exercises', { id, position: 7 }));
  assert.equal(importWithReport(p.env, NOTHING).merged, 1);
  assert.deepEqual(listWorkouts(p.db, { limit: 9 }).map((w) => [w.id, w.sets]), [[workout, 3]]);
});

test('workouts that differ in anything stay', () => {
  const p = newPhone('a');
  const { workout } = train(p, 'ex-squat', [[100, 5]]);
  copyOf(p, workout, { ended_at: p.clock.t + 1 });
  copyOf(p, workout, { local_date: '2027-01-05' });
  copyOf(p, workout, { ended_at: null });
  const [set] = setIdsOf(p, copyOf(p, workout));
  for (const change of [{ reps: 6 }, { reps: 5, rpe: 8 }, { rpe: null, set_type: 'warmup' }, { set_type: 'working', completed_at: null }]) {
    saveRow(p.env, 'workout_sets', { id: set, ...change });
    assert.equal(importWithReport(p.env, NOTHING).merged, 0, JSON.stringify(change));
  }
});

test('a merge at a start does not ask for a backup', () => {
  const p = oldPhone('a');
  const mine = own(p.env, 'Hip adduction');
  for (let i = 0; i < 5; i++) train(p, mine);
  p.clock.t += 1000;
  backupSaved(p.db, p.clock.t);
  const before = backupStatus(p.db);
  p.clock.t += 86_400_000;
  start(p.env);
  assert.equal(doneSets(p.db, 'ex-hip-adduction').length, 5);
  assert.deepEqual(backupStatus(p.db), before);
});

test('a merge that fails changes nothing and does not stop the start', () => {
  const p = oldPhone('a');
  const mine = own(p.env, 'Hip adduction');
  train(p, mine);
  seedExercises(p.db);
  const before = liveRows(p);
  let writes = 0;
  const run: Db['run'] = (sql, params) => {
    if (++writes === 3) throw new Error('disk full');
    p.db.run(sql, params);
  };
  mergeAtStart({ ...p.env, db: { ...p.db, run } });
  assert.equal(writes, 3);
  assert.deepEqual(liveRows(p), before);
  start(p.env);
  assert.equal(doneSets(p.db, 'ex-hip-adduction').length, 1);
});
