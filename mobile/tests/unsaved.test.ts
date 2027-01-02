// R05 and R06: what counts as "not in a backup".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportBackup, importBackup } from '../src/backup/backup.ts';
import { backupSaved, backupStatus, backupText, unsavedText, unsavedWorkouts } from '../src/backup/backupStatus.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { addWorkout, makePhone } from './helpers.ts';

const BENCH = 'ex-bench-press', DAY = 86_400_000;
function phone(name: string, start?: number) { const p = makePhone(name, start); seedExercises(p.db); return p; }
/** Two workouts that are in the backup, and the clock a moment later. */
function saved() {
  const p = phone('a');
  const first = addWorkout(p.env, BENCH, [[60, 8], [60, 7]]);
  addWorkout(p.env, BENCH, [[60, 8]]);
  p.clock.t += 10;
  backupSaved(p.db, p.clock.t);
  p.clock.t += 10;
  return { ...p, first };
}

test('every kind of change makes one changed workout', () => {
  const changes: Record<string, (p: ReturnType<typeof saved>) => void> = {
    'a weight': ({ env, first }) => { saveRow(env, 'workout_sets', { id: first.setIds[0], weight_kg: 62.5 }); },
    'two weights': ({ env, first }) => first.setIds.forEach((id) => saveRow(env, 'workout_sets', { id, weight_kg: 62.5 })),
    'a deleted set': ({ env, first }) => deleteRow(env, 'workout_sets', first.setIds[1]),
    'a deleted exercise': ({ env, first }) => deleteRow(env, 'workout_exercises', first.we),
    'a new exercise without sets': ({ env, first }) => { saveRow(env, 'workout_exercises', { workout_id: first.workout, exercise_id: 'ex-dip', position: 1 }); },
    'a note': ({ env, first }) => { saveRow(env, 'workouts', { id: first.workout, notes: 'Good' }); },
  };
  for (const [what, change] of Object.entries(changes)) {
    const p = saved();
    assert.deepEqual(unsavedWorkouts(p.db), { added: 0, changed: 0 }, `before ${what}`);
    change(p);
    assert.deepEqual(unsavedWorkouts(p.db), { added: 0, changed: 1 }, what);
    assert.equal(backupStatus(p.db).workoutsSince, 1, what);
  }
});
test('new and changed add up for the reminder; open and deleted ones do not count', () => {
  const p = saved();
  saveRow(p.env, 'workouts', { id: p.first.workout, notes: 'Good' });
  addWorkout(p.env, BENCH, [[60, 8]]);
  const open = saveRow(p.env, 'workouts', { name: 'Open', local_date: '2027-01-02', started_at: p.env.now() });
  assert.deepEqual(unsavedWorkouts(p.db), { added: 1, changed: 1 });
  assert.equal(backupStatus(p.db).remind, false);
  saveRow(p.env, 'workouts', { id: open, ended_at: p.env.now() });
  assert.deepEqual([unsavedWorkouts(p.db), backupStatus(p.db).remind], [{ added: 2, changed: 1 }, true]);
  deleteRow(p.env, 'workouts', p.first.workout);
  assert.deepEqual(unsavedWorkouts(p.db), { added: 2, changed: 0 });
});
test('a workout started before the backup and finished after it is new', () => {
  const p = phone('a');
  const id = saveRow(p.env, 'workouts', { name: 'Push', local_date: '2027-01-01', started_at: p.clock.t });
  backupSaved(p.db, p.clock.t += 10);
  saveRow(p.env, 'workouts', { id, ended_at: p.clock.t += 10 });
  assert.deepEqual(unsavedWorkouts(p.db), { added: 1, changed: 0 });
});
test('a change between the file and "Yes" is not in the backup', () => {
  const p = phone('a');
  const { setIds } = addWorkout(p.env, BENCH, [[60, 8]]);
  const file = p.clock.t += 10;
  p.clock.t += 10;
  saveRow(p.env, 'workout_sets', { id: setIds[0], weight_kg: 70 });
  p.clock.t += 10;
  backupSaved(p.db, file);
  assert.deepEqual(unsavedWorkouts(p.db), { added: 0, changed: 1 });
});
test('texts', () => {
  const text = (added: number, changed: number) => unsavedText({ added, changed });
  assert.deepEqual([text(0, 0), text(1, 0), text(3, 0)], ['', '1 workout is not in a backup yet', '3 workouts are not in a backup yet']);
  assert.deepEqual([text(2, 1), text(1, 2)], ['2 workouts are new, 1 was changed', '1 workout is new, 2 were changed']);
  assert.deepEqual([text(0, 1), text(0, 2)], ['1 workout was changed since the last backup', '2 workouts were changed since the last backup']);
  const now = new Date(2027, 0, 2, 9).getTime();
  const last = (lastAt: number | null) => backupText({ lastAt, workoutsSince: 2, remind: false }, now);
  assert.deepEqual([last(null), last(now), last(now - DAY / 2), last(now - 3 * DAY)],
    ['No backup yet', 'Last backup today', 'Last backup yesterday', 'Last backup 3 days ago']);
});
/** The file of a phone with 10 workouts. */
function tenWorkouts(start?: number) {
  const a = phone('a', start);
  for (let i = 0; i < 10; i++) { addWorkout(a.env, BENCH, [[60, 8]]); a.clock.t += DAY; }
  return { text: exportBackup(a.env), at: a.clock.t };
}
test('a restore on an empty phone counts as a backup', () => {
  const { text, at } = tenWorkouts();
  const b = phone('b', at + 5 * DAY);
  importBackup(b.env, text);
  assert.deepEqual(backupStatus(b.db), { lastAt: at, workoutsSince: 0, remind: false });
  b.clock.t += DAY;
  addWorkout(b.env, BENCH, [[60, 8]]);
  assert.deepEqual(unsavedWorkouts(b.db), { added: 1, changed: 0 });
});
test('a restore beside other workouts does not count as one', () => {
  const { text, at } = tenWorkouts();
  const b = phone('b', at + 5 * DAY);
  addWorkout(b.env, BENCH, [[60, 8]]);
  importBackup(b.env, text);
  assert.equal(backupStatus(b.db).lastAt, null);
  assert.equal(backupStatus(b.db).remind, true);
});
test('the time of a file is not trusted blindly', () => {
  const { text, at } = tenWorkouts();
  for (const [exportedAt, expected] of [[at + 99 * DAY, at], [undefined, null], ['x', null], [-5, null]] as const) {
    const b = phone('b', at);
    importBackup(b.env, JSON.stringify({ ...(JSON.parse(text) as object), exportedAt }));
    assert.equal(backupStatus(b.db).lastAt, expected, String(exportedAt));
  }
});
test('an old backup with rest_seconds keeps its values', () => {
  const a = phone('a');
  const { we } = addWorkout(a.env, BENCH, [[60, 8]]);
  saveRow(a.env, 'workout_exercises', { id: we, rest_seconds: 90 });
  const b = phone('b');
  assert.equal(importBackup(b.env, exportBackup(a.env)), 3);
  assert.equal(b.db.get<{ r: number }>('SELECT rest_seconds AS r FROM workout_exercises')!.r, 90);
});
