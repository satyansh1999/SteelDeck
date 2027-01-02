// Device checks for the fresh look on the debug app (Metro running). See docs/test-plans/fresh-look.md.
// Only for the emulator: the data of the app is deleted.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot } from './device.mjs';
import { addDays, assertEmulator, cardShows, dated, openCalendar, openHistory, openSettings, phoneToday, removeCachedBackups, removeDownloads, usePhoneTime, weekdayOf, workoutMenu } from './history.mjs';
import { adb } from './lib.mjs';
import { button, byId, density, field, forgetScreenSize, goBack, label, openTab, press, reveal, scroll, startApp, tab, typeInto, until, view } from './ui.mjs';
import { answer, installFastDump, keepFreshDb, onDisk, prepare, removeFastDump, tapId, tick } from './workout.mjs';

const BENCH = 'ex-bench-press', DIP = 'ex-dip', SQUAT = 'ex-squat';
const shot = (name) => screenshot('fresh-look', name);
const errors = [];
let nightBefore, emulator = false;

function check(name, run) {
  test(name, async (t) => {
    assert.ok(emulator, 'not run: no single emulator is connected, see the first error');
    try { await run(t); } catch (e) {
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
  nightBefore = adb('shell', 'cmd', 'uimode', 'night').match(/:\s*(yes|no|auto)/)?.[1] ?? 'no';
  adb('shell', 'cmd', 'uimode', 'night', 'no');
  assert.match(adb('shell', 'pm', 'clear', PKG), /Success/, `${PKG} is not installed`);
  installFastDump();
  await keepFreshDb();
  clearLog();
});
after(() => {
  if (!emulator) return;
  if (nightBefore) adb('shell', 'cmd', 'uimode', 'night', nightBefore);
  for (const [name, value] of Object.entries(old)) {
    if (value === 'null') adb('shell', 'settings', 'delete', 'secure', name);
    else adb('shell', 'settings', 'put', 'secure', name, value);
  }
  removeDownloads();
  try { removeCachedBackups(); } catch { /* the app is not installed */ }
  removeFastDump();
});

const bench = (...sets) => ({ ex: BENCH, sets });
const push = { id: 'push', name: 'Push', position: 0, exercises: [{ ex: BENCH, sets: 1 }, { ex: DIP, sets: 1 }] };
const legs = { id: 'legs', name: 'Legs', position: 1, exercises: [{ ex: SQUAT, sets: 1 }] };
const monday = () => addDays(phoneToday(), -weekdayOf(phoneToday()));
const inWorkout = () => until('the workout', field('Workout name'));
const SETS = `SELECT w.id, w.deleted_at IS NOT NULL AS deleted, (SELECT COUNT(*) FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
  WHERE we.workout_id = w.id AND we.deleted_at IS NULL AND s.deleted_at IS NULL) AS sets FROM workouts w ORDER BY w.id`;
const gone = (id) => until(`"${id}" is gone`, (list) => tab('History')(list) && !byId(`history-${id}`)(list));

/** Two routines, both done, and a usual week of 1,200 kg. */
function home(db) {
  db.routine(push);
  db.routine(legs);
  dated(db, { id: 'old', name: 'Legs', routine: 'legs', date: addDays(monday(), -28), exercises: [{ ex: SQUAT, sets: [{ w: 100, r: 48 }] }] });
  dated(db, { id: 'new', name: 'Push', routine: 'push', date: phoneToday(), time: '08:00', minutes: 1, exercises: [bench({ w: 50, r: 10 }, { w: 50, r: 10 })] });
}
/** Three months for the search, newest first: m1 (bench, a note), m2 (squat), m3 (bench). */
function months(db) {
  const day = (n) => addDays(`${phoneToday().slice(0, 7)}-01`, n);
  dated(db, { id: 'm1', name: 'Upper body', date: day(-3), exercises: [{ ...bench({ w: 60, r: 8 }, { w: 60, r: 8 }), note: 'Elbows in' }] });
  dated(db, { id: 'm2', name: 'Leg day', date: day(-5), exercises: [{ ex: SQUAT, sets: [{ w: 100, r: 5 }] }] });
  dated(db, { id: 'm3', name: 'Upper body', date: day(-45), exercises: [bench({ w: 55, r: 8 })] });
}
/** A swipe to the left over this part of the width of a card, slow enough not to count as a flick. */
async function swipe(id, part) {
  const card = await reveal(`the card of "${id}"`, byId(`history-${id}`));
  const from = card.x2 - card.width * 0.08;
  adb('shell', 'input', 'swipe', ...[from, card.y, from - card.width * part, card.y, 900].map((n) => String(Math.round(n))));
}
async function low(...finders) {
  const found = [];
  for (const [name, find] of finders) {
    await reveal(name, find);
    // The tab bar can hide a part of it: the largest of three positions counts.
    const seen = [find(await view())];
    for (const d of [0.15, -0.3]) { scroll(d); seen.push(find(await view())); }
    const node = { width: Math.max(...seen.map((n) => n?.width ?? 0)), height: Math.max(...seen.map((n) => n?.height ?? 0)) };
    const dp = (n) => n / (density() / 160);
    if (dp(node.height) < 47.5 || dp(node.width) < 47.5) found.push(`${name}: ${dp(node.width).toFixed(1)} x ${dp(node.height).toFixed(1)}`);
  }
  return found;
}

check('K.10 the first tab: this week, next up and the rows', async () => {
  prepare(home);
  await startApp();
  const list = await until('the week', (l) => byId('week-number')(l) && l);
  assert.equal(byId('week-number')(list).desc, '1,000 kilograms lifted');
  assert.match(byId('week-ring')(list).desc, /^1 of 3 workouts/);
  await until('the usual week', label(/^Usual week 1,200 kg$/));
  assert.match(byId('routine-legs')(list).desc, /^Next up: Legs, Last done \d+ days ago, Squat/);
  assert.match((await reveal('the other routine', byId('routine-push'))).desc, /^Push, Last done today · Bench press, Dip/);
  await tapId('routine-legs');
  await until('the form of the routine', (l) => field('Name')(l)?.text === 'Legs');
  await goBack();
  await tapId('workout-old');
  await until('the old workout', byId('workout-edit'));
  await goBack();
  await press('Start Legs');
  assert.equal((await inWorkout()).text, 'Legs');
});

check('K.11 the first tab without data', async () => {
  prepare();
  await startApp();
  const list = await until('the button', (l) => button('Start empty workout')(l) && l);
  assert.equal(byId('week-number')(list), undefined);
  assert.equal(byId('next-up')(list), undefined);
});

check('K.12 after a workout the week has grown and the next routine is up', async () => {
  prepare(home);
  await startApp();
  await press('Start Legs');
  await inWorkout();
  await tick('e1-s1');
  await press('Finish');
  await until('the summary', button('Done'));
  await press('Done');
  await until('the new volume', (l) => byId('week-number')(l)?.desc === '5,800 kilograms lifted');
  await until('the next routine', (l) => /^Next up: Push/.test(byId('routine-push')(l)?.desc ?? ''));
  await until('the ring', (l) => /^2 of 3/.test(byId('week-ring')(l)?.desc ?? ''));
  await sleep(1200);
  shot('after-rolling');
});

check('K.13 the search and the totals of the months', async () => {
  prepare(months);
  await openHistory();
  await until('the totals', label(/^2 workouts · 3 sets$/));
  await typeInto('Search', 'bench');
  await until('only bench', (l) => byId('history-m1')(l) && !byId('history-m2')(l));
  await until('the totals of what was found', label(/^1 workout · 2 sets$/));
  await typeInto('Search', 'upper elbows');
  await until('the note', (l) => byId('history-m1')(l) && !byId('history-m3')(l));
  await typeInto('Search', 'zzz');
  await until('nothing', label(/^No workout found$/));
  await press('Clear search');
  await until('all', (l) => byId('history-m1')(l) && byId('history-m2')(l));
  await typeInto('Search', 'leg');
  await until('only legs', (l) => byId('history-m2')(l) && !byId('history-m1')(l));
  await press('Clear');
  await until('all again', byId('history-m1'));
});

check('K.14 a swipe deletes and Undo brings it back', async () => {
  prepare(months);
  await openHistory();
  await swipe('m1', 0.25);
  await sleep(1000);
  assert.equal(byId('undo-bar')(await view()), undefined, 'a short swipe must not delete');
  await cardShows('m1', 'Upper body');
  await swipe('m1', 0.7);
  await until('the bar', byId('undo'));
  await gone('m1');
  await onDisk('deleted', [{ id: 'm1', deleted: 1, sets: 0 }, { id: 'm2', deleted: 0, sets: 1 }, { id: 'm3', deleted: 0, sets: 1 }], SETS);
  await tapId('undo');
  await cardShows('m1', 'Upper body', '2 sets · 960 kg');
  await onDisk('back with its sets', [{ id: 'm1', deleted: 0, sets: 2 }, { id: 'm2', deleted: 0, sets: 1 }, { id: 'm3', deleted: 0, sets: 1 }], SETS);
  await until('the bar is gone', (l) => tab('History')(l) && !byId('undo-bar')(l));
  // It can be swiped again, and the bar goes by itself.
  await swipe('m1', 0.7);
  await until('the bar', byId('undo'));
  await until('the bar goes by itself', (l) => tab('History')(l) && !byId('undo-bar')(l), 15_000);
  await gone('m1');
});

check('K.15 two deletions are undone together', async () => {
  prepare(months);
  await openHistory();
  await swipe('m1', 0.7);
  await gone('m1');
  await swipe('m2', 0.7);
  await until('both', label(/^2 workouts deleted$/));
  await tapId('undo');
  await until('both are back', (l) => byId('history-m1')(l) && byId('history-m2')(l));
});

check('K.16 a deleted workout is restored from the settings', async () => {
  prepare(months);
  await openHistory();
  await tapId('history-m2');
  await workoutMenu('Delete workout');
  await answer(/Delete workout\?/, 'Delete');
  await until('the bar after the page of the workout', byId('undo'));
  await gone('m2');
  await tapId('undo-close');
  await openTab('Settings');
  await tapId('trash-row');
  await until('the workout', label(/^Deleted today$/));
  shot('recently-deleted');
  await tapId('restore-m2');
  await until('nothing left', label(/^Nothing here$/));
  await goBack();
  await openTab('History');
  await cardShows('m2', 'Leg day', '1 set · 500 kg');
});

check('K.17 sizes', async () => {
  prepare(home);
  await startApp();
  const small = await low(['Start Legs', button('Start Legs')], ['routine-push', byId('routine-push')], ['Start Push', button('Start Push')],
    ['workout-old', byId('workout-old')], ['Repeat Push', button('Repeat Push')]);
  await openTab('History');
  small.push(...await low(['history-new', byId('history-new')]));
  await swipe('new', 0.7);
  const bar = await until('the bar', (l) => byId('undo')(l) && byId('undo-close')(l) && l);
  for (const id of ['undo', 'undo-close']) {
    const { width, height } = byId(id)(bar);
    if (Math.min(width, height) / (density() / 160) < 47.5) small.push(`${id}: ${width} x ${height} px`);
  }
  await openTab('Settings');
  small.push(...await low(['trash-row', byId('trash-row')]));
  await tapId('trash-row');
  small.push(...await low(['restore-new', byId('restore-new')]));
  assert.deepEqual(small, []);
});

/** A month with days of few and of many sets. */
function full(db) {
  home(db);
  [1, 4, 6, 9, 11, 15, 18, 22, 25].forEach((n, i) => dated(db, {
    id: `f${n}`, name: i % 2 ? 'Legs' : 'Push', date: addDays(phoneToday(), -n),
    exercises: [bench(...Array.from({ length: 3 + (n * 7) % 12 }, () => ({ w: 60, r: 8 }))), { ex: DIP, sets: [{ r: 8 }] }],
  }));
}
for (const [mode, night] of [['light', 'no'], ['dark', 'yes'], ['small', 'no']]) {
  check(`K.18 ${mode} screenshots`, async () => {
    try {
      adb('shell', 'cmd', 'uimode', 'night', night);
      if (mode === 'small') { // 360 x 640 with large text
        const wide = Number(adb('shell', 'wm', 'size').match(/(\d+)x(\d+)\s*$/)[1]);
        adb('shell', 'wm', 'size', `${wide}x${Math.round((wide * 640) / 360)}`);
        adb('shell', 'wm', 'density', String(Math.round((wide * 160) / 360)));
        adb('shell', 'settings', 'put', 'system', 'font_scale', '1.3');
        forgetScreenSize();
      }
      prepare(full);
      await startApp();
      await until('the week', byId('week-number'));
      await sleep(800);
      shot(`${mode}-first-tab`);
      await openTab('History');
      await until('the list', byId('history-new'));
      shot(`${mode}-history`);
      await swipe('new', 0.7);
      await until('the bar', byId('undo'));
      await sleep(500);
      shot(`${mode}-undo`);
      await tapId('undo');
      await tapId('chip-calendar');
      await until('the calendar', byId('month-title'));
      await tapId('month-prev');
      await sleep(500);
      shot(`${mode}-calendar`);
      await openTab('Settings');
      await reveal('the row', byId('trash-row'));
      shot(`${mode}-settings`);
    } finally {
      adb('shell', 'cmd', 'uimode', 'night', 'no');
      adb('shell', 'wm', 'size', 'reset');
      adb('shell', 'wm', 'density', 'reset');
      adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0');
      forgetScreenSize();
    }
  });
}

check('K.19 no fatal error', async () => {
  assert.ok(isRunning(), 'the app is not running');
  assert.deepEqual(errors, []);
});
