// Device checks for steps 20 to 25 on the debug app (Metro running). See docs/test-plans/steps-20-25.md.
// Only for the emulator: the data of the app is deleted, and 24.3 uninstalls it.
// Every check puts its own prepared database on the phone, so each can run alone. One step only:
//   node --test --test-name-pattern "^21\." verify/step20-25.device.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot, tap } from './device.mjs';
import {
  addDays, assertEmulator, cardMatchesDisk, cardShows, dated, dayText, daysIn, everything, everythingIn, isMonthText,
  monthText, nodePhone, openCalendar, openCard, openHistory, openSettings, phoneToday, pushDownload, removeCachedBackups,
  removeDownloads, restore, rowsOnDisk, savable, saveBackup, startEditing, stopEditing, toTabs, totals, turnTo,
  usePhoneTime, weekdayOf, workoutMenu,
} from './history.mjs';
import { APP, adb } from './lib.mjs';
import {
  button, byId, choose, density, field, hideKeyboard, idsWith, label, nameIn, openTab, press, reveal, screenSize, scroll,
  startApp, tab, typeInto, until, view,
} from './ui.mjs';
import {
  alarms, answer, fromDisk, inOrder, installFastDump, keepFreshDb, onDisk, openLink, phoneNow, pickExercise, poll, prepare,
  removeFastDump, setMenu, shows, storedRest, tapId, textOf, tick,
} from './workout.mjs';

const PERMISSION = 'android.permission.POST_NOTIFICATIONS';
const BENCH = 'ex-bench-press', DIP = 'ex-dip', FLY = 'ex-cable-fly', ROW = 'ex-barbell-row', SQUAT = 'ex-squat';
const DAY = 86_400_000;
const shot = (name) => screenshot('step20-25', name);
const errors = [];

let night, emulator = false;
/** Node goes on with the checks when before() fails, so each one asks again. */
const onlyOnEmulator = () => assert.ok(emulator, 'not run: no single emulator is connected, see the first error');

/** A test that leaves a screenshot when it fails, and collects the errors in logcat. */
function check(name, run) {
  test(name, async (t) => {
    onlyOnEmulator();
    try {
      await run(t);
    } catch (e) {
      try { shot(`failed-${name.split(' ')[0]}`); } catch { /* the first error matters */ }
      throw e;
    } finally {
      errors.push(...fatalErrors().map((line) => `${name}: ${line.trim()}`));
      try { clearLog(); } catch { /* then a line is listed twice */ }
    }
  });
}

const SETTINGS = { show_ime_with_hard_keyboard: '1', stylus_handwriting_enabled: '0' };
const old = {};
before(async () => {
  assertEmulator();
  emulator = true;
  usePhoneTime();
  for (const [name, value] of Object.entries(SETTINGS)) {
    old[name] = adb('shell', 'settings', 'get', 'secure', name).trim();
    adb('shell', 'settings', 'put', 'secure', name, value);
  }
  night = adb('shell', 'cmd', 'uimode', 'night').match(/:\s*(yes|no|auto)/)?.[1] ?? 'no';
  adb('shell', 'cmd', 'uimode', 'night', 'no');
  assert.match(adb('shell', 'pm', 'clear', PKG), /Success/, `${PKG} is not installed`);
  adb('shell', 'pm', 'grant', PKG, PERMISSION);
  installFastDump();
  await keepFreshDb();
  clearLog();
});
after(() => {
  if (!emulator) return;
  if (night) adb('shell', 'cmd', 'uimode', 'night', night);
  for (const [name, value] of Object.entries(old)) {
    if (value === 'null') adb('shell', 'settings', 'delete', 'secure', name);
    else adb('shell', 'settings', 'put', 'secure', name, value);
  }
  removeDownloads();
  try { removeCachedBackups(); } catch { /* the app is not installed */ }
  removeFastDump();
});

// ---- Prepared workouts ----

const times = (n, set) => Array.from({ length: n }, () => ({ ...set }));
const bench = (...sets) => ({ ex: BENCH, sets });
/** An open workout, started 25 minutes ago. */
const open = (...exercises) => ({ id: 'open', name: 'Still open', ago: 25, exercises: exercises.length ? exercises : [bench({ w: 60, r: 8 })] });
const NEW_YEARS_EVE = '2026-12-31';
const pushDay = [bench({ w: 60, r: 8 }, { w: 62.5, r: 6 }), { ex: DIP, sets: [{ r: 11 }, { r: 9 }] }];
/** A finished workout "Push" of 31 December 2026 with 58 minutes and a note. */
function oldWorkout(db, exercises = pushDay) {
  dated(db, { id: 'w1', name: 'Push', date: NEW_YEARS_EVE, exercises });
  db.sql("UPDATE workouts SET notes = 'Felt strong' WHERE id = 'w1'");
}
/** A workout whose content does not matter. */
const short = (id, date, more = {}) => ({ id, name: `Day ${id}`, date, minutes: 20, exercises: [bench({ w: 60, r: 8 }, { w: 60, r: 7 })], ...more });

const WORKOUT = 'SELECT local_date, started_at, ended_at, deleted_at IS NOT NULL AS deleted FROM workouts WHERE id = ?';
/** Exercises of a workout in their order, with the number of sets, without deleted ones. */
const CONTENT = `SELECT we.exercise_id AS ex, (SELECT COUNT(*) FROM workout_sets s WHERE s.workout_exercise_id = we.id AND s.deleted_at IS NULL) AS sets
  FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE we.deleted_at IS NULL AND w.deleted_at IS NULL AND `;

async function openOld(id = 'w1') {
  await openHistory();
  await openCard(id);
}
const historyIds = () => inOrder((n) => n.id.startsWith('history-') && n.id);
const inWorkout = () => until('the open workout with the field "Workout name"', field('Workout name'));

// ---- Step 20 ----

check('20.1 an empty history says so', async () => {
  prepare((db) => db.workout(open())); // an open workout does not count
  await openHistory();
  await until('"No workouts yet"', label(/No workouts yet/));
  assert.equal(byId('history-open')(await view()), undefined, 'the open workout must not be in the list');
});

const big = [
  bench({ w: 40, r: 10, type: 'warmup' }, ...times(6, { w: 60, r: 8 }), { w: 100, r: 8, done: false }),
  { ex: ROW, sets: times(6, { w: 35, r: 8 }) }, { ex: FLY, sets: times(6, { w: 35, r: 8 }) },
  ...['ex-lateral-raise', 'ex-triceps-pushdown', 'ex-skull-crusher', 'ex-face-pull'].map((ex) => ({ ex, sets: [] })),
];
const bigSets = big.flatMap((e) => e.sets);

check('20.2 a card has name, date, totals and the exercises on one line', async () => {
  assert.equal(totals(bigSets), '18 sets · 6,240 kg', 'the prepared workout is that of the plan');
  prepare((db) => {
    dated(db, { id: 'a', name: 'Older', date: '2026-12-30', minutes: 41, exercises: [bench({ w: 50, r: 10 }, { w: 50, r: 9 })] });
    dated(db, { id: 'b', name: 'Push day', date: '2027-01-01', exercises: big });
    dated(db, short('gone', '2026-12-29'));
    db.sql("UPDATE workouts SET deleted_at = 1 WHERE id = 'gone'");
    db.workout(open());
  });
  await openHistory();
  await cardShows('b', 'Push day', 'Fri, 1 Jan 2027', `58 min · ${totals(bigSets)}`);
  await cardShows('a', 'Older', 'Wed, 30 Dec 2026', '41 min · 2 sets · 950 kg');
  const list = await view();
  const names = list.find((n) => /^Bench press\b.*Barbell row\b.*Cable fly\b/s.test(n.text));
  const line = list.find((n) => /^58 min/.test(n.text));
  assert.ok(names && line, 'the exercises and the totals must each be one text');
  assert.ok(names.height < line.height * 1.6, `the exercises take more than one line: ${names.height} px, the totals ${line.height} px`);
  assert.deepEqual(await historyIds(), ['history-b', 'history-a'], 'newest first, without the open and the deleted workout');
});

check('20.3 every month has its heading, also over a change of year', async () => {
  prepare((db) => [['d', '2026-11-30'], ['a', '2027-01-01'], ['e', '2025-12-31'], ['c', '2026-12-01'], ['b', '2026-12-31']]
    .forEach(([id, date]) => dated(db, short(id, date))));
  await openHistory();
  const order = await inOrder((n) => (n.id.startsWith('history-') ? n.id : [n.text, n.desc].find(isMonthText)));
  assert.deepEqual(order, [
    'January 2027', 'history-a', 'December 2026', 'history-b', 'history-c', 'November 2026', 'history-d', 'December 2025', 'history-e',
  ]);
});

check('20.4 the oldest of 70 workouts can be reached', async () => {
  prepare((db) => { for (let i = 1; i <= 70; i++) dated(db, short(`n${i}`, addDays(phoneToday(), -i))); });
  await openHistory();
  await until('the newest workout', byId('history-n1'));
  const { width, height } = screenSize();
  const flick = [width / 2, height * 0.8, width / 2, height * 0.25, 150].map((n) => String(Math.round(n)));
  for (let i = 0; i < 25 && !byId('history-n70')(await view()); i++) {
    for (let j = 0; j < 3; j++) adb('shell', 'input', 'swipe', ...flick);
  }
  await cardShows('n70', dayText(addDays(phoneToday(), -70)));
});

check('20.5 the volume is in pounds', async () => {
  prepare((db) => { db.setting('unit', 'lb'); dated(db, { id: 'b', name: 'Push day', date: '2027-01-01', exercises: big }); });
  await openHistory();
  await cardShows('b', `58 min · ${totals(bigSets, 'lb')}`);
});

check('20.6 a tap opens the workout', async () => {
  prepare((db) => { oldWorkout(db); dated(db, short('w2', '2026-12-30')); });
  await openOld();
  await reveal('the exercise "Dip" of this workout', label(nameIn('Dip')));
});

// ---- Step 21 ----

check('21.1 an old workout is only for reading', async () => {
  prepare((db) => {
    oldWorkout(db);
    db.workout(open());
    db.setting('rest', JSON.stringify({ endsAt: phoneNow() + 600_000, totalS: 600 })); // a rest of the open workout
  });
  await openOld();
  for (const [what, pattern] of [
    ['the name', /\bPush\b/], ['the date', /Thu, 31 Dec 2026/], ['the duration', /\b58 min\b|\b58:00\b/], ['the note', /Felt strong/],
    ['the exercise', nameIn('Bench press')], ['its first set', /\b60( kg)?\s*[x×]\s*8\b/], ['its second set', /\b62\.5( kg)?\s*[x×]\s*6\b/],
    ['the second exercise', nameIn('Dip')], ['its set', /\b11\b/],
  ]) await reveal(what, label(pattern));
  const clocks = (list) => list.flatMap((n) => `${n.text} ${n.desc}`.match(/\d+:\d\d(:\d\d)?/g) ?? []).join();
  const first = await view();
  assert.deepEqual(first.filter((n) => n.input).map((n) => n.id || n.desc), [], 'there must be no fields');
  for (const name of ['Finish', 'Add exercise', 'Discard workout']) assert.equal(button(name)(first), undefined, `there must be no "${name}"`);
  assert.equal(byId('rest-time')(first), undefined, 'there must be no rest bar');
  const start = phoneNow();
  await poll('two seconds pass', () => phoneNow() >= start + 2000);
  assert.equal(clocks(await view()), clocks(first), 'there must be no running time');
  // That the screen may turn off is checked in screen-on.release.mjs: a debug app of Expo keeps it on.
});

check('21.2 a corrected weight is saved and counts in the history', async () => {
  prepare((db) => oldWorkout(db));
  await openHistory();
  await cardShows('w1', '4 sets · 855 kg'); // 60 x 8 + 62.5 x 6, Dip without weight
  await openCard('w1');
  await startEditing();
  await typeInto('e1-s1-weight', '70');
  await stopEditing(); // the field was not left before
  await onDisk('the new weight', [{ weight_kg: 70, reps: 8 }], "SELECT weight_kg, reps FROM workout_sets WHERE id = 'w1-e1-s1'");
  await reveal('the new weight for reading', label(/\b70( kg)?\s*[x×]\s*8\b/));
  await toTabs();
  await cardShows('w1', '4 sets · 935 kg');
  await cardMatchesDisk('w1');
});

check('21.3 ticking a set of an old workout starts no rest and gets the time of the workout', async () => {
  prepare((db) => oldWorkout(db, [{ ex: BENCH, rest: 90, sets: [{ w: 60, r: 8 }, { w: 60, r: 8, done: false }] }]));
  const [was] = rowsOnDisk(WORKOUT, 'w1');
  await openOld();
  await startEditing();
  await tick('e1-s2');
  await onDisk('the tick at the end of the workout, not now', [{ completed_at: was.ended_at }], "SELECT completed_at FROM workout_sets WHERE id = 'w1-e1-s2'");
  assert.equal(byId('rest-time')(await view()), undefined, 'there must be no rest bar');
  await stopEditing();
  assert.deepEqual(rowsOnDisk("SELECT value FROM settings WHERE key = 'rest' AND value <> ''"), [], 'a rest was stored');
  assert.deepEqual(alarms(), [], 'there must be no alarm');
  assert.deepEqual(rowsOnDisk(WORKOUT, 'w1'), [was], 'start and end of the workout');
  await toTabs();
  await cardShows('w1', '2 sets · 960 kg');
});

check('21.4 sets and exercises can be added and deleted', async () => {
  prepare((db) => oldWorkout(db, [bench({ w: 60, r: 8 }, { w: 50, r: 10 })]));
  const content = (what, ...list) => onDisk(what, list, `${CONTENT} w.id = 'w1' ORDER BY we.position`);
  await openOld();
  await startEditing();
  await tapId('e1-add-set');
  await content('the added set', { ex: BENCH, sets: 3 });
  await tick('e1-s3'); // 50 x 10 again
  await setMenu('e1-s1', 'Delete set');
  await content('the deleted set', { ex: BENCH, sets: 2 });
  await press('Add exercise');
  await pickExercise('Dip');
  await content('the added exercise', { ex: BENCH, sets: 2 }, { ex: DIP, sets: 1 });
  await reveal('the card of the added exercise, still editing', byId('e2-s1-tick'));
  await stopEditing();
  await toTabs();
  await cardShows('w1', '2 sets · 1,000 kg');
  await cardMatchesDisk('w1');
});

check('21.5 the date can be corrected, and wrong dates are refused', async () => {
  prepare((db) => oldWorkout(db, [bench({ w: 60, r: 8 }, { w: 62.5, r: 6 }, { w: 65, r: 5, done: false })]));
  const rows = everything();
  const [was] = rows.workouts;
  await openOld();
  await workoutMenu('Change date');
  for (const [date, message] of [
    ['2026-02-30', /Enter a real date, like 2027-01-31/],
    [addDays(phoneToday(), 1), /The date can['’]t be in the future/],
    ['1-1-2026', /Enter a real date, like 2027-01-31/],
  ]) {
    await typeInto('workout-date', date);
    await press('Save date');
    await reveal(`the message for "${date}"`, label(message));
    assert.deepEqual(everything(), rows, `"${date}" must change nothing`);
  }
  await typeInto('workout-date', '2026-11-30');
  await press('Save date');
  const now = await fromDisk('the new date', "SELECT * FROM workouts WHERE id = 'w1' AND local_date = '2026-11-30'");
  const moved = now.started_at - was.started_at;
  assert.equal(now.started_at, new Date(2026, 10, 30, 18).getTime(), 'the start: the new day at the same clock time');
  assert.equal(now.ended_at - now.started_at, was.ended_at - was.started_at, 'the duration');
  // updated_at changes with the ticks, everything else about the sets must stay
  const sets = (list) => list.map(({ updated_at: _at, updated_by: _by, dirty: _dirty, ...s }) => s);
  assert.deepEqual(sets(everything().workout_sets), sets(rows.workout_sets).map((s) => ({ ...s, completed_at: s.completed_at === null ? null : s.completed_at + moved })),
    'the sets: only the times of their ticks move');
  await until('the new date on the screen', label(/Mon, 30 Nov 2026/));
  await toTabs();
  await until('the heading "November 2026"', label(/^November 2026$/));
  await cardShows('w1', 'Mon, 30 Nov 2026');
});

check('21.6 delete asks first and goes back to the history', async () => {
  prepare((db) => { oldWorkout(db); dated(db, short('w2', '2026-12-30')); });
  const state = (deleted) => onDisk('the workout, and nothing erased', [{ id: 'w1', deleted, sets: 4 }, { id: 'w2', deleted: 0, sets: 2 }],
    `SELECT w.id, w.deleted_at IS NOT NULL AS deleted, (SELECT COUNT(*) FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id WHERE we.workout_id = w.id) AS sets
     FROM workouts w ORDER BY w.id`);
  await openOld();
  await workoutMenu('Delete workout');
  await answer(/Delete workout\?/, 'Cancel');
  await until('still the workout', byId('workout-edit'));
  await state(0);
  await workoutMenu('Delete workout');
  await answer(/Delete workout\?/, 'Delete');
  await until('the history without the workout', (list) => tab('History')(list) && byId('history-w2')(list) && !byId('history-w1')(list));
  await state(1);
});

check('21.7 "Repeat" starts the same exercises', async () => {
  prepare((db) => oldWorkout(db));
  await openOld();
  await workoutMenu('Repeat');
  assert.equal((await inWorkout()).text, 'Push', 'name of the new workout');
  await onDisk('the new workout', [{ ex: BENCH, sets: 2 }, { ex: DIP, sets: 2 }], `${CONTENT} w.ended_at IS NULL ORDER BY we.position`);
  await onDisk('two workouts, one of today', [{ local_date: NEW_YEARS_EVE, open: 0 }, { local_date: phoneToday(), open: 1 }],
    'SELECT local_date, ended_at IS NULL AS open FROM workouts WHERE deleted_at IS NULL ORDER BY started_at');
});

check('21.7 "Repeat" keeps a workout that is open', async () => {
  prepare((db) => { oldWorkout(db); db.workout(open()); });
  const rows = everything();
  await openOld();
  await workoutMenu('Repeat');
  await until('the message', label(/Another workout is open\. Finish it first\./));
  assert.deepEqual(everything(), rows, 'nothing may change');
});

check('21.7 "Save as routine" makes the routine', async () => {
  prepare((db) => oldWorkout(db, [{ ex: BENCH, rest: 150, sets: [{ w: 40, r: 10, type: 'warmup' }, { w: 60, r: 8 }, { w: 60, r: 8 }] }, { ex: DIP, sets: [{ r: 9 }] }]));
  await openOld();
  await workoutMenu('Save as routine');
  await onDisk('the routine without the warm-up', [{ name: 'Push', ex: BENCH, sets: 2, rest: 150 }, { name: 'Push', ex: DIP, sets: 1, rest: null }],
    `SELECT r.name, re.exercise_id AS ex, re.target_sets AS sets, re.rest_seconds AS rest FROM routines r JOIN routine_exercises re ON re.routine_id = r.id
     WHERE r.deleted_at IS NULL AND re.deleted_at IS NULL ORDER BY re.position`);
});

// ---- Step 22 ----

const yearOf = (date) => Number(date.slice(0, 4));
const monthOf = (date) => Number(date.slice(5, 7));
const dayId = (date) => byId(`day-${date}`);
/** The spoken text of a day begins with its date and ends with its workouts, if it has any. */
function checkDay(node, date, count) {
  const text = node.desc || node.text;
  assert.ok(text.startsWith(dayText(date)), `the day ${date} is spoken as "${text}"`);
  assert.equal(Number(text.match(/, (\d+) workouts?$/)?.[1] ?? 0), count, `workouts on ${date}, spoken as "${text}"`);
}
const dayHas = async (date, count) => checkDay(await reveal(`the day ${date}`, dayId(date)), date, count);

check('22.1 the calendar shows this month, from Monday on, with its workouts', async () => {
  const today = phoneToday(), year = yearOf(today), month = monthOf(today);
  const dates = [today, today, addDays(today, -1), addDays(today, -35)];
  prepare((db) => {
    dates.forEach((date, i) => dated(db, short(`w${i}`, date, { time: `${10 + i}:00` })));
    dated(db, short('gone', today));
    db.sql("UPDATE workouts SET deleted_at = 1 WHERE id = 'gone'");
    db.workout(open());
  });
  await openCalendar();
  await shows('month-title', monthText(year, month));
  await shows('month-count', `${dates.filter((d) => d.startsWith(today.slice(0, 7))).length} workouts`);
  const days = (await view()).filter((n) => /^day-\d{4}-\d\d-\d\d$/.test(n.id));
  assert.equal(days.length, daysIn(year, month), 'days of the month');
  const column = (n) => Math.round(n.x / 10);
  const columns = [...new Set(days.map(column))].sort((a, b) => a - b);
  assert.equal(columns.length, 7, 'columns');
  for (const n of days) {
    const date = n.id.slice(4);
    assert.equal(columns.indexOf(column(n)), weekdayOf(date), `${n.id} is in the wrong column, Monday is the first`);
    checkDay(n, date, dates.filter((d) => d === date).length);
  }
});

check('22.2 back over the change of year, and forward again', async () => {
  const year = yearOf(phoneToday());
  prepare((db) => {
    dated(db, short('a', `${year - 1}-12-31`));
    dated(db, short('b', `${year - 1}-12-01`));
    dated(db, short('c', `${year}-01-01`, { time: '08:00' }));
    dated(db, short('d', `${year}-01-01`, { time: '12:00' }));
  });
  await openCalendar();
  for (let month = monthOf(phoneToday()) - 1; month >= 1; month--) await turnTo('month-prev', year, month);
  for (let round = 0; round < 2; round++) {
    await shows('month-count', '2 workouts');
    await dayHas(`${year}-01-01`, 2);
    await turnTo('month-prev', year - 1, 12);
    await shows('month-count', '2 workouts');
    await dayHas(`${year - 1}-12-31`, 1);
    await dayHas(`${year - 1}-12-30`, 0);
    assert.equal(dayId(`${year}-01-01`)(await view()), undefined, 'December must not show a day of January');
    await turnTo('month-next', year, 1);
  }
});

/** A day of the month before this one: it is never in the future. */
const lastMonth = (day) => `${addDays(`${phoneToday().slice(0, 7)}-01`, -1).slice(0, 7)}-${day}`;

check('22.3 a tapped day shows its workouts', async () => {
  const both = lastMonth(10), other = lastMonth(12), empty = lastMonth(13);
  prepare((db) => {
    dated(db, short('am', both, { time: '01:00' })); // in UTC one of them may be another day
    dated(db, short('pm', both, { time: '23:00' }));
    dated(db, short('other', other));
  });
  await openCalendar();
  await turnTo('month-prev', yearOf(both), monthOf(both));
  await tapId(`day-${both}`);
  await cardShows('am', 'Day am');
  await cardShows('pm', 'Day pm');
  assert.equal(byId('history-other')(await view()), undefined, 'the workout of another day');
  await tapId(`day-${empty}`);
  await reveal('"No workouts on this day"', label(/No workouts on this day/));
  assert.deepEqual(await idsWith('history-'), [], 'workouts on an empty day');
  await tapId(`day-${other}`);
  await cardShows('other', 'Day other');
});

check('22.4 a deleted workout goes from the calendar', async () => {
  const today = phoneToday();
  prepare((db) => ['08:00', '12:00', '16:00'].forEach((time, i) => dated(db, short(`w${i}`, today, { time }))));
  await openCalendar();
  await shows('month-count', '3 workouts');
  await tapId(`day-${today}`);
  await openCard('w1');
  await workoutMenu('Delete workout');
  await answer(/Delete workout\?/, 'Delete');
  await until('the calendar again', (list) => tab('History')(list) && byId('chip-calendar')(list));
  await tapId('chip-calendar');
  await shows('month-count', '2 workouts');
  await dayHas(today, 2);
  await tapId(`day-${today}`);
  await cardShows('w0', 'Day w0');
  assert.deepEqual(await idsWith('history-'), ['history-w0', 'history-w2'], 'the workouts of today');
});

// ---- Step 23 ----

/** This chip of the group is selected, and no other one. */
async function selected(prefix, name) {
  const chip = await reveal(`the chip ${prefix}${name}`, byId(`${prefix}${name}`), (list) => list.find((n) => n.id.startsWith(prefix)));
  assert.ok(chip.selected, `${prefix}${name} is not selected`);
  const all = (await view()).filter((n) => n.id.startsWith(prefix) && n.selected).map((n) => n.id);
  assert.deepEqual(all, [`${prefix}${name}`], 'selected chips of the group');
}
/** A setting on disk. Numbers are compared as numbers. */
async function stored(key, value) {
  let now;
  try {
    await poll('', () => {
      now = rowsOnDisk('SELECT value FROM settings WHERE key = ?', key)[0]?.value;
      return now === value || (typeof value === 'number' && now && Math.abs(Number(now) - value) < 1e-6);
    }, 8000);
  } catch { assert.fail(`the setting ${key} on disk is ${now}, expected ${value}`); }
}
const fieldShows = async (id, text) => assert.equal((await reveal(`the field ${id}`, byId(id))).text, text, id);

check('23.1 the defaults', async () => {
  prepare();
  await openSettings();
  await selected('unit-', 'kg');
  await selected('rest-', '120');
  await selected('goal-', '3');
  await selected('step-', '1');
  await fieldShows('sets-min', '10');
  await fieldShows('sets-max', '20');
});

check('23.2 every choice is saved at once and kept', async () => {
  prepare();
  await openSettings();
  await choose('step-', '0');
  await stored('step_kg', 1.25);
  await choose('unit-', 'lb');
  await stored('unit', 'lb');
  await choose('step-', '2');
  await stored('step_kg', 10 * 0.45359237);
  await choose('rest-', '90');
  await stored('rest_default', 90);
  await choose('goal-', '5');
  await stored('weekly_goal', 5);
  await typeInto('sets-min', '8');
  await typeInto('sets-max', '16');
  await tapId('sets-min'); // leaves the other field
  await stored('sets_min', 8);
  await stored('sets_max', 16);
  await openSettings(); // closes the app completely
  await selected('unit-', 'lb');
  await selected('rest-', '90');
  await selected('goal-', '5');
  await selected('step-', '2');
  await fieldShows('sets-min', '8');
  await fieldShows('sets-max', '16');
});

check('23.3 pounds everywhere, and back to kg the old numbers', async () => {
  const sets = [{ w: 62.5, r: 8 }, { w: 61.25, r: 7 }];
  prepare((db) => { oldWorkout(db, [bench(...sets)]); db.workout(open(bench({ w: 60, r: 8, done: true }))); });
  const rows = everything();
  const volume = (unit) => totals(sets, unit).match(/· ([\d,]+) /)[1].replace(',', ',?');
  const numbers = async (unit, weight, openWeight) => {
    await openHistory();
    const card = await cardShows('w1', totals(sets, unit));
    await openCard('w1');
    const set = await reveal(`the set in ${unit}`, label(new RegExp(`\\b${weight.replace('.', '\\.')}( ${unit})?\\s*[x×]\\s*8\\b`)));
    openLink('workout/summary?id=w1');
    await until('the summary', byId('summary-volume'));
    await shows('summary-volume', new RegExp(`\\b${volume(unit)}\\b`));
    const summary = textOf('summary-volume')(await view());
    openLink('workout/open');
    await inWorkout();
    await shows('e1-s1-weight', openWeight);
    return [card, set.text || set.desc, summary];
  };
  const change = async (unit) => { await openSettings(); await choose('unit-', unit); await stored('unit', unit); };
  const kg = await numbers('kg', '62.5', '60');
  await change('lb');
  await numbers('lb', '137.79', '132.28');
  await change('kg');
  assert.deepEqual(await numbers('kg', '62.5', '60'), kg, 'the numbers in kg after the change');
  assert.deepEqual(everything(), rows, 'the stored weights must not change');
});

check('23.4 a new default rest counts from the next tick', async () => {
  prepare((db) => db.workout(open()));
  await openSettings();
  await choose('rest-', '180');
  await openTab('Workout');
  await press('Continue');
  await inWorkout();
  await tick('e1-s1');
  assert.equal((await storedRest()).totalS, 180, 'seconds of the rest');
});

check('23.5 wrong numbers of sets are refused', async () => {
  prepare((db) => { db.setting('sets_min', '10'); db.setting('sets_max', '20'); });
  const number = /Enter a whole number from 1/, order = /The first number can['’]t be larger than the second/;
  for (const [text, message] of [['abc', number], ['0', number], ['25', order]]) {
    await openSettings(); // so that no message of the last round is left
    await typeInto('sets-min', text);
    await tapId('sets-max'); // leaves the field
    await reveal(`the message for "${text}"`, label(message));
    assert.deepEqual(rowsOnDisk("SELECT key, value FROM settings WHERE key LIKE 'sets_m%' ORDER BY key"),
      [{ key: 'sets_max', value: '20' }, { key: 'sets_min', value: '10' }], `the stored numbers after "${text}"`);
  }
});

// ---- Step 24 ----

const threeDays = (db) => ['2026-12-28', '2026-12-30', '2027-01-01'].forEach((date, i) => dated(db, short(`d${i + 1}`, date)));
const EVERYTHING_THERE = /Everything was already there/;
const entries = (n) => new RegExp(`(^|\\s)${n} entries were restored`);

check('24.1 the backup file has all rows', async () => {
  prepare((db) => {
    threeDays(db);
    db.routine({ id: 'r', exercises: [{ ex: BENCH, rest: 90 }, { ex: DIP }] });
    db.sql("UPDATE workouts SET deleted_at = started_at, notes = 'Ä \"quoted\" 💪' WHERE id = 'd1'"); // deleted rows belong to it
    db.sql("INSERT INTO exercises (id, name, primary_muscle, equipment, tracking, created_at, updated_at, updated_by) VALUES ('own', 'Landmine press', 'chest', 'barbell', 'weight_reps', 5, 5, 'x')");
    db.sql("INSERT INTO body_weights (id, local_date, weight_kg, created_at, updated_at, updated_by) VALUES ('bw', '2026-12-31', 81.4, 5, 5, 'x')");
  });
  await openSettings();
  const { text } = await saveBackup();
  const onPhone = savable(everything());
  for (const [table, list] of Object.entries(onPhone)) assert.ok(list.length > 0, `the check has no rows in ${table}`);
  const other = await nodePhone('check');
  assert.equal(other.importBackup(other.env, text), Object.values(onPhone).flat().length, 'number of entries');
  assert.deepEqual(savable(everythingIn(other.env)), onPhone);
});

check('24.2 the status counts the workouts since the last backup', async () => {
  prepare((db) => { dated(db, short('w1', '2026-12-28')); dated(db, short('w2', '2026-12-30')); });
  await openSettings();
  await shows('backup-status', /No backup yet/);
  await saveBackup();
  await shows('backup-status', /Last backup today, 0 workouts since/);
  const { value } = await fromDisk('the time of the backup', "SELECT value FROM settings WHERE key = 'last_backup_at'");
  assert.ok(Math.abs(Number(value) - phoneNow()) < 60_000, `last_backup_at is ${value}, not now`);
  prepare((db) => {
    db.setting('last_backup_at', String(phoneNow() - 3 * DAY - 60_000));
    for (const [id, days] of [['w1', 9], ['w2', 2], ['w3', 1]]) dated(db, short(id, addDays(phoneToday(), -days)));
    db.workout(open());
  });
  await openSettings();
  await shows('backup-status', /Last backup 3 days ago, 2 workouts since/);
});

check('24.3 after a new installation everything can be restored', async () => {
  const apk = join(APP, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  assert.ok(existsSync(apk), `no debug app to install again: ${apk}`);
  prepare((db) => { threeDays(db); db.routine({ id: 'r', exercises: [{ ex: BENCH }] }); });
  await openSettings();
  const { text } = await saveBackup();
  const rows = savable(everything());
  const file = pushDownload('sd-check-reinstall.json', text);
  assertEmulator(); // again, directly before the app and its data go
  adb('uninstall', PKG);
  try {
    assert.equal(adb('shell', 'pm', 'list', 'packages', PKG).trim(), '', 'the app is still installed');
  } finally {
    adb('install', '-r', apk);
    adb('shell', 'pm', 'grant', PKG, PERMISSION);
  }
  await openHistory();
  await until('an empty history after the installation', label(/No workouts yet/));
  await openTab('Settings');
  await restore(file, entries(Object.values(rows).flat().length));
  assert.deepEqual(savable(everything()), rows, 'the restored rows');
  await restore(file, EVERYTHING_THERE);
  await openTab('History');
  assert.deepEqual(await historyIds(), ['history-d3', 'history-d2', 'history-d1']);
  await cardMatchesDisk('d1');
});

check('24.4 a photo and a file of a newer version are refused', async () => {
  prepare(threeDays);
  const rows = everything();
  const photo = pushDownload('sd-check-photo.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const row = { id: 'newer', name: 'From the future', local_date: '2026-12-31', started_at: 1, ended_at: 2, created_at: 1, updated_at: 2, updated_by: 'z', deleted_at: null };
  const newer = pushDownload('sd-check-newer.json', JSON.stringify({
    app: 'ironbook', schemaVersion: 99, exportedAt: 1, records: [{ table_name: 'workouts', id: 'newer', updated_at: 2, updated_by: 'z', schema_version: 99, data: row }],
  }));
  await openSettings();
  await restore(photo, /This is not a backup of this app/);
  assert.deepEqual(everything(), rows, 'the photo must change nothing');
  await restore(newer, /This backup is from a newer version\. Update the app first/);
  assert.deepEqual(everything(), rows, 'the newer file must change nothing');
});

/** The backup of a second phone, made with the app's own code. Times are around 20 December 2026. */
async function secondPhone(start) {
  const b = await nodePhone('phone-b', start + DAY);
  const workout = (id, name, at) => b.saveRow(b.env, 'workouts', { id, name, local_date: '2026-12-20', started_at: at, ended_at: at + 3_600_000 });
  workout('theirs', 'Newer there', start);
  workout('mine', 'Older there', start + 1000);
  workout('added', 'Only there', start + 2000);
  b.saveRow(b.env, 'workout_exercises', { id: 'added-e1', workout_id: 'added', exercise_id: SQUAT, position: 0 });
  for (const position of [0, 1]) {
    b.saveRow(b.env, 'workout_sets', { id: `added-e1-s${position + 1}`, workout_exercise_id: 'added-e1', position, weight_kg: 100, reps: 5, completed_at: start + 3000 });
  }
  return b.exportBackup(b.env);
}

check('24.5 the file of a second phone adds its workouts once, and the newer change wins', async () => {
  const start = new Date(2026, 11, 20, 18).getTime();
  const file = pushDownload('sd-check-second-phone.json', await secondPhone(start));
  prepare((db) => {
    for (const id of ['theirs', 'mine', 'only']) dated(db, short(id, '2026-12-20', { name: id === 'only' ? 'Only here' : 'Name here' }));
    db.sql('UPDATE workouts SET updated_at = ? WHERE id = ?', start + 2 * DAY, 'mine'); // changed here after the other phone
  });
  await openSettings();
  await restore(file, entries(5)); // theirs, added, its exercise and two sets
  assert.deepEqual(rowsOnDisk('SELECT id, name FROM workouts WHERE deleted_at IS NULL ORDER BY id'), [
    { id: 'added', name: 'Only there' }, { id: 'mine', name: 'Name here' }, { id: 'only', name: 'Only here' }, { id: 'theirs', name: 'Newer there' },
  ]);
  const rows = everything();
  await restore(file, EVERYTHING_THERE);
  assert.deepEqual(everything(), rows, 'the second time nothing may change');
  await openTab('History');
  await cardShows('added', 'Only there', '2 sets · 1,000 kg');
  await cardShows('theirs', 'Newer there');
  assert.equal((await historyIds()).length, 4, 'workouts in the history');
});

check('24.6 the first tab reminds from 3 workouts on', async () => {
  const firstTab = async (name) => {
    await startApp();
    await until(`the first tab with "${name}"`, (list) => tab('Workout')(list) && button(name)(list));
  };
  prepare((db) => { dated(db, short('w1', '2026-12-28')); dated(db, short('w2', '2026-12-30')); });
  await firstTab('Start empty workout');
  assert.deepEqual(await idsWith('backup-reminder'), [], 'no reminder with 2 workouts');
  prepare((db) => { threeDays(db); db.workout(open()); });
  await firstTab('Continue');
  assert.deepEqual(await idsWith('backup-reminder'), [], 'no reminder during a workout');
  prepare(threeDays);
  await firstTab('Start empty workout');
  await shows('backup-reminder', /3 workouts are not in a backup yet/);
  await tapId('backup-reminder');
  await reveal('the settings with "Save backup file"', button('Save backup file'));
});

// ---- Together and looked at ----

check('R.1 do a workout, find it, correct it, back it up', async () => {
  prepare();
  await startApp();
  await press('Start empty workout');
  await inWorkout();
  await press('Add exercise');
  await pickExercise('Bench press');
  await typeInto('e1-s1-weight', '80');
  await typeInto('e1-s1-reps', '5');
  await tick('e1-s1');
  await hideKeyboard();
  await tapId('e1-add-set');
  await tick('e1-s2');
  await press('Finish');
  await until('the summary', byId('summary-sets'));
  await press('Done');
  const { id } = await fromDisk('the finished workout', 'SELECT id FROM workouts WHERE ended_at IS NOT NULL');
  await openTab('History');
  await cardShows(id, dayText(phoneToday()), '2 sets · 800 kg');
  await tapId('chip-calendar');
  await dayHas(phoneToday(), 1);
  await tapId(`day-${phoneToday()}`);
  await cardShows(id, '2 sets · 800 kg');
  await openCard(id);
  await startEditing();
  await typeInto('e1-s1-weight', '90');
  await stopEditing();
  await toTabs();
  await cardShows(id, '2 sets · 850 kg');
  await cardMatchesDisk(id);
  await openTab('Settings');
  const { text } = await saveBackup();
  await shows('backup-status', /Last backup today, 0 workouts since/);
  const other = await nodePhone('check');
  other.importBackup(other.env, text);
  assert.deepEqual(other.env.db.all('SELECT weight_kg, reps FROM workout_sets WHERE deleted_at IS NULL ORDER BY position'),
    [{ weight_kg: 90, reps: 5 }, { weight_kg: 80, reps: 5 }], 'the sets in the backup');
});

check('B.1 buttons are at least 48 dp high', async () => {
  const low = [];
  const scale = density() / 160;
  /** A view at the edge is cut off, so it is measured at other places too if it seems too low. */
  const measure = async (name, find, least = 48) => {
    let height = (await reveal(name, find)).height / scale;
    for (const d of [0.15, -0.3]) {
      if (height >= least - 0.5) return; // half a dp for rounding to pixels
      scroll(d);
      height = Math.max(height, (find(await view())?.height ?? 0) / scale);
    }
    if (height < least - 0.5) low.push(`${name}: ${height.toFixed(1)} dp, needed ${least}`);
  };
  const ids = async (least, ...names) => { for (const n of names) await measure(n, byId(n), least); };
  const CHIP = 36; // Chip of step 06: 36 high, and its hitSlop of 6 makes it 48 for the finger
  prepare((db) => { threeDays(db); oldWorkout(db); });
  await startApp();
  await ids(48, 'backup-reminder');
  await openTab('History');
  await ids(CHIP, 'chip-list', 'chip-calendar');
  await ids(48, 'history-d3');
  await tapId('chip-calendar');
  await ids(48, 'month-prev', 'month-next', `day-${phoneToday()}`);
  await openTab('Settings');
  await ids(CHIP, 'unit-kg', 'unit-lb', 'rest-60', 'goal-1', 'step-0');
  for (const name of ['Save backup file', 'Restore from file']) await measure(name, button(name));
  await openOld();
  await ids(48, 'workout-edit', 'workout-menu');
  await tapId('workout-menu');
  await until('the menu', button('Repeat'));
  for (const name of ['Repeat', 'Save as routine', 'Change date', 'Delete workout']) await measure(name, button(name));
  tap(await until('"Change date"', button('Change date')));
  await until('the field for the date', field('workout-date'));
  await hideKeyboard();
  await measure('Save date', button('Save date'));
  assert.deepEqual(low, [], 'buttons that are too low');
});

for (const [mode, value] of [['light', 'no'], ['dark', 'yes']]) {
  check(`L.1 screenshots, ${mode}`, async () => {
    try {
      adb('shell', 'cmd', 'uimode', 'night', value);
      prepare();
      await openHistory();
      await until('the empty history', label(/No workouts yet/));
      shot(`${mode}-history-empty`);
      prepare((db) => {
        threeDays(db);
        dated(db, { id: 'big', name: 'Push day', date: '2026-12-29', exercises: big });
        oldWorkout(db);
        dated(db, short('today', phoneToday(), { time: '09:00' }));
      });
      await startApp();
      await reveal('the reminder', byId('backup-reminder'));
      shot(`${mode}-first-tab-reminder`);
      await openTab('History');
      await until('the list', (list) => list.some((n) => n.id.startsWith('history-')));
      shot(`${mode}-history-list`);
      await tapId('chip-calendar');
      await tapId(`day-${phoneToday()}`);
      await until('the workout of today', (list) => byId('month-title')(list) && byId('history-today')(list));
      shot(`${mode}-calendar-today`);
      await tapId('chip-list');
      await openCard('w1');
      shot(`${mode}-workout-reading`);
      await startEditing();
      shot(`${mode}-workout-editing`);
      await stopEditing();
      await tapId('workout-menu');
      await until('the menu', button('Save as routine'));
      shot(`${mode}-workout-menu`);
      tap(await until('"Change date"', button('Change date')));
      await typeInto('workout-date', '2026-02-30');
      await press('Save date');
      await until('the message', label(/Enter a real date/));
      shot(`${mode}-change-date-error`);
      await openSettings();
      shot(`${mode}-settings-top`);
      await reveal('the backup section', button('Restore from file'));
      scroll(0.6);
      shot(`${mode}-settings-backup`);
    } finally { adb('shell', 'cmd', 'uimode', 'night', 'no'); }
  });
}

test('E.1 no fatal error and no red screen during all of this', async () => {
  onlyOnEmulator();
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  const red = (await view()).find((n) => /Render Error|Uncaught Error|Console Error|Unable to load script/.test(n.text));
  assert.equal(red?.text, undefined, 'a red screen shows');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
