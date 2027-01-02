import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backupStatus } from '../src/backup/backupStatus.ts';
import { problemOf } from '../src/autoBackup/folder.ts';
import { readFiles, readState, saveKeep } from '../src/autoBackup/settings.ts';
import { makeBackupPhone, picked } from './autoBackupHelpers.ts';

const fail = (message: string, code?: string) => () => { throw Object.assign(new Error(message), { code }); };

test('a failed backup says why, deletes no older one and does not count', async () => {
  const { db, folder, backup, day, clock } = makeBackupPhone();
  saveKeep(db, 1);
  await backup.useFolder(picked());
  const first = clock.t;
  day(7);
  for (const [message, problem] of [
    ['write failed: ENOSPC (No space left on device)', 'storage'], ['database or disk is full', 'storage'], ['boom', 'failed'],
  ] as const) {
    folder.on = { write: fail(message) };
    await backup.runIfDue();
    const state = readState(db);
    assert.deepEqual([state.problem, state.problemAt, state.lastAt, state.on], [problem, clock.t, first, true]);
    assert.deepEqual(folder.names(), ['SteelDeck 2027-01-02 183000.json']);
    assert.equal(backupStatus(db).lastAt, first);
  }
  folder.on = {};
  await backup.runIfDue();
  assert.deepEqual([readState(db).problem, readState(db).problemAt, readState(db).lastAt], [null, null, clock.t]);
  assert.deepEqual(folder.names(), ['SteelDeck 2027-01-09 183000.json']);
});

test('a file that reads differently, or not at all, is not a backup', async () => {
  for (const step of ['read', 'write'] as const) {
    const { db, folder, backup } = makeBackupPhone();
    if (step === 'read') folder.on = { read: fail('gone') };
    else folder.read = async () => 'cut of';
    await backup.useFolder(picked());
    assert.deepEqual([readState(db).problem, readState(db).lastAt, folder.files.size], ['check', null, 0]);
    assert.equal(backupStatus(db).lastAt, null);
  }
});

test('a file cut short because the storage is full, which the system did not say', async () => {
  const { db, folder, backup } = makeBackupPhone();
  folder.full = true;
  folder.read = async () => 'cut of';
  await backup.useFolder(picked());
  assert.deepEqual([readState(db).problem, folder.files.size], ['storage', 0]);
});

test('closed in the middle of writing: the next run deletes what is left', async () => {
  const phone = makeBackupPhone();
  const { db, folder, backup, day } = phone;
  // The app is gone: nothing after this line happens.
  const never = new Promise<void>(() => {});
  folder.write = async ({ id }, text) => { folder.files.set(id, text.slice(0, 9)); await never; };
  void backup.useFolder(picked());
  while (folder.files.get('SteelDeck 2027-01-02 183000.json') !== '{"app":"i') await new Promise((done) => { setImmediate(done); });
  assert.deepEqual(readFiles(db).map((f) => f.complete), [false]);
  assert.equal(readState(db).lastAt, null);

  delete (folder as Partial<typeof folder>).write;
  day(1);
  await phone.restart().runIfDue();
  assert.deepEqual(folder.names(), ['SteelDeck 2027-01-03 183000.json']);
  assert.deepEqual(readFiles(db).map((f) => f.complete), [true]);
});

test('a left behind file that cannot be deleted does not stop the next backup', async () => {
  const { db, folder, backup, clock } = makeBackupPhone();
  folder.on = { write: fail('boom'), remove: fail('no') };
  await backup.useFolder(picked());
  assert.deepEqual([folder.files.size, readState(db).problem], [1, 'failed']);
  folder.on = { remove: fail('no') };
  clock.t += 1000;
  await backup.backUpNow();
  assert.equal(readState(db).problem, null);
  folder.on = {};
  clock.t += 1000;
  await backup.backUpNow();
  assert.deepEqual(folder.names(), ['SteelDeck 2027-01-02 183001.json', 'SteelDeck 2027-01-02 183002.json']);
});

test('an old file that cannot be deleted does not make the new backup a failure', async () => {
  const { db, folder, backup, day, clock } = makeBackupPhone();
  saveKeep(db, 1);
  await backup.useFolder(picked());
  day(1);
  folder.on = { remove: fail('no') };
  await backup.backUpNow();
  assert.deepEqual([readState(db).problem, readState(db).lastAt, folder.files.size], [null, clock.t, 2]);
  folder.on = {};
  day(1);
  await backup.backUpNow();
  assert.equal(folder.files.size, 1);
});

test('a lost folder is noticed before a backup is due, and forgotten when it is back', async () => {
  const { db, folder, backup, day, shown, clock } = makeBackupPhone();
  await backup.useFolder(picked());
  day(1);
  const since = clock.t;
  folder.gone = true;
  shown.length = 0;
  await backup.runIfDue();
  assert.deepEqual([readState(db).problem, readState(db).problemAt], ['folder', since]);
  assert.deepEqual(shown, [false]);
  day(1);
  await backup.runIfDue();
  assert.equal(readState(db).problemAt, since);
  folder.gone = false;
  await backup.runIfDue();
  assert.equal(readState(db).problem, null);
  assert.equal(folder.files.size, 1);
});

test('another problem is not forgotten because the folder is there', async () => {
  const { db, folder, backup, clock } = makeBackupPhone();
  await backup.useFolder(picked());
  folder.on = { write: fail('boom') };
  clock.t += 1000;
  await backup.backUpNow();
  await backup.runIfDue();
  assert.equal(readState(db).problem, 'failed');
});

test('a lost folder when a backup is due, and a new folder solves it', async () => {
  const { db, folder, backup, day } = makeBackupPhone();
  await backup.useFolder(picked());
  day(8);
  folder.gone = true;
  await backup.runIfDue();
  assert.equal(readState(db).problem, 'folder');
  folder.gone = false;
  await backup.useFolder(picked());
  assert.deepEqual([readState(db).problem, folder.files.size], [null, 2]);
});

test('a new bookmark of the folder is stored', async () => {
  const { db, folder, backup } = makeBackupPhone();
  await backup.useFolder(picked());
  folder.folder = 'folder moved';
  await backup.runIfDue();
  assert.equal(readState(db).folder, 'folder moved');
});

test('a problem that cannot be stored is told', async () => {
  const { db, folder, backup, told } = makeBackupPhone();
  await backup.useFolder(picked());
  const run = db.run.bind(db);
  folder.on = { create: () => { db.run = fail('database or disk is full'); fail('ENOSPC')(); } };
  await backup.backUpNow();
  db.run = run;
  assert.deepEqual([told.at(-1), readState(db).problem], ['storage', null]);
  folder.on = {};
  await backup.backUpNow();
  assert.equal(told.at(-1), null);
});

test('never throws, not even without a database', async () => {
  const phone = makeBackupPhone();
  await phone.backup.useFolder(picked());
  phone.db.exec('DROP TABLE settings');
  await phone.backup.runIfDue();
});

test('the errors of the phones', () => {
  assert.equal(problemOf(Object.assign(new Error('x'), { code: 'ERR_FOLDER_LOST' })), 'folder');
  assert.equal(problemOf(Object.assign(new Error('x'), { code: 'ERR_STORAGE_FULL' })), 'storage');
  assert.equal(problemOf(undefined), 'failed');
  assert.equal(problemOf('text'), 'failed');
});
