import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportBackup, importBackup } from '../src/backup/backup.ts';
import { backupStatus } from '../src/backup/backupStatus.ts';
import { readFiles, readState, saveFrequency, saveKeep } from '../src/autoBackup/settings.ts';
import { makeBackupPhone, picked } from './autoBackupHelpers.ts';
import { addExercise, addWorkout, makePhone } from './helpers.ts';

const NAME = 'SteelDeck 2027-01-02 183000.json';

test('turning it on makes the first backup, which can be restored and counts for the reminder', async () => {
  const { env, db, clock, folder, backup, shown } = makeBackupPhone();
  const exercise = addExercise(env);
  for (let i = 0; i < 3; i++) addWorkout(env, exercise, [[60, 8]]);
  clock.t += 1000;
  assert.equal(backupStatus(db).remind, true);
  await backup.useFolder(picked());
  assert.deepEqual(folder.names(), ['SteelDeck 2027-01-02 183001.json']);
  const state = readState(db);
  assert.deepEqual([state.on, state.folderName, state.lastAt, state.problem], [true, 'Backups', clock.t, null]);
  assert.deepEqual(backupStatus(db), { lastAt: clock.t, workoutsSince: 0, remind: false });
  assert.deepEqual(shown, [false, true, false]); // first that it is on

  const other = makePhone('b');
  importBackup(other.env, folder.files.get(folder.names()[0])!);
  assert.equal(other.db.all('SELECT id FROM workouts').length, 3);
});

test('an open workout is no obstacle', async () => {
  const { env, folder, backup } = makeBackupPhone();
  env.db.transaction(() => addWorkout(env, addExercise(env), [[60, 8]]));
  env.db.run('UPDATE workouts SET ended_at = NULL');
  await backup.useFolder(picked());
  assert.equal(folder.files.get(NAME), exportBackup(env));
});

test('off: nothing runs, and nothing looks at the folder', async () => {
  const { folder, backup } = makeBackupPhone();
  await backup.runIfDue();
  await backup.backUpNow();
  assert.deepEqual(folder.log, []);
});

test('runs only when due, and once if started twice', async () => {
  const { folder, backup, day } = makeBackupPhone();
  await backup.useFolder(picked());
  day(6);
  await Promise.all([backup.runIfDue(), backup.runIfDue()]);
  assert.equal(folder.files.size, 1);
  day(1);
  await Promise.all([backup.runIfDue(), backup.runIfDue()]);
  assert.equal(folder.files.size, 2);
});

test('a double tap makes one file, also while one is being made by itself', async () => {
  const { db, folder, backup, day, clock } = makeBackupPhone();
  await backup.useFolder(picked());
  clock.t += 60_000;
  await Promise.all([backup.backUpNow(), backup.backUpNow()]);
  assert.equal(folder.files.size, 2);
  day(7);
  const byItself = backup.runIfDue();
  while (!folder.log.slice(-1).includes('write')) await new Promise((done) => { setImmediate(done); });
  await Promise.all([byItself, backup.backUpNow()]);
  assert.equal(folder.files.size, 3);
  assert.equal(readState(db).problem, null);
});

test('two backups in the same second are two files', async () => {
  const { db, folder, backup } = makeBackupPhone();
  await backup.useFolder(picked());
  await backup.backUpNow();
  assert.deepEqual(folder.names(), [NAME, 'SteelDeck 2027-01-02 183000 (1).json']);
  assert.equal(readFiles(db).length, 2);
});

test('only the newest are kept, in the order they were written, whatever the clock says', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 2);
  await backup.useFolder(picked());
  day(10);
  await backup.backUpNow();
  day(-20);
  await backup.backUpNow();
  assert.deepEqual(folder.names(), ['SteelDeck 2027-01-12 183000.json', 'SteelDeck 2026-12-23 183000.json']);
  saveKeep(db, 1);
  day(1);
  assert.equal(folder.files.size, 2); // nothing before the next backup
  await backup.backUpNow();
  assert.deepEqual(folder.names(), ['SteelDeck 2026-12-24 183000.json']);
});

test('files that are not its own, renamed or changed are never touched', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 1);
  folder.files.set('SteelDeck 2020-01-01 120000.json', 'from another phone');
  await backup.useFolder(picked());
  folder.files.set('My best year.json', folder.files.get(NAME)!);
  folder.files.delete(NAME);
  day(1);
  await backup.backUpNow();
  folder.files.set('SteelDeck 2027-01-03 183000.json', 'changed');
  day(1);
  await backup.backUpNow();
  day(1);
  await backup.backUpNow();
  assert.deepEqual(folder.names().sort(), [
    'My best year.json', 'SteelDeck 2020-01-01 120000.json', 'SteelDeck 2027-01-03 183000.json', 'SteelDeck 2027-01-05 183000.json',
  ]);
  assert.equal(readFiles(db).length, 1);
});

test('the name that the system gives is the one that counts', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 1);
  folder.rename = (name) => `${name}.json`;
  await backup.useFolder(picked());
  day(1);
  await backup.backUpNow();
  assert.deepEqual(folder.names(), ['SteelDeck 2027-01-03 183000.json.json']);
});

test('a file whose name nobody knows is not deleted; an unknown size does not matter', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 1);
  folder.sizes = false;
  await backup.useFolder(picked());
  day(1);
  await backup.backUpNow();
  assert.equal(folder.files.size, 1);
  const create = folder.create.bind(folder);
  folder.create = async (name) => ({ ...(await create(name)), name: '' });
  for (let i = 0; i < 2; i++) { day(1); await backup.backUpNow(); }
  assert.equal(folder.files.size, 3);
});

test('settings that cannot be read delete nothing', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 1);
  await backup.useFolder(picked());
  db.run("UPDATE settings SET value = '[{\"id\":1},nonsense' WHERE key = 'auto_backup_files'");
  day(1);
  await backup.backUpNow();
  assert.equal(folder.files.size, 2);
});

test('turning it off keeps the files, and the same folder later knows them again', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 1);
  await backup.useFolder(picked());
  backup.turnOff();
  day(30);
  await backup.runIfDue();
  assert.deepEqual([folder.names(), readState(db).on], [[NAME], false]);
  await backup.useFolder(picked(true));
  assert.deepEqual(folder.names(), ['SteelDeck 2027-02-01 183000.json']);
});

test('in another folder the files of the old one are forgotten, even with the same names', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  saveKeep(db, 1);
  await backup.useFolder(picked());
  day(1);
  await backup.useFolder(picked(false)); // the user has copied the files there
  assert.equal(folder.files.size, 2);
});

test('how often and how many are only stored when they are chosen', async () => {
  const { db, backup } = makeBackupPhone();
  await backup.useFolder(picked());
  const keys = () => db.all<{ key: string }>("SELECT key FROM settings WHERE key IN ('auto_backup_frequency', 'auto_backup_keep')").length;
  assert.equal(keys(), 0);
  assert.deepEqual([readState(db).frequency, readState(db).keep], ['weekly', 5]);
  saveFrequency(db, 'daily');
  saveKeep(db, 500);
  assert.deepEqual([keys(), readState(db).frequency, readState(db).keep], [2, 'daily', 100]);
  db.run("UPDATE settings SET value = '0' WHERE key = 'auto_backup_keep'");
  db.run("UPDATE settings SET value = 'hourly' WHERE key = 'auto_backup_frequency'");
  assert.deepEqual([readState(db).frequency, readState(db).keep], ['weekly', 5]);
});
