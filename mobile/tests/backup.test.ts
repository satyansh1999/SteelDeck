import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportBackup, importBackup } from '../src/backup/backup.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { SYNCED_TABLES, countPending, saveRow } from '../src/db/rows.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

function phone(name: string) { const p = makePhone(name); seedExercises(p.db); return p; }

test('a backup brings everything to an empty phone, and it will be uploaded', () => {
  const a = phone('a'), b = phone('b');
  addWorkout(a.env, 'ex-bench-press', [[60, 8], [60, 7]]);
  assert.equal(importBackup(b.env, exportBackup(a.env)), 4);
  assert.deepEqual(listWorkouts(b.db, { limit: 9 }), listWorkouts(a.db, { limit: 9 }));
  assert.equal(countPending(b.env), 4);
  assert.equal(importBackup(b.env, exportBackup(a.env)), 0); // twice: nothing new
});
test('an old backup does not undo newer changes', () => {
  const a = phone('a');
  const { workout } = addWorkout(a.env, 'ex-bench-press', [[60, 8]]);
  const old = exportBackup(a.env);
  a.clock.t += 10; saveRow(a.env, 'workouts', { id: workout, name: 'New name' });
  importBackup(a.env, old);
  assert.equal(listWorkouts(a.db, { limit: 1 })[0].name, 'New name');
});
test('wrong files are refused and change nothing', () => {
  const { env } = phone('a');
  for (const text of ['', 'hello', '{}', 'null', '[]']) assert.throws(() => importBackup(env, text), /NOT_A_BACKUP/, text);
  assert.throws(() => importBackup(env, JSON.stringify({ app: 'ironbook', schemaVersion: 99, records: [] })), /BACKUP_TOO_NEW/);
});
test('two phones that swap backup files both have everything', () => {
  const a = phone('a'), b = phone('b');
  addWorkout(a.env, 'ex-bench-press', [[60, 8]]);
  b.clock.t += 50; addWorkout(b.env, 'ex-squat', [[100, 5]]);
  saveRow(a.env, 'routines', { id: 'r', name: 'early', position: 0 });
  saveRow(b.env, 'routines', { id: 'r', name: 'late', position: 0 });
  importBackup(b.env, exportBackup(a.env));
  importBackup(a.env, exportBackup(b.env));
  for (const t of SYNCED_TABLES) assert.deepEqual(a.db.all(`SELECT * FROM ${t} ORDER BY id`), b.db.all(`SELECT * FROM ${t} ORDER BY id`), t);
  assert.equal(listWorkouts(a.db, { limit: 9 }).length, 2);
  assert.equal(a.db.get('SELECT name FROM routines')!.name, 'late');
});
