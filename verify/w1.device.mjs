// Device checks for work package W1 on the debug app (Metro running). See docs/test-plans/ux-w1.md.
// Only for the emulator: the data of the app is deleted. One requirement only:
//   node --test --test-name-pattern "^R05" verify/w1.device.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, forceStop, isRunning, screenshot, tap } from './device.mjs';
import {
  addDays, assertEmulator, dated, nodePhone, openCard, openHistory, openSettings, phoneToday, pushDownload,
  removeCachedBackups, removeDownloads, restore, rowsOnDisk, saveBackup, startEditing, stopEditing, usePhoneTime,
} from './history.mjs';
import { adb } from './lib.mjs';
import {
  button, byId, choose, density, field, goBack, hideKeyboard, idsWith, label, openTab, press, reveal, scroll, startApp, tab,
  typeInto, until, view,
} from './ui.mjs';
import {
  alarms, answer, exerciseMenu, installFastDump, keepFreshDb, onDisk, openWorkout, phoneNow, pickExercise, poll, prepare,
  removeFastDump, setMenu, shows, tapId, tick,
} from './workout.mjs';

const PERMISSION = 'android.permission.POST_NOTIFICATIONS';
const BENCH = 'ex-bench-press', DIP = 'ex-dip';
const DAY = 86_400_000;
const shot = (name) => screenshot('w1', name);
const errors = [];
let night, emulator = false;

function check(name, run) {
  test(name, async () => {
    assert.ok(emulator, 'not run: no single emulator is connected, see the first error');
    try { await run(); } catch (e) {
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
  adb('shell', 'pm', 'grant', PKG, PERMISSION);
  removeFastDump();
});

const bench = (...sets) => ({ ex: BENCH, sets });
const W = { w: 40, r: 10, type: 'warmup' };
const earlier = (...exercises) => ({ id: 'old', name: 'Earlier', ago: 2880, minutes: 60, exercises });
const open = (...exercises) => ({ id: 'w', ago: 25, exercises });
const short = (id, date) => ({ id, name: `Day ${id}`, date, minutes: 20, exercises: [bench({ w: 60, r: 8 }, { w: 60, r: 7 })] });
const threeDays = (db) => [3, 2, 1].forEach((days, i) => dated(db, short(`d${i + 1}`, addDays(phoneToday(), -days))));
const SETS = `SELECT s.set_type AS type, s.weight_kg AS w, s.reps AS r, s.completed_at IS NOT NULL AS ticked
  FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id JOIN workouts wo ON wo.id = we.workout_id
  WHERE wo.ended_at IS NULL AND wo.deleted_at IS NULL AND s.deleted_at IS NULL ORDER BY we.position, s.position`;
const inWorkout = () => until('the workout', field('Workout name'));
const firstTab = () => until('the first tab', (list) => tab('Workout')(list) && (button('Start empty workout')(list) || button('Continue')(list)));
const noReminder = async () => assert.deepEqual(await idsWith('backup-text'), [], 'there must be no reminder');
const lastBackup = () => rowsOnDisk("SELECT value FROM settings WHERE key = 'last_backup_at' AND value <> ''");

/** The rows of sets on the screen: type, last time, weight, reps. */
async function setRows(count) {
  await hideKeyboard();
  const all = [];
  for (let i = 1; i <= count; i++) {
    const id = `e1-s${i}`;
    await reveal(`set ${i}`, byId(`${id}-tick`));
    const list = await view();
    const text = (part) => { const n = byId(`${id}-${part}`)(list); return n && (n.text || list.find((c) => c !== n && c.text && c.y >= n.y1 && c.y <= n.y2 && c.x >= n.x1 && c.x <= n.x2)?.text); };
    all.push([text('type'), text('previous'), text('weight'), text('reps')].join(' | '));
  }
  return all;
}

// ---- R01 ----

check('R01.1 Repeat gives each set its own values, and four taps tick all', async () => {
  prepare((db) => db.workout(earlier(bench(W, { w: 60, r: 8 }, { w: 62.5, r: 6 }, { w: 65, r: 4 }))));
  await startApp();
  await press('Repeat Earlier');
  await inWorkout();
  assert.deepEqual(await setRows(4), ['W | 40 × 10 | 40 | 10', '1 | 60 × 8 | 60 | 8', '2 | 62.5 × 6 | 62.5 | 6', '3 | 65 × 4 | 65 | 4']);
  for (const i of [1, 2, 3, 4]) await tick(`e1-s${i}`);
  await onDisk('the ticked sets', [
    { type: 'warmup', w: 40, r: 10, ticked: 1 }, { type: 'working', w: 60, r: 8, ticked: 1 },
    { type: 'working', w: 62.5, r: 6, ticked: 1 }, { type: 'working', w: 65, r: 4, ticked: 1 },
  ], SETS);
});

check('R01.2 a routine of 3 after a warm-up and 2 sets', async () => {
  prepare((db) => { db.routine({ id: 'r', exercises: [{ ex: BENCH, sets: 3 }] }); db.workout(earlier(bench(W, { w: 60, r: 8 }, { w: 60, r: 8 }))); });
  await startApp();
  await press('Start Push');
  await inWorkout();
  assert.deepEqual(await setRows(4), ['W | 40 × 10 | 40 | 10', '1 | 60 × 8 | 60 | 8', '2 | 60 × 8 | 60 | 8', '3 | – | 60 | 8']);
});

check('R01.3 "Add exercise" gives the sets of last time', async () => {
  prepare((db) => { db.workout(earlier(bench({ w: 60, r: 8 }, { w: 62.5, r: 6 }))); db.workout(open()); });
  await openWorkout();
  await press('Add exercise');
  await pickExercise('Bench press');
  await inWorkout();
  assert.deepEqual(await setRows(2), ['1 | 60 × 8 | 60 | 8', '2 | 62.5 × 6 | 62.5 | 6']);
});

check('R01.4 a new warm-up does not move "last time"', async () => {
  prepare((db) => { db.workout(earlier(bench({ w: 60, r: 8 }, { w: 62.5, r: 6 }))); db.workout(open(bench({ w: 60, r: 8 }, { w: 60, r: 8 }, { w: 62.5, r: 6 }))); });
  await openWorkout();
  await setMenu('e1-s1', 'Warm-up');
  await shows('e1-s1-type', 'W');
  assert.deepEqual(await setRows(3), ['W | – | 60 | 8', '1 | 60 × 8 | 60 | 8', '2 | 62.5 × 6 | 62.5 | 6']);
});

// ---- R02 and R03 ----

check('R02.1 a tick asks nothing, shows no bar and plans no alarm', async () => {
  prepare((db) => db.workout(open({ ...bench({ w: 60, r: 8 }, { w: 60, r: 8 }), rest: 90 })));
  try { adb('shell', 'pm', 'revoke', PKG, PERMISSION); } catch { /* was never granted */ }
  adb('shell', 'pm', 'clear-permission-flags', PKG, PERMISSION, 'user-set', 'user-fixed');
  await openWorkout();
  await tick('e1-s1');
  const end = phoneNow() + 3000;
  await poll('three seconds pass', () => phoneNow() >= end);
  const list = await view();
  assert.ok(field('Workout name')(list), 'something covers the workout');
  assert.deepEqual(list.filter((n) => /permission/i.test(n.id) || n.id === 'rest-time' || /^(Skip|[+-]15)$/.test(n.text)).map((n) => n.id || n.text), []);
  assert.deepEqual(alarms(), [], 'there must be no alarm');
});

check('R02.2 the word "rest" is on no screen', async () => {
  const found = [];
  const look = async (where) => {
    await hideKeyboard();
    for (let i = 0, before; i < 8; i++) {
      const texts = (await view()).flatMap((n) => [n.text, n.desc]).filter(Boolean);
      found.push(...texts.filter((t) => /\brest\b/i.test(t)).map((t) => `${where}: ${t}`));
      if (texts.join() === before) break;
      before = texts.join();
      scroll(0.5);
    }
  };
  prepare((db) => {
    db.routine({ id: 'r', exercises: [{ ex: BENCH, sets: 2, rest: 90 }] });
    db.workout(earlier({ ...bench({ w: 60, r: 8 }), rest: 90 }));
  });
  await startApp();
  await look('first tab');
  await press('Edit Push');
  await until('the routine form', field('Name'));
  await look('routine form');
  await goBack();
  await firstTab();
  for (const name of ['Progress', 'Settings', 'History']) { await openTab(name); await look(name); }
  await openCard('old');
  await look('old workout');
  await startApp();
  await press('Start Push');
  await inWorkout();
  await look('workout');
  await tapId('e1-menu');
  await until('the menu', button('Exercise history'));
  await look('exercise menu');
  await goBack();
  await exerciseMenu(1, 'Exercise history');
  await until('the exercise', button('Edit'));
  await look('exercise');
  await press('Edit');
  await until('the exercise form', field('Name'));
  await look('exercise form');
  await openWorkout();
  await tick('e1-s1');
  await press('Finish');
  await answer(/is not ticked/, 'Finish');
  await until('the summary', byId('summary-sets'));
  await look('summary');
  assert.deepEqual(found, []);
});

check('R02.3 an old backup with rest_seconds can be restored', async () => {
  const a = await nodePhone('phone-a', phoneNow() - 2 * DAY);
  const at = a.env.now();
  const workout = a.saveRow(a.env, 'workouts', { name: 'Old file', local_date: addDays(phoneToday(), -2), started_at: at, ended_at: at });
  const we = a.saveRow(a.env, 'workout_exercises', { workout_id: workout, exercise_id: BENCH, position: 0, rest_seconds: 90 });
  a.saveRow(a.env, 'workout_sets', { workout_exercise_id: we, position: 0, weight_kg: 60, reps: 8, completed_at: at });
  prepare();
  await openSettings();
  await restore(pushDownload('sd-check-rest.json', a.exportBackup(a.env)), /3 entries were restored/);
  assert.deepEqual(rowsOnDisk('SELECT rest_seconds FROM workout_exercises'), [{ rest_seconds: 90 }]);
});

check('R02.4 the installed app can not plan exact alarms, and R03 has no row on Android', async () => {
  assert.doesNotMatch(adb('shell', 'dumpsys', 'package', PKG).split(/install permissions:/)[0], /(SCHEDULE|USE)_EXACT_ALARM/);
  prepare();
  await openSettings();
  await reveal('"Restore from file"', button('Restore from file'));
  assert.deepEqual(await idsWith('expiry-notice'), []);
});

// ---- R04 ----

async function newExercise(name) {
  await startApp();
  await openTab('Exercises');
  await press('New exercise');
  await until('the form', field('Name'));
  await typeInto('Name', name);
}
const ownExercises = () => rowsOnDisk("SELECT name, primary_muscle AS muscle, equipment, tracking FROM exercises WHERE id NOT LIKE 'ex-%'");

check('R04.1 only a name stores nothing and says what is missing', async () => {
  prepare();
  await newExercise('Landmine press');
  await press('Save');
  await until('the message, without scrolling', label(/Choose the main muscle/));
  await reveal('the second message', label(/Choose the equipment/));
  assert.deepEqual(ownExercises(), []);
  await choose('main-', 'back');
  await until('the first message goes', (list) => !label(/Choose the main muscle/)(list));
  await press('Save');
  await until('the message at the equipment, without scrolling', label(/Choose the equipment/));
  assert.deepEqual(ownExercises(), []);
});

check('R04.2 "Bodyweight" changes the type until one is chosen', async () => {
  const type = async (name) => { const chip = await reveal(`type ${name}`, byId(`type-${name}`)); assert.ok(chip.selected, `${name} is not selected`); };
  prepare();
  await newExercise('Ring row');
  await choose('main-', 'back');
  await type('weight_reps');
  await choose('equipment-', 'bodyweight');
  await type('bodyweight_reps');
  await choose('equipment-', 'cable');
  await type('weight_reps');
  await choose('type-', 'duration');
  await choose('equipment-', 'bodyweight');
  await type('duration');
  await press('Save');
  await until('the list', field('Search'));
  assert.deepEqual(ownExercises(), [{ name: 'Ring row', muscle: 'back', equipment: 'bodyweight', tracking: 'duration' }]);
});

check('R04.3 an exercise that exists keeps its type', async () => {
  prepare((db) => db.sql("INSERT INTO exercises (id, name, primary_muscle, equipment, tracking, created_at, updated_at, updated_by) VALUES ('own', 'Aaa press', 'back', 'cable', 'weight_reps', 5, 5, 'x')"));
  await startApp();
  await openTab('Exercises');
  tap(await reveal('the exercise', label(/^Aaa press/)));
  await press('Edit');
  await until('the form', field('Name'));
  await choose('equipment-', 'bodyweight');
  await press('Save');
  await until('the exercise', button('Edit'));
  assert.deepEqual(ownExercises(), [{ name: 'Aaa press', muscle: 'back', equipment: 'bodyweight', tracking: 'weight_reps' }]);
});

// ---- R05 and R06 ----

check('R05.1 and R05.4 "Not yet" counts nothing; the reminder is below the first button', async () => {
  prepare(threeDays);
  await startApp();
  const list = await until('the reminder, without scrolling', (l) => byId('backup-text')(l) && button('Start empty workout')(l) && l);
  const [start, text, heading] = [button('Start empty workout')(list), byId('backup-text')(list), label(/^Routines$/)(list)];
  assert.equal(text.text, '3 workouts are not in a backup yet');
  assert.ok(start.y < text.y && text.y < heading.y, 'the place of the reminder');
  await saveBackup(null);
  await press('Not yet');
  await shows('backup-text', '3 workouts are not in a backup yet');
  assert.deepEqual(lastBackup(), []);
  await openTab('Settings');
  await shows('backup-status', 'No backup yet');
});

check('R05.2 a closed app at the question counts nothing', async () => {
  prepare(threeDays);
  await startApp();
  await saveBackup(null);
  forceStop();
  assert.deepEqual(lastBackup(), []);
  await startApp();
  await shows('backup-text', '3 workouts are not in a backup yet');
});

check('R05.3 "Yes" counts, and R06.1 a changed old workout counts again', async () => {
  prepare(threeDays);
  await startApp();
  await saveBackup('Yes');
  await until('the thanks', label(/^Saved\. Next reminder after 3 workouts\.$/));
  await until('it goes after 4 seconds', (list) => !byId('backup-text')(list), 7000);
  await openTab('Settings');
  await shows('backup-status', 'Last backup today');
  await openHistory();
  await openCard('d2');
  await startEditing();
  await typeInto('e1-s1-weight', '70');
  await stopEditing();
  await openSettings();
  await shows('backup-text', '1 workout was changed since the last backup');
  await shows('backup-status', 'Last backup today');
});

check('R05.4 no reminder on the summary', async () => {
  prepare((db) => { threeDays(db); db.workout(open(bench({ w: 60, r: 8, done: true }))); });
  await openWorkout();
  await press('Finish');
  await until('the summary', byId('summary-sets'));
  await noReminder();
});

check('R06.2 after a restore on an empty phone there is no reminder', async () => {
  const a = await nodePhone('phone-a', phoneNow() - 2 * DAY);
  for (let i = 1; i <= 10; i++) {
    const at = a.env.now() - i * DAY;
    const workout = a.saveRow(a.env, 'workouts', { name: `Day ${i}`, local_date: addDays(phoneToday(), -2 - i), started_at: at, ended_at: at + 3_600_000 });
    const we = a.saveRow(a.env, 'workout_exercises', { workout_id: workout, exercise_id: DIP, position: 0 });
    a.saveRow(a.env, 'workout_sets', { workout_exercise_id: we, position: 0, reps: 8, completed_at: at });
  }
  prepare();
  await openSettings();
  await restore(pushDownload('sd-check-ten.json', a.exportBackup(a.env)), /30 entries were restored/);
  await shows('backup-status', 'Last backup 2 days ago');
  await openTab('Workout');
  await reveal('a restored workout', button('Repeat Day 1'));
  await noReminder();
});

// ---- Looked at ----

check('B.1 the new buttons are at least 48 dp high', async () => {
  const low = [];
  const measure = async (name) => {
    const dp = (await reveal(name, button(name))).height / (density() / 160);
    if (dp < 47.5) low.push(`${name}: ${dp.toFixed(1)}`);
  };
  prepare(threeDays);
  await startApp();
  await measure('Save file');
  await saveBackup(null);
  await measure('Not yet');
  await measure('Yes');
  assert.deepEqual(low, []);
});

for (const [mode, value] of [['light', 'no'], ['dark', 'yes']]) {
  check(`L.${mode} screenshots`, async () => {
    try {
      adb('shell', 'cmd', 'uimode', 'night', value);
      prepare(threeDays);
      await startApp();
      await until('the reminder', byId('backup-text'));
      shot(`${mode}-reminder`);
      await saveBackup(null);
      shot(`${mode}-question`);
      await openSettings();
      await reveal('the backup section', button('Restore from file'));
      shot(`${mode}-settings`);
      await newExercise('Landmine press');
      await press('Save');
      await until('the message', label(/Choose the main muscle/));
      shot(`${mode}-exercise-form`);
      await startApp();
      await press('Repeat Day d3');
      await inWorkout();
      await tick('e1-s1');
      shot(`${mode}-workout`);
    } finally { adb('shell', 'cmd', 'uimode', 'night', 'no'); }
  });
}

test('E.1 no fatal error during all of this', async () => {
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
