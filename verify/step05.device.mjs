// Device checks for step 05 on the debug app (Metro running).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { PKG, forceStop, launch, screenshot, waitFor } from './device.mjs';
import { adb, exe, sdk } from './lib.mjs';
import { countFlow } from './step05.flow.mjs';
import { SEED_EXERCISES } from '../mobile/src/data/seedExercises.ts';

const dir = mkdtempSync(join(tmpdir(), 'sd-db-'));
const adbBytes = (...args) => execFileSync(join(sdk(), 'platform-tools', exe('adb')), args, { maxBuffer: 64 * 1024 * 1024 });

/** Copies the database (and its write-ahead log) off the phone and opens it. */
function pullDb() {
  forceStop();
  const local = join(mkdtempSync(join(dir, 'pull-')), 'ironbook.db');
  const names = adb('shell', 'run-as', PKG, 'ls', 'files/SQLite').split(/\s+/);
  for (const suffix of ['', '-wal']) {
    if (names.includes(`ironbook.db${suffix}`)) {
      writeFileSync(local + suffix, adbBytes('exec-out', 'run-as', PKG, 'cat', `files/SQLite/ironbook.db${suffix}`));
    }
  }
  return Object.assign(new DatabaseSync(local), { file: local });
}

before(() => adb('shell', 'pm', 'clear', PKG));
after(() => adb('uninstall', PKG)); // 5.12

countFlow('debug');

let deviceId;
test('5.6 the rows on disk are right', () => {
  const db = pullDb();
  const n = (sql) => db.prepare(sql).get().n;
  assert.equal(n("SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 0 AND dirty = 0 AND id LIKE 'ex-%'"), SEED_EXERCISES.length);
  assert.equal(n("SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 1 AND dirty = 1 AND name LIKE 'Test %'"), 3);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 1);
  const ids = db.prepare("SELECT value FROM settings WHERE key = 'device_id'").all();
  assert.equal(ids.length, 1);
  deviceId = ids[0].value;
  assert.match(deviceId, /^[0-9a-f-]{36}$/);
  assert.equal(n(`SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 1 AND updated_by = '${deviceId}'`), 3);
  db.close();
});

test('5.7 the phone keeps its id', async () => {
  launch();
  await waitFor(new RegExp(`^Exercises: ${SEED_EXERCISES.length + 3}$`));
  const db = pullDb();
  assert.equal(db.prepare("SELECT value FROM settings WHERE key = 'device_id'").get().value, deviceId);
  db.close();
});

test('5.8 a database from a newer app is reported and left alone', async () => {
  const db = pullDb();
  db.exec('PRAGMA user_version = 99');
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  const { file } = db;
  db.close();
  adb('push', file, '/data/local/tmp/sd.db');
  adb('shell', 'run-as', PKG, 'rm', '-f', 'files/SQLite/ironbook.db-wal', 'files/SQLite/ironbook.db-shm');
  adb('shell', 'run-as', PKG, 'cp', '/data/local/tmp/sd.db', 'files/SQLite/ironbook.db');
  adb('shell', 'rm', '/data/local/tmp/sd.db');
  launch();
  await waitFor(/Your workouts could not be opened\. Do not delete the app\./);
  await waitFor(/Database is version 99/);
  screenshot('step-05', 'database-too-new');
  const after = pullDb();
  assert.equal(after.prepare('PRAGMA user_version').get().user_version, 99);
  assert.equal(after.prepare('SELECT COUNT(*) AS n FROM exercises').get().n, SEED_EXERCISES.length + 3);
  after.close();
});
