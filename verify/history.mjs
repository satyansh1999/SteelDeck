// Dated workouts, expected texts, backup files and the system's file picker, for the device checks from step 20 on.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { PKG, tap } from './device.mjs';
import { APP, adb, exe, sdk } from './lib.mjs';
import { button, byId, closeSheet, hideKeyboard, label, openSheet, openTab, press, reveal, revealChoice, startApp, title, typeInto, until } from './ui.mjs';
import { phoneNow, pick, poll, shows, tapId, textOf } from './workout.mjs';

export { toTabs } from './ui.mjs';

const temp = mkdtempSync(join(tmpdir(), 'sd-history-'));
/** A file of the app that runs in node, for example core('backup/backup.ts'). */
export const core = (file) => import(pathToFileURL(join(APP, 'src', ...file.split('/'))).href);

/** The checks delete the data of the app, and one uninstalls it: never do that on a real phone. */
export function assertEmulator() {
  const devices = adb('devices').split('\n').map((l) => l.trim().split(/\s+/)).filter((d) => d[1] === 'device');
  assert.equal(devices.length, 1, `exactly one device must be connected, not: ${devices.map((d) => d[0]).join(', ') || 'none'}`);
  const serial = devices[0][0];
  assert.ok(/^emulator-\d+$/.test(serial) || adb('shell', 'getprop', 'ro.kernel.qemu').trim() === '1',
    `${serial} is not an emulator. These checks delete the workouts of the app, so they refuse to run on it.`);
}

// ---- Days ----

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = (n) => String(n).padStart(2, '0');
const local = (date, hours = 0, minutes = 0) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes);
};
export const dateOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const addDays = (date, n) => { const d = local(date, 12); d.setDate(d.getDate() + n); return dateOf(d.getTime()); };
/** Monday is 0. */
export const weekdayOf = (date) => (local(date).getDay() + 6) % 7;
export const daysIn = (year, month) => new Date(year, month, 0).getDate();
/** "Fri, 1 Jan 2027" and "January 2027", written here on purpose and not taken from the app. */
export const dayText = (date) => { const d = local(date); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
export const monthText = (year, month) => `${MONTHS[month - 1]} ${year}`;
export const isMonthText = (text) => new RegExp(`^(${MONTHS.join('|')}) \\d{4}$`).test(text);

let today;
/** Takes over the time zone of the phone, so that both have the same days. */
export function usePhoneTime() {
  const zone = adb('shell', 'getprop', 'persist.sys.timezone').trim();
  if (zone) process.env.TZ = zone;
  today = dateOf(phoneNow());
  assert.equal(today, adb('shell', 'date', '+%F').trim(), 'the phone and node have a different date');
}
export const phoneToday = () => today;

// ---- Workouts ----

const MINUTE = 60_000;
/**
 * A workout on a given day; `db` is the writer of prepare(). A time of today is moved to the part
 * of the day that is over: it is never in the future and keeps its order.
 */
export function dated(db, { date, time = '18:00', minutes = 58, ...workout }) {
  let start = local(date, ...time.split(':').map(Number)).getTime();
  if (date === today) {
    const midnight = local(date).getTime();
    start = Math.round(midnight + ((start - midnight) / (1440 * MINUTE)) * Math.max(0, phoneNow() - midnight - minutes * MINUTE));
  }
  db.workout({ ...workout, minutes, ago: 0 });
  db.sql('UPDATE workouts SET local_date = ?, started_at = ?, ended_at = ?, created_at = ?, updated_at = ? WHERE id = ?',
    date, start, start + minutes * MINUTE, start, start, workout.id);
  db.sql('UPDATE workout_sets SET completed_at = ? + (position + 1) * 1000 WHERE completed_at IS NOT NULL AND workout_exercise_id LIKE ?', start, `${workout.id}-e%`);
  // Else they count as changed today, and the backup status says so.
  db.sql('UPDATE workout_exercises SET created_at = ?, updated_at = ? WHERE workout_id = ?', start, start, workout.id);
  db.sql('UPDATE workout_sets SET created_at = ?, updated_at = ? WHERE workout_exercise_id LIKE ?', start, start, `${workout.id}-e%`);
}

const LB = 0.45359237;
const whole = (kg, unit) => Math.round(unit === 'lb' ? kg / LB : kg).toLocaleString('en');
/** "18 sets · 6,240 kg" of sets as { type, w, r, done }. */
export function totals(sets, unit = 'kg') {
  const counted = sets.filter((s) => s.done !== false && s.type !== 'warmup');
  return `${counted.length} sets · ${whole(counted.reduce((kg, s) => kg + Math.max(0, s.w ?? 0) * (s.r ?? 0), 0), unit)} ${unit}`;
}
/** The card of a workout in the list or the calendar contains all these texts. */
export async function cardShows(id, ...texts) {
  await reveal(`the card of "${id}"`, byId(`history-${id}`));
  let now;
  try {
    await until('', (list) => { now = `${textOf(`history-${id}`)(list)} | ${byId(`history-${id}`)(list)?.desc}`; return now && texts.every((t) => now.includes(t)); }, 8000);
  } catch { assert.fail(`the card of "${id}" shows "${now}", expected ${texts.map((t) => `"${t}"`).join(' and ')}`); }
  return now;
}
/** The card shows the sets and the volume that follow from the rows on disk. */
export async function cardMatchesDisk(id, unit = 'kg') {
  const sets = rowsOnDisk(`SELECT s.set_type AS type, s.weight_kg AS w, s.reps AS r FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
    WHERE we.workout_id = ? AND s.completed_at IS NOT NULL AND s.deleted_at IS NULL AND we.deleted_at IS NULL`, id);
  return cardShows(id, totals(sets, unit));
}

// ---- Reading the database while the app goes on ----

export const TABLES = ['exercises', 'routines', 'routine_exercises', 'workouts', 'workout_exercises', 'workout_sets', 'body_weights'];
const adbBytes = (...args) => execFileSync(join(sdk(), 'platform-tools', exe('adb')), args, { maxBuffer: 64 * 1024 * 1024 });
const inApp = (...args) => adb('shell', 'run-as', PKG, ...args);

function withCopy(use) {
  for (let attempt = 1; ; attempt++) {
    const file = join(mkdtempSync(join(temp, 'read-')), 'ironbook.db');
    const names = inApp('ls', 'files/SQLite').split(/\s+/);
    for (const suffix of ['', '-wal']) {
      if (names.includes(`ironbook.db${suffix}`)) writeFileSync(file + suffix, adbBytes('exec-out', 'run-as', PKG, 'cat', `files/SQLite/ironbook.db${suffix}`));
    }
    const db = new DatabaseSync(file);
    try { return use(db); } catch (e) { if (attempt === 3) throw e; } finally { db.close(); } // copied in the middle of a write
  }
}
const plain = (list) => list.map((r) => ({ ...r }));
/** The rows now, without waiting. To wait for a change use onDisk or fromDisk of workout.mjs. */
export const rowsOnDisk = (sql, ...params) => withCopy((db) => plain(db.prepare(sql).all(...params)));
/** Every row of every table with the user's data, to see that nothing changed. */
export const everything = () => withCopy((db) => Object.fromEntries(TABLES.map((t) => [t, plain(db.prepare(`SELECT * FROM ${t} ORDER BY id`).all())])));
/** What belongs into a backup: no untouched starter exercises, and not the mark for a later backend. */
export const savable = (tables) => Object.fromEntries(Object.entries(tables).map(([t, list]) => [t, list.filter((r) => r.updated_at > 0).map(({ dirty: _dirty, ...r }) => r)]));

// ---- Screens ----

export async function openHistory() {
  await startApp();
  await openTab('History');
}
/** One button in the header changes between both. It is not tapped if the wanted one shows already. */
export async function showCalendar() {
  const at = await until('the history', (list) => byId('chip-list')(list) ?? byId('chip-calendar')(list));
  if (at.id === 'chip-calendar') tap(at);
  await until('the calendar', (list) => byId('month-title')(list) && byId('chip-list')(list));
}
export async function showList() {
  const at = await until('the history', (list) => byId('chip-list')(list) ?? byId('chip-calendar')(list));
  if (at.id === 'chip-list') tap(at);
  await until('the list', (list) => byId('chip-calendar')(list) && !byId('month-title')(list));
}
export async function openCalendar() {
  await openHistory();
  await showCalendar();
}
export async function openSettings() {
  await startApp();
  await openTab('Settings');
}
/** A text without icons and punctuation between its parts: "Weekly goal 3 workouts a week". */
export const plainText = (text) => (text ?? '').replace(/[\uE000-\uF8FF]/g, ' ').replace(/[,.](?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
/** A row of the settings shows exactly these texts: its title, and the second line with the present value. */
export async function settingShows(id, ...texts) {
  await until('the settings in front, and no sheet', (list) => byId(id)(list) ?? title('Settings')(list));
  await reveal(`the row "${id}"`, byId(id));
  const expected = plainText(texts.join(' '));
  let now;
  try {
    await until('', (list) => { now = plainText(textOf(id)(list)); return now === expected; }, 6000);
  } catch { assert.fail(`the row "${id}" shows "${now}", expected "${expected}"`); }
}
/** Types both numbers of "Sets per muscle and week" and presses "Save". With wrong numbers the sheet stays open. */
export async function saveSets(min, max) {
  await openSheet('set-sets');
  await typeInto('sets-min', min);
  await typeInto('sets-max', max);
  await press('Save');
}

const anyFilter = (list) => list.find((n) => n.id.startsWith('filter-'));
/** Ticks these values of a filter, or unticks them: setFilter('muscle', 'chest', 'back'). */
export async function setFilter(key, ...values) {
  await openSheet(`filter-${key}`, anyFilter);
  for (const value of values) {
    const id = `filter-${key}-${value}`;
    const choice = await revealChoice(id);
    tap(choice);
    await until(`"${id}" changes`, (list) => byId(id)(list) && byId(id)(list).checked !== choice.checked);
  }
  await closeSheet(`filter-${key}`);
}
/** The time in the history has one value, so the sheet closes by itself. */
export async function setTime(value) {
  await openSheet('filter-time', anyFilter);
  tap(await revealChoice(`filter-time-${value}`));
  await until('the sheet of the time closes', byId('filter-time'));
}
/** Takes one filter away with its cross. */
export async function removeFilter(key) {
  await hideKeyboard();
  const cross = byId(`filter-${key}-clear`);
  tap(await reveal(`the cross of "${key}"`, cross, anyFilter));
  await until(`the filter "${key}" is gone`, (list) => anyFilter(list) && !cross(list));
}

/** No filter is set, as far as the chips in view tell. */
export const unfiltered = (list) => byId('filter-muscle')(list)?.desc === 'Muscle: all' && !list.some((n) => /^filter-(\w+-clear|clear-all)$/.test(n.id));
/** "Clear all" is the last chip, so it may have to be scrolled into view. */
export async function clearFilters() {
  await hideKeyboard();
  tap(await reveal('"Clear all"', byId('filter-clear-all'), anyFilter));
  await until('no filter is set', unfiltered);
}

/** A swipe to the left over this part of the width of a card, slow enough not to count as a flick. */
export async function swipeCard(id, part) {
  const card = await reveal(`the card of "${id}"`, byId(`history-${id}`));
  const from = card.x2 - card.width * 0.08;
  adb('shell', 'input', 'swipe', ...[from, card.y, from - card.width * part, card.y, 900].map((n) => String(Math.round(n))));
}

/** Opens a finished workout from its card. */
export async function openCard(id) {
  await tapId(`history-${id}`);
  await until(`the workout "${id}" with "Edit"`, (list) => byId('workout-edit')(list) && !byId(`history-${id}`)(list));
}
export async function startEditing() {
  await tapId('workout-edit');
  await until('the cards of the exercises with their fields', (list) => list.some((n) => n.input));
}
/** Does not close the keyboard first: what is being typed must be saved too. */
export async function stopEditing() {
  await tapId('workout-edit');
  await until('no field after "Done"', (list) => byId('workout-edit')(list) && !list.some((n) => n.input));
}
export async function workoutMenu(action) {
  await hideKeyboard();
  await tapId('workout-menu');
  await pick(action, action === 'Repeat' ? 'Save as routine' : 'Repeat');
}
/** Goes one month back or forward in the calendar. */
export async function turnTo(button, year, month) {
  await tapId(button);
  await shows('month-title', monthText(year, month));
}

// ---- Backup files ----

/** Another window in front of the app, for example the share sheet. */
const inFront = () => adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity[:=].*?([\w.]+\/[\w.$]+)/)?.[1] ?? '';

export const removeCachedBackups = () => adb('shell', `run-as ${PKG} sh -c 'rm -f cache/*backup*.json'`);
/** "Save file" on the first tab or "Save a backup" in the settings. Closes the share sheet, gives the answer, and returns the file from the cache as { name, text }. */
export async function saveBackup(reply = 'Yes') {
  removeCachedBackups();
  await hideKeyboard();
  tap(await reveal('"Save file" or the row "Save a backup"', (list) => byId('backup-save')(list) ?? button('Save file')(list)));
  await poll('the share sheet opens', () => /chooser|intentresolver/i.test(inFront()), 15_000);
  const files = inApp('ls', 'cache').split(/\s+/).filter((f) => f.endsWith('.json'));
  assert.deepEqual(files, [`steeldeck-backup-${today}.json`], 'the file in the cache of the app');
  const text = adbBytes('exec-out', 'run-as', PKG, 'cat', `cache/${files[0]}`).toString('utf8');
  // While the sheet still moves in, Android ignores Back: then again.
  for (let i = 0; i < 4 && !inFront().startsWith(PKG); i++) {
    adb('shell', 'input', 'keyevent', '4');
    await poll('the share sheet closes', () => inFront().startsWith(PKG), 3000).catch((e) => { if (i === 3) throw e; });
  }
  await until('the question after the share sheet', label(/Did you save the file\?/));
  if (reply) await press(reply);
  return { name: files[0], text };
}

/** An empty database in node with the code of the app: { env, clock, importBackup, exportBackup, saveRow }. */
export async function nodePhone(deviceId, now = 1_000_000) {
  const [{ openNodeDb }, { migrate }, { seedExercises }, { saveRow }, backup] = await Promise.all(
    ['db/nodeDb.ts', 'db/migrations.ts', 'data/seedExercises.ts', 'db/rows.ts', 'backup/backup.ts'].map(core));
  const clock = { t: now };
  const db = openNodeDb();
  migrate(db);
  seedExercises(db);
  let ids = 0;
  const env = { db, deviceId, now: () => clock.t, newId: () => `${deviceId}-${++ids}` };
  return { env, clock, saveRow, ...backup };
}
export const everythingIn = (env) => Object.fromEntries(TABLES.map((t) => [t, env.db.all(`SELECT * FROM ${t} ORDER BY id`)]));

const DOWNLOADS = '/sdcard/Download';
const pushed = new Set();
/** Puts a file into the downloads of the emulator. removeDownloads() takes it away again. */
export function pushDownload(name, content) {
  assert.match(name, /^sd-check-[\w.-]+$/, 'only files of these checks, so that nothing of the user is replaced');
  const file = join(temp, name);
  writeFileSync(file, content);
  pushed.add(name);
  adb('push', file, `${DOWNLOADS}/${name}`);
  try { // the picker lists what the media index knows
    adb('shell', 'content', 'call', '--uri', 'content://media', '--method', 'scan_file', '--arg', `/storage/emulated/0/Download/${name}`);
  } catch { /* Android also finds it by itself */ }
  return name;
}
export function removeDownloads() {
  for (const name of pushed) adb('shell', 'rm', '-f', `${DOWNLOADS}/${name}`);
  pushed.clear();
}

/** Chooses a file in Android's own file picker. Its texts are those of Android 15 in English. */
async function pickFile(name) {
  const file = (list) => list.find((n) => !n.input && n.text === name);
  const soon = async (time) => { try { return await until(name, file, time); } catch { return undefined; } };
  try {
    await poll('the picker opens', () => /documentsui/i.test(inFront()), 15_000);
    let hit = await soon(4000);
    if (!hit) {
      tap(await until('the button "Show roots"', (list) => list.find((n) => /^show roots$/i.test(n.desc))));
      tap(await until('"Downloads" in the menu', (list) => list.filter((n) => /^downloads?$/i.test(n.text)).sort((a, b) => b.y - a.y)[0]));
      hit = await soon(6000) ?? await reveal(`the file "${name}"`, file);
    }
    tap(hit);
    await poll('the picker closes', () => inFront().startsWith(PKG));
  } catch (e) {
    throw new Error(`Android's file picker did not work as pickFile() in verify/history.mjs expects, for "${name}". In front: ${inFront()}. ${e.message}`, { cause: e });
  }
}
/** "Restore from file" with a file of pushDownload(), until the message shows. */
export async function restore(name, message) {
  await tapId('backup-restore');
  await pickFile(name);
  await reveal(`the message ${message}`, label(message));
  const ok = await until('the screen', (list) => ({ button: list.find((n) => n.id === 'button1') })); // if it is a dialog
  if (ok.button) tap(ok.button);
}
