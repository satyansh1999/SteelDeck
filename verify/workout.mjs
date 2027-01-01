// Prepares databases and operates workouts, rests and routines, for the device checks from step 10 on.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { PKG, tap } from './device.mjs';
import { ROOT, adb, exe, sdk } from './lib.mjs';
import {
  button, byId, field, hideKeyboard, label, nameIn, press, pullDb, pushDb, reveal, row, scroll, search,
  setDump, standardDump, startApp, until, view,
} from './ui.mjs';

const MINUTE = 60_000;
const temp = mkdtempSync(join(tmpdir(), 'sd-workout-'));

export async function poll(what, find, timeout = 10_000) {
  const end = Date.now() + timeout;
  for (;;) {
    const hit = await find();
    if (hit) return hit;
    if (Date.now() > end) throw new Error(`${what}: not so after ${timeout / 1000} s`);
    await sleep(250);
  }
}

// ---- Reading a screen with a running clock ----

/** Builds Dump.java and uses it in place of `uiautomator dump`, which needs a screen that stands still. */
export function installFastDump() {
  const newest = (folder) => join(sdk(), folder, readdirSync(join(sdk(), folder)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
  const android = join(newest('platforms'), 'android.jar');
  const java = (tool, ...args) => execFileSync(process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', tool) : tool, args, { stdio: 'pipe' });
  java('javac', '-nowarn', '--release', '11', '-cp', android, '-d', temp, join(ROOT, 'verify', 'Dump.java'));
  java('java', '-cp', join(newest('build-tools'), 'lib', 'd8.jar'), 'com.android.tools.r8.D8', '--min-api', '30', '--lib', android, '--output', temp, join(temp, 'Dump.class'));
  adb('push', join(temp, 'classes.dex'), '/data/local/tmp/sd-dump.dex');
  const run = 'CLASSPATH=/system/framework/uiautomator.jar:/data/local/tmp/sd-dump.dex app_process /system/bin Dump';
  const first = adb('exec-out', `${run} 2>&1`);
  if (!first.includes('<node')) throw new Error(`the fast screen reader does not work:\n${first.slice(0, 2000)}`);
  setDump(() => {
    const xml = adb('exec-out', `${run} 2>/dev/null`);
    return xml.includes('<node') ? xml : standardDump();
  });
}
export const removeFastDump = () => { setDump(standardDump); adb('shell', 'rm', '-f', '/data/local/tmp/sd-dump.dex'); };

// ---- Prepared databases ----

/** The clock of the phone, in milliseconds. */
export const phoneNow = () => Number(adb('shell', 'date', '+%s').trim()) * 1000;

let pristine;
/** Starts the app once and keeps a copy of its fresh database. Every check starts from that copy. */
export async function keepFreshDb() {
  await startApp();
  const db = pullDb();
  assert.ok(db.prepare("SELECT 1 FROM settings WHERE key = 'device_id'").get(), 'no device_id in the fresh database');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM exercises').get().n, 56, 'starter exercises in the fresh database');
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  db.close();
  pristine = db.file;
}

/** Writes rows with all shared columns. Ids are fixed: workout w, exercises w-e1, sets w-e1-s1. */
function writer(db) {
  const phone = db.prepare("SELECT value FROM settings WHERE key = 'device_id'").get().value;
  const now = phoneNow();
  const insert = (table, at, values) => {
    const all = { ...values, created_at: at, updated_at: at, updated_by: phone, dirty: 1 };
    db.prepare(`INSERT INTO ${table} (${Object.keys(all)}) VALUES (${Object.keys(all).map(() => '?')})`).run(...Object.values(all));
  };
  return {
    sql: (text, ...params) => db.prepare(text).run(...params),
    setting: (key, value) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value),
    /**
     * minutes: how long it took; left out for an open workout. exercises: { ex, rest, note, sets }.
     * sets: { w, r, s, type, done }; in a finished workout they are ticked unless done is false.
     */
    workout({ id, name = 'Push', ago, minutes, routine = null, exercises = [] }) {
      const start = now - ago * MINUTE;
      const day = new Date(start).toLocaleDateString('sv');
      insert('workouts', start, { id, name, routine_id: routine, local_date: day, started_at: start, ended_at: minutes === undefined ? null : start + minutes * MINUTE });
      exercises.forEach((e, i) => {
        const we = `${id}-e${i + 1}`;
        insert('workout_exercises', start, { id: we, workout_id: id, exercise_id: e.ex, position: i, rest_seconds: e.rest ?? null, notes: e.note ?? null });
        (e.sets ?? []).forEach((s, j) => insert('workout_sets', start, {
          id: `${we}-s${j + 1}`, workout_exercise_id: we, position: j, set_type: s.type ?? 'working', weight_kg: s.w ?? null,
          reps: s.r ?? null, duration_s: s.s ?? null, completed_at: (s.done ?? minutes !== undefined) ? start + (j + 1) * 1000 : null,
        }));
      });
    },
    routine({ id, name = 'Push', position = 0, exercises }) {
      insert('routines', now, { id, name, position });
      exercises.forEach((e, i) => insert('routine_exercises', now, {
        id: `${id}-e${i + 1}`, routine_id: id, exercise_id: e.ex, position: i, target_sets: e.sets ?? 3,
        rep_min: e.from ?? 8, rep_max: e.to ?? 12, rest_seconds: e.rest ?? null,
      }));
    },
  };
}

/** Puts a fresh database with the given rows on the phone. The app is stopped afterwards. */
export function prepare(fill = () => {}) {
  assert.ok(pristine, 'keepFreshDb() did not work, see the first error');
  const file = join(mkdtempSync(join(temp, 'db-')), 'ironbook.db');
  copyFileSync(pristine, file);
  const db = Object.assign(new DatabaseSync(file), { file });
  fill(writer(db));
  pushDb(db);
}

/** Runs a query on a copy of the database, while the app goes on. */
function query(sql, ...params) {
  const file = join(mkdtempSync(join(temp, 'read-')), 'ironbook.db');
  const names = adb('shell', 'run-as', PKG, 'ls', 'files/SQLite').split(/\s+/);
  for (const suffix of ['', '-wal']) {
    if (!names.includes(`ironbook.db${suffix}`)) continue;
    writeFileSync(file + suffix, execFileSync(join(sdk(), 'platform-tools', exe('adb')),
      ['exec-out', 'run-as', PKG, 'cat', `files/SQLite/ironbook.db${suffix}`], { maxBuffer: 64 * 1024 * 1024 }));
  }
  const db = new DatabaseSync(file);
  try {
    return db.prepare(sql).all(...params).map((r) => ({ ...r }));
  } finally { db.close(); }
}
/** Polls the database until the query gives exactly these rows. */
export async function onDisk(what, expected, sql, ...params) {
  let rows;
  const end = Date.now() + 8000;
  do {
    try { rows = query(sql, ...params); } catch (e) { rows = e; } // copied in the middle of a write
    if (isDeepStrictEqual(rows, expected)) return;
    await sleep(300);
  } while (Date.now() < end);
  if (rows instanceof Error) throw rows;
  assert.deepEqual(rows, expected, `in the database: ${what}`);
}
/** The first row of a query, as soon as there is one that fits. */
export const fromDisk = (what, sql, fits = () => true) => poll(`in the database: ${what}`, () => {
  try { return query(sql).find(fits); } catch { return undefined; }
});

// ---- Controls ----

const same = (a, b) => a.trim().toLowerCase() === b.toLowerCase();
/** A button of a question. Android may show the texts of a dialog in capitals. */
export const answerButton = (name) => (list) => list.find((n) => /^button[123]$/.test(n.id) && same(n.text, name))
  ?? list.find((n) => n.clickable && !n.input && (same(n.text, name) || same(n.desc, name))) ?? button(name)(list);

/** Waits for a question or message, and gives an answer. */
export async function answer(pattern, name) {
  await until(`the question ${pattern}`, label(pattern));
  tap(await until(`the answer "${name}"`, answerButton(name)));
  await until(`the question ${pattern} closes after "${name}"`, (list) => !label(pattern)(list));
}

export async function tapId(id) {
  tap(await reveal(`testID "${id}"`, byId(id)));
}
/** What an element shows: its own text and the texts inside it, else its description. */
export const textOf = (id) => (list) => {
  const box = byId(id)(list);
  if (!box) return undefined;
  const inside = list.filter((n) => n !== box && n.text && n.x1 >= box.x1 && n.x2 <= box.x2 && n.y1 >= box.y1 && n.y2 <= box.y2);
  return [box.text, ...inside.map((n) => n.text)].filter(Boolean).join(' ') || box.desc;
};
export async function shows(id, expected) {
  await hideKeyboard();
  await reveal(`testID "${id}"`, byId(id));
  let now;
  try {
    await until('', (list) => { now = textOf(id)(list); return expected instanceof RegExp ? expected.test(now ?? '') : now === expected; }, 8000);
  } catch { assert.fail(`"${id}" shows "${now}", expected ${expected}`); }
}
export async function gone(id) {
  await until(`testID "${id}" goes away`, (list) => !byId(id)(list));
}

/** Taps the tick and waits for its new state. Does not close the keyboard first. */
export async function tick(id, checked = true) {
  await tapId(`${id}-tick`);
  await until(`${id}-tick is ${checked ? '' : 'not '}ticked`, (list) => { const n = byId(`${id}-tick`)(list); return n && n.checked === checked; });
}
export async function longPress(id) {
  await hideKeyboard();
  const { x, y } = await reveal(`testID "${id}"`, byId(id));
  adb('shell', 'input', 'swipe', ...[x, y, x, y, 800].map(String));
}
/** Chooses an action of a sheet. `marker` is another action, to see the sheet open and close. */
export async function pick(name, marker) {
  await until(`the sheet with "${marker}"`, button(marker));
  tap(await until(`the action "${name}"`, button(name)));
  await until(`the sheet closes after "${name}"`, (list) => !button(marker)(list));
}
export async function setMenu(id, action) {
  await hideKeyboard();
  await tapId(`${id}-type`);
  await pick(action, action === 'Delete set' ? 'Drop set' : 'Delete set');
}
export async function exerciseMenu(n, action) {
  await hideKeyboard();
  await tapId(`e${n}-menu`);
  await pick(action, action === 'Exercise history' ? 'Move up' : 'Exercise history');
}

/** Opens the app and the workout that is not finished. */
export async function openWorkout() {
  await startApp();
  await press('Continue');
  await until('the workout with the field "Workout name"', field('Workout name'));
}
/** In the list of exercises: search, tap, and wait until the list closes. */
export async function pickExercise(name) {
  await until('the list with the field "Search"', field('Search'));
  await search(name);
  await hideKeyboard();
  tap(await reveal(`row "${name}"`, row(name)));
  await until(`the list closes after "${name}"`, (list) => !field('Search')(list));
}
export const openLink = (path) => adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `steeldeck://${path}`, PKG);

/** Scrolls down from the top and returns what `key(node)` gives, in the order on screen. */
export async function inOrder(key) {
  const found = [];
  await hideKeyboard();
  for (let i = 0, still = 0; i < 20 && still < 2; i++) {
    const before = found.length;
    for (const n of (await view()).sort((a, b) => a.y - b.y)) {
      const k = !n.input && key(n);
      if (k && !found.includes(k)) found.push(k);
    }
    still = found.length === before ? still + 1 : 0;
    scroll(0.3);
  }
  return found;
}
/** Which of these names stands next to an element, for example to the menu of an exercise. */
export const nameBeside = (id, names) => (list) => {
  const at = byId(id)(list);
  const near = at && list.filter((n) => !n.input && names.some((name) => nameIn(name).test(n.text || n.desc)))
    .sort((a, b) => Math.abs(a.y - at.y) - Math.abs(b.y - at.y))[0];
  return near && names.find((name) => nameIn(name).test(near.text || near.desc));
};

/** "1:02:03" or "2:03" in seconds. */
export const toSeconds = (text) => text.match(/\d+(:\d\d)+/)[0].split(':').reduce((s, part) => s * 60 + Number(part), 0);

// ---- Rest and alarm ----

/** The stored rest { endsAt, totalS }, as soon as it fits. */
export async function storedRest(fits = () => true) {
  const r = await fromDisk('a running rest', "SELECT value FROM settings WHERE key = 'rest' AND value <> ''", (x) => fits(JSON.parse(x.value)));
  return JSON.parse(r.value);
}
export async function restOnScreen(rest) {
  const text = await until('the rest bar', textOf('rest-time'));
  const left = (rest.endsAt - phoneNow()) / 1000;
  assert.ok(Math.abs(toSeconds(text) - left) <= 4, `the rest bar shows ${text}, but ${left.toFixed(0)} s are left`);
}
/** The times of the app's alarms by the clock, from `dumpsys alarm`. */
export function alarms() {
  const found = new Map();
  const line = new RegExp(`Alarm\\{(\\w+) type [01] (?:origWhen|when) (\\d+)[^}]*\\b${PKG.replaceAll('.', '\\.')}\\}`, 'g');
  for (const [, id, when] of adb('shell', 'dumpsys', 'alarm').matchAll(line)) found.set(id, Number(when));
  return [...found.values()];
}
export async function alarmAt(endsAt) {
  let now = [];
  try {
    await poll('', () => { now = alarms(); return now.length === 1 && Math.abs(now[0] - endsAt) <= 2000; }, 8000);
  } catch { assert.fail(`expected one alarm at ${endsAt} (within 2 s), dumpsys alarm has: ${now.join(', ') || 'none'}`); }
}
export const noAlarm = () => poll('the alarm is cancelled', () => alarms().length === 0);

/** Is the message in the list of notifications that show now? Old ones in the archive do not count. */
export function notified(text) {
  const all = adb('shell', 'dumpsys', 'notification', '--noredact').replaceAll('\r', '').split('\n');
  const start = all.findIndex((l) => /^\s*Notification List:/.test(l));
  if (start < 0) return false;
  const length = all.slice(start + 1).findIndex((l) => l.trim() && !/^ {4}/.test(l));
  const records = all.slice(start + 1, length < 0 ? undefined : start + 1 + length).join('\n').split('NotificationRecord(');
  return records.some((r) => r.includes(`pkg=${PKG}`) && r.includes(text));
}
/** Does a window keep the screen on? */
export const screenKeptOn = () => /SCREEN_BRIGHT_WAKE_LOCK\s+'WindowManager/.test(adb('shell', 'dumpsys', 'power'));
