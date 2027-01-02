import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { exportBackup, importWithReport } from '../src/backup/backup.ts';
import { backupStatus } from '../src/backup/backupStatus.ts';
import { BACKED_UP, isLeftOut } from '../src/backup/settingsBackup.ts';
import type { Db } from '../src/db/db.ts';
import { getSetting, setSetting } from '../src/db/rows.ts';
import { readSettings } from '../src/settings.ts';
import { restoredText } from '../src/components/settings/settingsTexts.ts';
import { newPhone, oldExport, oldPhone, own, train } from './dataHelpers.ts';

const ALL: Record<string, string> = {
  theme_mode: 'dark', color_theme: 'navy', unit: 'lb', step_kg: '2.26796185', weekly_goal: '5', sets_min: '8', sets_max: '16',
  progress_time: '6m', progress_exercise: 'ex-squat', progress_muscle: 'glutes', progress_sections: 'volume,workouts',
  auto_backup_frequency: 'daily', auto_backup_keep: '12',
};
const choose = (db: Db, values: Record<string, string>) => { for (const [k, v] of Object.entries(values)) setSetting(db, k, v); };
const stored = (db: Db) => Object.fromEntries(db.all<{ key: string; value: string }>('SELECT key, value FROM settings').map((r) => [r.key, r.value]));
const fileWith = (settings: unknown) => JSON.stringify({ app: 'ironbook', schemaVersion: 1, records: [], settings });
/** What a phone with these own settings has after a restore of those. */
function restored(settings: unknown, mine: Record<string, string> = {}) {
  const { env, db } = newPhone('a');
  choose(db, mine);
  const report = importWithReport(env, fileWith(settings));
  return { ...report, stored: stored(db) };
}

test('everything that was chosen gets to another phone, and a second time nothing', () => {
  const a = newPhone('a'), b = newPhone('b');
  choose(a.db, { ...ALL, device_id: 'a', last_backup_at: '5', expiry_notice: '1', auto_backup_on: '1', auto_backup_folder: 'x' });
  const file = exportBackup(a.env);
  const { settings } = JSON.parse(file);
  assert.deepEqual(settings, ALL);
  assert.deepEqual(Object.keys(ALL).sort(), [...BACKED_UP].sort());
  assert.deepEqual(importWithReport(b.env, file), { rows: 0, merged: 0, settings: 13 });
  const { last_backup_at: _at, ...there } = stored(b.db);
  assert.deepEqual(there, ALL);
  assert.equal(importWithReport(b.env, file).settings, 0);
  assert.deepEqual(readSettings(b.db), readSettings(a.db));
});

test('a default never becomes a choice, and a broken value does not get into a file', () => {
  const { env, db } = newPhone('a');
  assert.deepEqual(JSON.parse(exportBackup(env)).settings, {});
  choose(db, { unit: 'stone', weekly_goal: '', progress_sections: '', sets_min: '9' });
  assert.deepEqual(JSON.parse(exportBackup(env)).settings, { progress_sections: '', sets_min: '9' });
});

test('what was chosen on this phone stays, each choice by itself', () => {
  assert.deepEqual(restored(ALL, { theme_mode: 'light', weekly_goal: '2' }).stored, { ...ALL, theme_mode: 'light', weekly_goal: '2' });
  const kg = restored(ALL, { unit: 'kg', sets_max: '12' }).stored;
  assert.deepEqual([kg.unit, kg.step_kg, kg.sets_min, kg.sets_max], ['kg', undefined, undefined, '12']);
  const step = restored(ALL, { step_kg: '5' }).stored;
  assert.deepEqual([step.unit, step.step_kg], [undefined, '5']);
});

test('a broken or unknown value loses only itself', () => {
  const broken = {
    theme_mode: 'neon', color_theme: 'nope', unit: 'stone', step_kg: '-1', weekly_goal: '0', sets_min: 'x', sets_max: '2.5',
    progress_time: '9w', progress_exercise: 'nobody', progress_muscle: 'adductors', progress_sections: 'moon', auto_backup_frequency: 'hourly', auto_backup_keep: '101',
  };
  assert.deepEqual(restored(broken), { rows: 0, merged: 0, settings: 0, stored: {} });
  for (const [key, value] of Object.entries(broken)) {
    const { [key]: gone, ...rest } = restored({ ...ALL, [key]: value }).stored;
    assert.equal(gone, undefined, key);
    // 5 lb is no step for kg, which is the unit then.
    const expected = Object.fromEntries(Object.entries(ALL).filter(([k]) => k !== key && !(key === 'unit' && k === 'step_kg')));
    assert.deepEqual(rest, expected, key);
  }
  assert.equal(restored({ ...ALL, progress_sections: 'moon,volume,volume,sets' }).stored.progress_sections, 'volume,sets');
});

test('the two numbers of the sets must fit together', () => {
  assert.equal(restored({ sets_min: '20', sets_max: '10' }).settings, 0);
  assert.equal(restored({ sets_min: '30' }).settings, 0); // more than the default of the other
  assert.deepEqual(restored({ sets_min: '12' }).stored, { sets_min: '12' });
});

test('settings never stop a restore, and nothing unknown gets in', () => {
  for (const settings of [undefined, null, 5, 'x', [], [['unit', 'lb']], { unit: 1, theme_mode: null, weekly_goal: {} },
    { device_id: 'z', last_backup_at: '1', auto_backup_on: '1', auto_backup_folder: 'f', expiry_notice: '1', other: 'x' }]) {
    assert.deepEqual(restored(settings), { rows: 0, merged: 0, settings: 0, stored: {} }, JSON.stringify(settings));
  }
  const { env, db } = newPhone('b');
  assert.equal(importWithReport(env, '{"app":"ironbook","schemaVersion":1,"records":[],"settings":{"__proto__":{"unit":"lb"}}}').settings, 0);
  assert.equal(getSetting(db, 'unit'), null);
});

test('a file of 2.1 has no settings', () => {
  const a = oldPhone('a');
  choose(a.db, ALL);
  train(a, 'ex-squat');
  assert.deepEqual(importWithReport(newPhone('b').env, oldExport(a)), { rows: 3, merged: 0, settings: 0 });
});

test('if the restore fails, no setting has changed', () => {
  const { env, db } = newPhone('a');
  const orphan = { table_name: 'workout_sets', id: 's', updated_at: 5, updated_by: 'x', schema_version: 1,
    data: { id: 's', workout_exercise_id: 'nowhere', position: 0, created_at: 1, updated_at: 5, updated_by: 'x' } };
  assert.throws(() => importWithReport(env, JSON.stringify({ app: 'ironbook', schemaVersion: 1, records: [orphan], settings: ALL })));
  assert.deepEqual(stored(db), {});
});

test('the remembered exercise follows a merge', () => {
  const a = oldPhone('a'), b = newPhone('b');
  const mine = own(a.env, 'Hip adduction');
  train(a, mine);
  const old = JSON.parse(oldExport(a));
  assert.equal(importWithReport(b.env, JSON.stringify({ ...old, settings: { progress_exercise: mine } })).settings, 1);
  assert.equal(getSetting(b.db, 'progress_exercise'), 'ex-hip-adduction');
});

test('settings do not count for the backup reminder', () => {
  const { env, db, clock } = newPhone('a');
  train({ env, db, clock }, 'ex-squat');
  const before = backupStatus(db);
  importWithReport(env, fileWith(ALL));
  assert.deepEqual(backupStatus(db), before);
});

test('the message of a restore', () => {
  assert.deepEqual([[0], [1], [12, 2], [1, 1, 1], [12, 0, 4], [0, 0, 1], [0, 0, 4], [0, 3], [12, 2, 4]].map(([r, m, s]) => restoredText(r, m, s)), [
    'Everything was already there', '1 entry was restored', '12 entries were restored, 2 duplicates merged',
    '1 entry and 1 setting were restored, 1 duplicate merged', '12 entries and 4 settings were restored',
    '1 setting was restored', '4 settings were restored', 'Everything was already there, 3 duplicates merged',
    '12 entries and 4 settings were restored, 2 duplicates merged']);
});

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const FILES = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.startsWith('db/'))
  .map((name) => ({ name, code: readFileSync(SRC + name, 'utf8') }));

/** The texts behind a name like KEY or KEYS: of the file itself, or exported by another one. */
function textsOf(name: string, code: string): string[] {
  const declared = new RegExp(`const ${name}\\b[^=]*=\\s*(\\{[^}]*\\}|'[^']*')`);
  const value = declared.exec(code) ?? FILES.map((f) => new RegExp(`export ${declared.source}`).exec(f.code)).find((m) => m !== null);
  return [...(value?.[1] ?? '').matchAll(/'([^']*)'/g)].map((m) => m[1]);
}

test('every setting that the app stores is in a backup, or left out on purpose', () => {
  const found = new Set<string>();
  for (const { name, code } of FILES) {
    if (name === 'backup/settingsBackup.ts') continue; // only what it was asked for
    for (const [, key] of code.matchAll(/\bsetSetting\(\s*[\w.]+\s*,\s*('[^']*'|[\w.]+)/g)) {
      const keys = key.startsWith("'") ? [key.slice(1, -1)] : textsOf(key.split('.')[0], code);
      assert.ok(keys.length > 0, `${name}: can't tell which setting "${key}" is. Use a const with its text`);
      for (const k of keys) found.add(k);
    }
  }
  assert.deepEqual([...found].filter((k) => !BACKED_UP.includes(k) && !isLeftOut(k)), [], 'add it to CHECKS or LEFT_OUT in settingsBackup.ts');
  assert.deepEqual(BACKED_UP.filter((k) => !found.has(k)), [], 'nobody stores this one');
});
