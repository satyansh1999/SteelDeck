import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MIGRATIONS, migrate, schemaVersionOf } from '../src/db/migrations.ts';
import { openNodeDb } from '../src/db/nodeDb.ts';
import { applyIncoming, deleteRow, getSetting, saveRow, setSetting } from '../src/db/rows.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

test('migrate can run twice and keeps data', () => {
  const { env, db } = makePhone('a');
  addExercise(env);
  migrate(db);
  assert.equal(schemaVersionOf(db), MIGRATIONS.length);
  assert.equal(db.all('SELECT * FROM exercises').length, 1);
});

test('a broken migration changes nothing', () => {
  const db = openNodeDb();
  migrate(db);
  assert.throws(() => migrate(db, [...MIGRATIONS, 'CREATE TABLE x (a); CREATE TABLE x (a);']));
  assert.equal(schemaVersionOf(db), MIGRATIONS.length);
  assert.equal(db.get("SELECT 1 FROM sqlite_master WHERE name = 'x'"), null);
});

test('an app that is older than the database refuses to start', () => {
  const db = openNodeDb();
  db.exec('PRAGMA user_version = 99');
  assert.throws(() => migrate(db), /newer app/);
});

test('saveRow changes only the given columns and marks the row', () => {
  const { env, db, clock } = makePhone('a');
  const id = addExercise(env);
  db.run('UPDATE exercises SET dirty = 0');
  clock.t += 5;
  saveRow(env, 'exercises', { id, name: 'Incline bench' });
  const row = db.get('SELECT * FROM exercises WHERE id = ?', [id])!;
  assert.equal(row.name, 'Incline bench');
  assert.equal(row.equipment, 'barbell');
  assert.equal(row.dirty, 1);
  assert.equal(row.created_at, 1_000_000);
  assert.equal(row.updated_at, 1_000_005);
});

test('updated_at grows even when the clock goes back', () => {
  const { env, db, clock } = makePhone('a');
  const id = addExercise(env);
  clock.t -= 5000;
  saveRow(env, 'exercises', { id, name: 'x' });
  assert.equal(db.get('SELECT updated_at FROM exercises')!.updated_at, 1_000_001);
});

test('deleting a workout marks its exercises and sets, and removes nothing', () => {
  const { env, db } = makePhone('a');
  const { workout } = addWorkout(env, addExercise(env), [[60, 8], [60, 7]]);
  deleteRow(env, 'workouts', workout);
  for (const t of ['workouts', 'workout_exercises', 'workout_sets']) {
    assert.equal(db.get(`SELECT COUNT(*) AS n FROM ${t} WHERE deleted_at IS NULL`)!.n, 0, t);
  }
  assert.equal(db.get('SELECT COUNT(*) AS n FROM workout_sets')!.n, 2);
  assert.equal(db.get('SELECT deleted_at FROM exercises')!.deleted_at, null);
});

test('a transaction that fails saves nothing', () => {
  const { env, db } = makePhone('a');
  assert.throws(() => db.transaction(() => { addExercise(env); throw new Error('stop'); }));
  assert.equal(db.all('SELECT * FROM exercises').length, 0);
});

test('incoming rows may have columns this app does not know', () => {
  const { env, db } = makePhone('a');
  applyIncoming(env, [{ table_name: 'body_weights', id: 'w', updated_at: 5, updated_by: 'b', schema_version: 1,
    data: { id: 'w', local_date: '2027-01-01', weight_kg: 70, created_at: 5, deleted_at: null, future: 'x' } }]);
  assert.equal(db.get('SELECT weight_kg FROM body_weights')!.weight_kg, 70);
});

test('settings', () => {
  const { db } = makePhone('a');
  assert.equal(getSetting(db, 'unit'), null);
  setSetting(db, 'unit', 'kg'); setSetting(db, 'unit', 'lb');
  assert.equal(getSetting(db, 'unit'), 'lb');
});
