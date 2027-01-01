// Device checks for steps 10 to 19 on the debug app (Metro running). See docs/test-plans/steps-10-19.md.
// Every check puts its own prepared database on the phone, so each can run alone. One step only:
//   node --test --test-name-pattern "^12\." verify/step10-19.device.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot, tap } from './device.mjs';
import { adb } from './lib.mjs';
import {
  button, byId, density, field, goBack, hideKeyboard, label, nameIn, openTab, press, reveal, row, rows, search, startApp,
  tab, typeInto, until, view,
} from './ui.mjs';
import {
  alarmAt, alarms, answer, answerButton, exerciseMenu, fromDisk, gone, inOrder, installFastDump, keepFreshDb, longPress,
  nameBeside, noAlarm, notified, onDisk, openLink, openWorkout, phoneNow, pick, pickExercise, poll, prepare,
  removeFastDump, restOnScreen, setMenu, shows, storedRest, tapId, textOf, tick, toSeconds,
} from './workout.mjs';

const PERMISSION = 'android.permission.POST_NOTIFICATIONS';
const BENCH = 'ex-bench-press', DIP = 'ex-dip', FLY = 'ex-cable-fly';
const shot = (name) => screenshot('steps-10-19', name);
const errors = [];

/** A test that leaves a screenshot when it fails, and collects the errors in logcat. */
function check(name, run) {
  test(name, async (t) => {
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
  for (const [name, value] of Object.entries(SETTINGS)) {
    old[name] = adb('shell', 'settings', 'get', 'secure', name).trim();
    adb('shell', 'settings', 'put', 'secure', name, value);
  }
  adb('shell', 'cmd', 'uimode', 'night', 'no');
  assert.match(adb('shell', 'pm', 'clear', PKG), /Success/, `${PKG} is not installed`);
  adb('shell', 'pm', 'grant', PKG, PERMISSION);
  installFastDump();
  await keepFreshDb();
  clearLog();
});
after(() => {
  adb('shell', 'cmd', 'uimode', 'night', 'no');
  for (const [name, value] of Object.entries(old)) {
    if (value === 'null') adb('shell', 'settings', 'delete', 'secure', name);
    else adb('shell', 'settings', 'put', 'secure', name, value);
  }
  removeFastDump();
});

// ---- Prepared workouts ----

/** An open workout "Push", started 25 minutes ago. */
const open = (...exercises) => ({ id: 'w', ago: 25, exercises });
const bench = (...sets) => ({ ex: BENCH, sets });
/** A finished workout from two days ago. */
const earlier = (...exercises) => ({ id: 'old', name: 'Earlier', ago: 2880, minutes: 60, exercises });
const SET = 'SELECT weight_kg, reps, duration_s, set_type, rpe, completed_at IS NOT NULL AS ticked, deleted_at IS NOT NULL AS deleted FROM workout_sets WHERE id = ?';
const set = (values) => [{ weight_kg: null, reps: null, duration_s: null, set_type: 'working', rpe: null, ticked: 0, deleted: 0, ...values }];
/** Exercises of a workout in their order, with the number of sets, without deleted ones. */
const CONTENT = `SELECT we.exercise_id AS ex, (SELECT COUNT(*) FROM workout_sets s WHERE s.workout_exercise_id = we.id AND s.deleted_at IS NULL) AS sets
  FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE we.deleted_at IS NULL AND w.deleted_at IS NULL AND `;
const ROUTINE = `SELECT re.exercise_id AS ex, re.target_sets AS sets, re.rep_min AS lo, re.rep_max AS hi, re.rest_seconds AS rest
  FROM routine_exercises re JOIN routines r ON r.id = re.routine_id WHERE re.deleted_at IS NULL AND r.deleted_at IS NULL AND r.name = ? ORDER BY re.position`;

const inWorkout = () => until('the workout with the field "Workout name"', field('Workout name'));
const onFirstTab = (what = 'the first tab with "Start empty workout"') => until(what, (list) => tab('Exercises')(list) && button('Start empty workout')(list));
const onSummary = () => until('the summary', byId('summary-sets'));
const elapsed = async () => {
  const node = await until('a running time', label(/\d+:\d\d/));
  return toSeconds(`${node.text} ${node.desc}`);
};

// ---- The real run, all through the screen ----

check('R.1 a whole workout by hand: start, add, type, tick, finish, summary', async () => {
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
  await onSummary();
  await shows('summary-sets', /\b2\b/);
  await shows('summary-volume', /\b800\b/);
  await press('Done');
  await onFirstTab();
  await onDisk('the finished workout', [{ name: 'Workout', ended: 1, sets: 2, kg: 800 }], `SELECT w.name, w.ended_at IS NOT NULL AS ended, COUNT(*) AS sets, SUM(s.weight_kg * s.reps) AS kg
    FROM workouts w JOIN workout_exercises we ON we.workout_id = w.id JOIN workout_sets s ON s.workout_exercise_id = we.id WHERE s.deleted_at IS NULL AND s.completed_at IS NOT NULL GROUP BY w.id`);
});

// ---- Step 10 ----

check('10.1 an empty workout starts with a running time', async () => {
  prepare();
  await startApp();
  await press('Start empty workout');
  const name = await inWorkout();
  assert.equal(name.text, 'Workout', 'name of the new workout');
  const first = await elapsed();
  assert.ok(first < 60, `a new workout starts at 0:00, not at ${first} s`);
  await poll('the time goes on', async () => await elapsed() > first);
  await onDisk('one open workout', [{ name: 'Workout', open: 1 }], 'SELECT name, ended_at IS NULL AS open FROM workouts');
});

check('10.2 and 10.3 an open workout can be continued, also after closing the app', async () => {
  prepare((db) => db.workout(open()));
  const card = async () => {
    await startApp();
    await until('the card with "Continue"', button('Continue'));
    await until('"Started 25 min ago"', label(/Started 2[5-9] min ago/));
    await until('the name "Push" on the card', label(/\bPush\b/));
    assert.equal(button('Start empty workout')(await view()), undefined, '"Start empty workout" must not show while a workout is open');
  };
  await card();
  await press('Continue');
  await inWorkout();
  const first = await elapsed();
  assert.ok(first >= 25 * 60 && first < 30 * 60, `the time shows ${first} s, expected about 25 minutes`);
  await goBack();
  await until('the card with "Continue" after going back', button('Continue'));
  await card(); // closes the app completely
  await press('Continue');
  await inWorkout();
  assert.ok(await elapsed() >= first, 'the time started again after closing the app');
});

check('10.4 an unknown workout is not found', async () => {
  prepare();
  await startApp();
  openLink('workout/no-such-workout');
  await until('"Workout not found"', label(/Workout not found/));
});

// ---- Step 11 ----

check('11.1 "Add set" copies the set before, and the sets are kept', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }))));
  await openWorkout();
  for (const n of [2, 3]) {
    await tapId('e1-add-set');
    await until(`row ${n} with 60 and 8`, (list) => byId(`e1-s${n}-weight`)(list)?.text === '60' && byId(`e1-s${n}-reps`)(list)?.text === '8');
  }
  await openWorkout(); // closes the app completely
  await shows('e1-s3-weight', '60');
  await shows('e1-s3-reps', '8');
  await onDisk('three sets', [{ ex: BENCH, sets: 3 }], `${CONTENT} w.id = 'w'`);
});

// ---- Step 12 ----

check('12.1 and 12.9 a tick saves what is being typed, a second tap unticks', async () => {
  prepare((db) => db.workout(open(bench({}))));
  await openWorkout();
  await typeInto('e1-s1-weight', '62,5');
  await typeInto('e1-s1-reps', '8');
  await tick('e1-s1'); // the keyboard is still open, the field was not left
  await onDisk('62.5 kg x 8, ticked', set({ weight_kg: 62.5, reps: 8, ticked: 1 }), SET, 'w-e1-s1');
  await hideKeyboard();
  await tick('e1-s1', false);
  await onDisk('not ticked any more', set({ weight_kg: 62.5, reps: 8 }), SET, 'w-e1-s1');
});

check('12.2 a set without reps can not be ticked', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }))));
  await openWorkout();
  await typeInto('e1-s1-reps', '');
  await tapId('e1-s1-tick');
  await answer(/Enter reps first/, 'OK');
  assert.equal(byId('e1-s1-tick')(await view())?.checked, false, 'the set must not be ticked');
  await onDisk('not ticked', [{ ticked: 0 }], "SELECT completed_at IS NOT NULL AS ticked FROM workout_sets WHERE id = 'w-e1-s1'");
});

check('12.3 what is not a number is not taken', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }))));
  await openWorkout();
  for (const text of ['abc', '1.2.3']) {
    await typeInto('e1-s1-weight', text);
    await tapId('e1-s1-reps'); // leaves the weight field
    await until(`the weight shows 60 again after "${text}"`, (list) => byId('e1-s1-weight')(list)?.text === '60');
  }
  for (const text of ['-5', '8.5']) {
    await typeInto('e1-s1-reps', text);
    await tapId('e1-s1-weight');
    await until(`the reps are a whole number again after "${text}"`, (list) => /^\d+$/.test(byId('e1-s1-reps')(list)?.text ?? ''));
  }
  const saved = await fromDisk('the set', "SELECT weight_kg, reps FROM workout_sets WHERE id = 'w-e1-s1'");
  assert.equal(saved.weight_kg, 60, 'weight on disk');
  assert.ok(Number.isInteger(saved.reps) && saved.reps >= 0, `reps on disk: ${saved.reps}`);
});

check('12.4 pounds are stored in kg and stay the same', async () => {
  prepare((db) => { db.setting('unit', 'lb'); db.workout(open(bench({ r: 5 }))); });
  await openWorkout();
  await typeInto('e1-s1-weight', '135');
  await tick('e1-s1');
  const { weight_kg: kg } = await fromDisk('a weight', "SELECT weight_kg FROM workout_sets WHERE id = 'w-e1-s1' AND completed_at IS NOT NULL", (r) => r.weight_kg !== null);
  assert.equal(kg.toFixed(2), '61.23', '135 lb in kg');
  await openWorkout(); // closes the app completely
  await shows('e1-s1-weight', '135');
});

check('12.5 bodyweight takes a negative weight, time has one field', async () => {
  prepare((db) => db.workout(open({ ex: 'ex-pull-up', sets: [{}] }, { ex: 'ex-plank', sets: [{}] })));
  await openWorkout();
  await typeInto('e1-s1-weight', '-20');
  await typeInto('e1-s1-reps', '5');
  await tick('e1-s1');
  await onDisk('Pull-up with -20', set({ weight_kg: -20, reps: 5, ticked: 1 }), SET, 'w-e1-s1');
  await hideKeyboard();
  await reveal('the seconds of Plank', byId('e2-s1-seconds'));
  const list = await view();
  assert.equal(byId('e2-s1-weight')(list) ?? byId('e2-s1-reps')(list), undefined, 'Plank must not have weight or reps');
  await typeInto('e2-s1-seconds', '45');
  await hideKeyboard();
  await tick('e2-s1');
  await onDisk('Plank with 45 s', set({ duration_s: 45, ticked: 1 }), SET, 'w-e2-s1');
});

check('12.6 types of sets and "Delete set"', async () => {
  prepare((db) => db.workout(open(bench({ w: 40, r: 10 }, { w: 60, r: 8 }, { w: 60, r: 7 }, { w: 60, r: 6 }))));
  await openWorkout();
  await setMenu('e1-s1', 'Warm-up');
  await shows('e1-s1-type', 'W');
  await setMenu('e1-s3', 'Drop set');
  await shows('e1-s3-type', 'D');
  await shows('e1-s2-type', '1');
  await shows('e1-s4-type', '2');
  await setMenu('e1-s1', 'Working set');
  await shows('e1-s1-type', '1');
  await setMenu('e1-s4', 'Delete set');
  await gone('e1-s4-type');
  await onDisk('the types, and one row marked as deleted', [
    { set_type: 'working', deleted: 0 }, { set_type: 'working', deleted: 0 }, { set_type: 'drop', deleted: 0 }, { set_type: 'working', deleted: 1 },
  ], 'SELECT set_type, deleted_at IS NOT NULL AS deleted FROM workout_sets ORDER BY position');
});

check('12.7 the sets of last time show in their rows and can be copied', async () => {
  prepare((db) => {
    db.workout(earlier(bench({ w: 60, r: 8 }, { w: 62.5, r: 6 }), { ex: 'ex-plank', sets: [{ s: 45 }] }));
    db.workout(open(bench({}, {}, {}), { ex: 'ex-plank', sets: [{}] }));
  });
  await openWorkout();
  await shows('e1-s1-previous', /^60 x 8$/);
  await shows('e1-s2-previous', /^62\.5 x 6$/);
  assert.doesNotMatch(textOf('e1-s3-previous')(await view()) ?? '', / x /, 'row 3 has no set of last time');
  await tapId('e1-s2-previous');
  await until('62.5 and 6 in the fields of row 2', (list) => byId('e1-s2-weight')(list)?.text === '62.5' && byId('e1-s2-reps')(list)?.text === '6');
  await tick('e1-s2');
  await onDisk('the copied set', set({ weight_kg: 62.5, reps: 6, ticked: 1 }), SET, 'w-e1-s2');
  await shows('e2-s1-previous', /^0:45$/);
});

check('12.8 a long press on the tick asks for RPE', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }))));
  await openWorkout();
  await longPress('e1-s1-tick');
  await pick('8', '10');
  await until('"@8" in the row', label(/@8(?!\d)/));
  await onDisk('RPE 8', [{ rpe: 8 }], "SELECT rpe FROM workout_sets WHERE id = 'w-e1-s1'");
});

// ---- Step 13 ----

check('13.1 added exercises come with as many sets as last time', async () => {
  prepare((db) => { db.workout(earlier(bench({ w: 60, r: 8 }, { w: 60, r: 8 }, { w: 60, r: 7 }))); db.workout(open()); });
  await openWorkout();
  await until('"Add your first exercise"', label(/Add your first exercise/));
  for (const name of ['Bench press', 'Dip', 'Ab wheel']) {
    await press('Add exercise');
    await pickExercise(name);
    await inWorkout();
  }
  await onDisk('three exercises', [{ ex: BENCH, sets: 3 }, { ex: DIP, sets: 1 }, { ex: 'ex-ab-wheel', sets: 1 }], `${CONTENT} w.id = 'w' ORDER BY we.position`);
  await reveal('the third exercise', byId('e3-s1-tick'));
  await reveal('the third set of the first exercise', byId('e1-s3-tick'));
});

check('13.2 and 13.3 a new exercise from the picker, and no archived ones in it', async () => {
  prepare((db) => { db.workout(open()); db.sql('UPDATE exercises SET archived = 1 WHERE id = ?', DIP); });
  await openWorkout();
  await press('Add exercise');
  await until('the picker', field('Search'));
  await search('Dip');
  await until('"No exercise found" for the archived "Dip"', label(/No exercise found/));
  assert.deepEqual(rows(await view()), [], 'rows for "Dip"');
  await press('New exercise');
  await until('the form with the field "Name"', field('Name'));
  await typeInto('Name', 'Landmine press');
  await press('Save');
  await until('saving returns to the picker', (list) => field('Search')(list) && !field('Name')(list));
  await pickExercise('Landmine press');
  await inWorkout();
  await onDisk('the new exercise in the workout', [{ name: 'Landmine press' }], 'SELECT e.name FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id');
});

// ---- Step 14 ----

check('14.1 the last exercise can be moved to the top', async () => {
  const names = ['Bench press', 'Dip', 'Cable fly'];
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }), { ex: DIP, sets: [{ r: 8 }] }, { ex: FLY, sets: [{ w: 20, r: 12 }] })));
  const order = (...list) => onDisk('the order', list.map((ex) => ({ ex, sets: 1 })), `${CONTENT} w.id = 'w' ORDER BY we.position`);
  await openWorkout();
  await exerciseMenu(3, 'Move up');
  await order(BENCH, FLY, DIP);
  await exerciseMenu(2, 'Move up');
  await order(FLY, BENCH, DIP);
  await openWorkout(); // closes the app completely
  await reveal('the menu of the first exercise', byId('e1-menu'));
  await until('"Cable fly" is the first exercise', (list) => nameBeside('e1-menu', names)(list) === 'Cable fly');
  await exerciseMenu(1, 'Move down');
  await order(BENCH, FLY, DIP);
});

check('14.2 and 14.4 a note, and the history of the exercise', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }))));
  await openWorkout();
  await exerciseMenu(1, 'Note');
  await typeInto('e1-note', 'Elbows in');
  await tapId('e1-s1-reps'); // leaves the note
  await onDisk('the note', [{ notes: 'Elbows in' }], "SELECT notes FROM workout_exercises WHERE id = 'w-e1'");
  await openWorkout(); // closes the app completely
  await shows('e1-note', 'Elbows in');
  await exerciseMenu(1, 'Exercise history');
  await until('the exercise "Bench press" with "Edit"', (list) => button('Edit')(list) && label(nameIn('Bench press'))(list));
});

check('14.3 remove asks first when sets are ticked', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8, done: true }, { w: 60, r: 8, done: true }, { w: 60, r: 7, done: true }), { ex: DIP, sets: [{ r: 8 }] })));
  const left = (...list) => onDisk('the exercises that are left', list, `${CONTENT} w.id = 'w' ORDER BY we.position`);
  const question = /Remove Bench press and its 3 sets\?/;
  await openWorkout();
  await exerciseMenu(2, 'Remove'); // nothing ticked: no question
  await left({ ex: BENCH, sets: 3 });
  await exerciseMenu(1, 'Remove');
  await answer(question, 'Cancel');
  await left({ ex: BENCH, sets: 3 });
  await exerciseMenu(1, 'Remove');
  await answer(question, 'Remove');
  await left();
  await gone('e1-menu');
});

// ---- Step 15 ----

check('15.1 the name can be changed', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }))));
  await openWorkout();
  const saved = (name) => onDisk('the name', [{ name }], 'SELECT name FROM workouts');
  await typeInto('Workout name', 'Leg day');
  await tapId('e1-s1-reps'); // leaves the name
  await saved('Leg day');
  await typeInto('Workout name', '');
  await tapId('e1-s1-reps');
  await saved('Workout');
  await until('the field shows "Workout"', (list) => field('Workout name')(list)?.text === 'Workout');
});

check('15.2 finish asks about open sets and removes them', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8, done: true }, { w: 60, r: 8 }, { w: 60, r: 8 }))));
  const state = (ended, sets) => onDisk('workout and sets', [{ ended, sets }],
    'SELECT ended_at IS NOT NULL AS ended, (SELECT COUNT(*) FROM workout_sets WHERE deleted_at IS NULL) AS sets FROM workouts');
  const question = /2 sets are not ticked/;
  await openWorkout();
  await press('Finish');
  await answer(question, 'Keep going');
  await inWorkout();
  await state(0, 3);
  await press('Finish');
  await answer(question, 'Finish');
  await onSummary();
  await state(1, 1);
  await shows('summary-sets', /\b1\b/);
  await goBack();
  await onFirstTab('Back from the summary goes to the first tab and not to the workout');
});

check('15.3 and 15.5 nothing ticked: no finish, but discard', async () => {
  prepare((db) => db.workout(open(bench({ w: 60, r: 8 }, { w: 60, r: 8 }))));
  const message = /Tick at least one set, or discard the workout/;
  const state = (deleted) => onDisk('the workout, and nothing erased', [{ ended: 0, deleted, sets: 2 }],
    'SELECT ended_at IS NOT NULL AS ended, deleted_at IS NOT NULL AS deleted, (SELECT COUNT(*) FROM workout_sets) AS sets FROM workouts');
  await openWorkout();
  await press('Finish');
  const asked = await until('a question or the message', (list) => label(message)(list) ?? label(/2 sets are not ticked/)(list));
  if (!message.test(asked.text + asked.desc)) await answer(/2 sets are not ticked/, 'Finish');
  await answer(message, 'OK');
  await inWorkout();
  await state(0);
  for (const choice of ['Cancel', 'Discard']) {
    await press('Discard workout');
    await until('the question with "Cancel"', answerButton('Cancel'));
    tap(await until(`the answer "${choice}"`, answerButton(choice)));
    await until('the question closes', (list) => !answerButton('Cancel')(list));
    if (choice === 'Cancel') { await inWorkout(); await state(0); }
  }
  await onFirstTab();
  await state(1);
});

check('15.4 the summary has the right numbers and keeps the note', async () => {
  prepare((db) => db.workout({
    id: 'w', ago: 45, exercises: [
      bench({ w: 70, r: 5, type: 'warmup', done: true }, { w: 60, r: 5, done: true }, { w: 65, r: 5, done: true }),
      { ex: DIP, sets: [{ r: 10, done: true }] },
    ],
  }));
  await openWorkout();
  await press('Finish');
  await onSummary();
  await until('the name "Push"', (list) => list.some((n) => /\bPush\b/.test(n.text) || /\bPush\b/.test(n.desc)));
  await shows('summary-duration', /\b4[5-7](:\d\d| min)/);
  await shows('summary-sets', /\b3\b/);
  await shows('summary-volume', /\b625\b/); // 60 x 5 + 65 x 5, without the warm-up
  await reveal('65 x 5 as the best set of Bench press, not the warm-up', label(/\b65( ?kg)? x 5\b/));
  await reveal('the exercise "Dip"', label(/\bDip\b/));
  await typeInto('Notes', 'Felt good');
  await press('Done');
  await onFirstTab();
  await onDisk('the note', [{ notes: 'Felt good', ended: 1 }], 'SELECT notes, ended_at IS NOT NULL AS ended FROM workouts');
});

// ---- Steps 16 and 17 ----

check('17.1 the rest of the exercise, else the setting, else 120 s', async () => {
  const exercises = [{ ex: BENCH, rest: 90, sets: [{ w: 60, r: 8 }] }, { ex: DIP, sets: [{ r: 8 }] }];
  prepare((db) => { db.setting('rest_default', '150'); db.workout(open(...exercises)); });
  await openWorkout();
  await tick('e1-s1');
  await restOnScreen(await storedRest((r) => r.totalS === 90));
  await tick('e2-s1');
  await restOnScreen(await storedRest((r) => r.totalS === 150));
  prepare((db) => db.workout(open(...exercises)));
  await openWorkout();
  await tick('e2-s1');
  await restOnScreen(await storedRest((r) => r.totalS === 120));
});

check('17.2 and 17.4 the buttons change the rest and its alarm', async () => {
  prepare((db) => db.workout(open({ ex: BENCH, rest: 90, sets: [{ w: 60, r: 8 }] })));
  await openWorkout();
  // The check before this one replaced the database under a running rest, so its alarm can be left.
  const before = alarms();
  await tick('e1-s1');
  await poll('a new alarm replaces an old one', () => alarms().length === 1 && !before.includes(alarms()[0]));
  const start = await storedRest();
  const left = (start.endsAt - phoneNow()) / 1000;
  assert.ok(left > 60 && left <= 92, `the rest must end 90 s after the tick, ${left} s are left`);
  await alarmAt(start.endsAt);
  await press('+15');
  const longer = await storedRest((r) => r.endsAt === start.endsAt + 15_000);
  await restOnScreen(longer);
  await alarmAt(longer.endsAt);
  await press('-15');
  const back = await storedRest((r) => r.endsAt === start.endsAt);
  await restOnScreen(back);
  await alarmAt(back.endsAt);
  await press('Skip');
  await gone('rest-time');
  await noAlarm();
});

check('17.3 the rest goes on while the app is closed', async () => {
  prepare((db) => db.workout(open({ ex: BENCH, rest: 300, sets: [{ w: 60, r: 8 }] })));
  await openWorkout();
  await tick('e1-s1');
  const rest = await storedRest();
  await openWorkout(); // closes the app completely
  await restOnScreen(rest);
  assert.deepEqual(await storedRest(), rest, 'the stored rest must not change');
});

check('17.4 finish and discard cancel the alarm', async () => {
  for (const end of ['Finish', 'Discard workout']) {
    prepare((db) => db.workout(open({ ex: BENCH, rest: 300, sets: [{ w: 60, r: 8 }] })));
    await openWorkout();
    await tick('e1-s1');
    await alarmAt((await storedRest()).endsAt);
    await press(end);
    if (end === 'Finish') await onSummary();
    else { tap(await until('the answer "Discard"', answerButton('Discard'))); await onFirstTab(); }
    await noAlarm();
  }
});

check('17.4 the alarm rings with the screen off', async () => {
  prepare((db) => db.workout(open({ ex: BENCH, rest: 12, sets: [{ w: 60, r: 8 }] })));
  await openWorkout();
  assert.equal(notified('Rest is over'), false, 'the message must not show before the rest');
  await tapId('e1-s1-tick');
  const rest = await storedRest();
  await alarmAt(rest.endsAt);
  adb('shell', 'input', 'keyevent', '223'); // sleep
  try {
    await poll('the notification "Rest is over"', () => notified('Rest is over'), 30_000);
    assert.ok(phoneNow() >= rest.endsAt - 2000, 'it rang too early');
  } finally {
    adb('shell', 'input', 'keyevent', '224'); // wake up
    adb('shell', 'wm', 'dismiss-keyguard');
  }
});

check('17.5 the bar disappears at 0', async () => {
  prepare((db) => db.workout(open({ ex: BENCH, rest: 8, sets: [{ w: 60, r: 8 }] })));
  await openWorkout();
  await tapId('e1-s1-tick');
  await until('the rest bar', byId('rest-time'), 7000);
  await until('the bar goes away by itself', (list) => !byId('rest-time')(list));
  await inWorkout();
});

check('17.6 the permission is asked at the first tick, and the timer works without it', async () => {
  prepare((db) => db.workout(open({ ex: BENCH, rest: 90, sets: [{ w: 60, r: 8 }] })));
  try {
    adb('shell', 'pm', 'revoke', PKG, PERMISSION);
    adb('shell', 'pm', 'clear-permission-flags', PKG, PERMISSION, 'user-set', 'user-fixed');
    await openWorkout(); // fails if the question covers the first tab
    assert.equal(byId('permission_deny_button')(await view()), undefined, 'the permission must not be asked before the first tick');
    await tapId('e1-s1-tick');
    tap(await until('the question for the permission', (list) => list.find((n) => /^permission_deny/.test(n.id))));
    await until('the rest bar also without the permission', byId('rest-time'));
    await restOnScreen(await storedRest());
    await press('Skip');
    await gone('rest-time');
  } finally { adb('shell', 'pm', 'grant', PKG, PERMISSION); }
});

// 17.7 is in screen-on.release.mjs: a debug app of Expo always keeps the screen on.

// ---- Step 18 ----

const push = { id: 'r', name: 'Push', exercises: [{ ex: BENCH, sets: 9, rest: 90 }, { ex: DIP, sets: 2 }] };
async function editPush() {
  await startApp();
  await press('Edit Push');
  await until('the routine form', field('Name'));
}

check('18.1 a routine is created with its order', async () => {
  prepare();
  await startApp();
  await press('New routine');
  await until('the routine form', field('Name'));
  await typeInto('Name', 'Push');
  for (const name of ['Bench press', 'Dip', 'Cable fly']) {
    await press('Add exercise');
    await pickExercise(name);
  }
  await hideKeyboard();
  await tapId('r3-up');
  await press('Save');
  const row3 = (ex) => ({ ex, sets: 3, lo: 8, hi: 12, rest: null });
  await onDisk('the routine', [row3(BENCH), row3(FLY), row3(DIP)], ROUTINE, 'Push');
  await reveal('the exercises on the card', label(/Bench press, Cable fly, Dip/));
  await press('Edit Push');
  await until('the routine form', field('Name'));
  const names = ['Bench press', 'Cable fly', 'Dip'];
  assert.deepEqual(await inOrder((n) => names.find((name) => nameIn(name).test(n.text || n.desc))), names, 'order in the form');
});

check('18.2 mistakes in a routine are refused', async () => {
  prepare((db) => db.routine(push));
  const refused = async (pattern) => {
    await press('Save');
    await reveal(`the message ${pattern}`, label(pattern));
    const ok = (await view()).find((n) => /^button1$/.test(n.id)); // if it is a dialog
    if (ok) tap(ok);
  };
  await editPush();
  await typeInto('r1-from', '15');
  await refused(/From.{0,2} can['’]t be more than .{0,2}to/);
  await onDisk('still 8 to 12', [{ lo: 8, hi: 12 }], "SELECT rep_min AS lo, rep_max AS hi FROM routine_exercises WHERE exercise_id = ? AND deleted_at IS NULL", BENCH);
  await startApp();
  await press('New routine');
  await until('the routine form', field('Name'));
  await refused(/Enter a name/);
  await typeInto('Name', 'Pull');
  await refused(/Add at least one exercise/);
  await onDisk('no second routine', [{ name: 'Push' }], 'SELECT name FROM routines');
});

check('18.3 sets stay between 1 and 10, no rest means the default', async () => {
  prepare((db) => db.routine(push));
  await editPush();
  const tapTimes = async (id, times) => {
    const at = await reveal(`testID "${id}"`, byId(id));
    for (let i = 0; i < times; i++) tap(at);
  };
  await tapTimes('r1-more', 3);
  await shows('r1-sets', '10');
  await typeInto('r1-rest', '');
  await hideKeyboard();
  await tapTimes('r2-less', 3);
  await shows('r2-sets', '1');
  await press('Save');
  await onDisk('the limits', [{ ex: BENCH, sets: 10, lo: 8, hi: 12, rest: null }, { ex: DIP, sets: 1, lo: 8, hi: 12, rest: null }], ROUTINE, 'Push');
});

check('18.4 delete asks first and keeps old workouts', async () => {
  prepare((db) => { db.routine(push); db.workout({ ...earlier(bench({ w: 60, r: 8 })), routine: 'r' }); });
  const state = (routine, workout) => onDisk('routine and workout', [{ routine, workout }],
    'SELECT (SELECT deleted_at IS NOT NULL FROM routines) AS routine, (SELECT deleted_at IS NOT NULL FROM workouts) AS workout');
  await editPush();
  for (const choice of ['Cancel', 'Delete']) {
    await press('Delete routine');
    await until('the question with "Cancel"', answerButton('Cancel'));
    tap(await until(`the answer "${choice}"`, answerButton(choice)));
    await until('the question closes', (list) => !answerButton('Cancel')(list));
    await state(choice === 'Delete' ? 1 : 0, 0);
  }
  await onFirstTab();
  await reveal('the old workout is still offered', button('Repeat Earlier'));
  assert.equal(button('Edit Push')(await view()), undefined, 'the routine must be gone');
});

check('18.5 leaving the form without "Save" changes nothing', async () => {
  prepare((db) => db.routine(push));
  await editPush();
  await typeInto('Name', 'Changed');
  await hideKeyboard();
  await tapId('r1-less');
  await shows('r1-sets', '8');
  await goBack();
  await onFirstTab();
  await reveal('"Push" with its old name', button('Edit Push'));
  await onDisk('the routine as before', [{ ex: BENCH, sets: 9, lo: 8, hi: 12, rest: 90 }, { ex: DIP, sets: 2, lo: 8, hi: 12, rest: null }], ROUTINE, 'Push');
});

// ---- Step 19 ----

const ACTIVE = `${CONTENT} w.ended_at IS NULL ORDER BY we.position`;

check('19.1 a routine starts with all sets and the values of last time', async () => {
  prepare((db) => {
    db.routine({ ...push, exercises: [{ ex: BENCH, sets: 3, rest: 90 }, { ex: DIP, sets: 2 }] });
    db.workout(earlier(bench({ w: 60, r: 8 }), { ex: DIP, sets: [{ r: 11 }] }));
  });
  await startApp();
  await press('Start Push');
  assert.equal((await inWorkout()).text, 'Push', 'name of the workout');
  await onDisk('the sets', [{ ex: BENCH, sets: 3 }, { ex: DIP, sets: 2 }], ACTIVE);
  await shows('e1-s3-weight', '60');
  await shows('e1-s3-reps', '8');
  await shows('e2-s2-reps', '11');
  await onDisk('the routine and the rest', [{ routine_id: 'r', rest_seconds: 90 }],
    'SELECT w.routine_id, we.rest_seconds FROM workouts w JOIN workout_exercises we ON we.workout_id = w.id WHERE w.ended_at IS NULL AND we.position = 0');
});

check('19.2 the last three workouts can be repeated', async () => {
  prepare((db) => ['Day A', 'Day B', 'Day C', 'Day D'].forEach((name, i) => db.workout({
    id: `old${i}`, name, ago: (5 - i) * 1440, minutes: 50, exercises: [{ ex: i === 2 ? FLY : BENCH, sets: [{ w: 20, r: 12 }, { w: 20, r: 10 }] }, { ex: DIP, sets: [{ r: 8 }] }],
  })));
  await startApp();
  const offered = await inOrder((n) => n.desc.match(/^Repeat .+/)?.[0]);
  assert.deepEqual(offered, ['Repeat Day D', 'Repeat Day C', 'Repeat Day B'], 'the three newest, newest first');
  await press('Repeat Day C');
  assert.equal((await inWorkout()).text, 'Day C', 'name of the workout');
  await onDisk('the same exercises', [{ ex: FLY, sets: 2 }, { ex: DIP, sets: 1 }], ACTIVE);
});

check('19.3 an open workout is not replaced', async () => {
  prepare((db) => {
    db.routine(push);
    db.workout(earlier(bench({ w: 60, r: 8 })));
    db.workout({ ...open(bench({ w: 60, r: 8 })), name: 'Still open' });
  });
  const question = /A workout is still open/;
  await startApp();
  for (const start of ['Start Push', 'Repeat Earlier']) {
    await press(start);
    await answer(question, 'Cancel');
  }
  await press('Start Push');
  await answer(question, 'Open it');
  assert.equal((await inWorkout()).text, 'Still open', 'the workout that opens');
  await onDisk('no new workout', [{ name: 'Still open' }], 'SELECT name FROM workouts WHERE ended_at IS NULL');
});

check('19.4 a workout can be saved as a routine', async () => {
  prepare((db) => db.workout(open({
    ex: BENCH, rest: 150, sets: [{ w: 40, r: 10, type: 'warmup', done: true }, { w: 60, r: 8, done: true }, { w: 60, r: 8, done: true }],
  })));
  await openWorkout();
  await press('Finish');
  await onSummary();
  await press('Save as routine');
  await onDisk('the routine without the warm-up', [{ ex: BENCH, sets: 2, lo: 8, hi: 12, rest: 150 }], ROUTINE, 'Push');
});

// ---- Looked at ----

check('B.1 buttons are at least 48 dp high', async () => {
  const low = [];
  const measure = async (name) => {
    const dp = (await reveal(`button "${name}"`, button(name))).height / (density() / 160);
    if (dp < 47.5) low.push(`${name}: ${dp.toFixed(1)} dp`); // half a dp for rounding to pixels
  };
  prepare((db) => db.workout(open({ ex: BENCH, rest: 300, sets: [{ w: 60, r: 8 }] })));
  await startApp();
  await measure('Continue');
  await press('Continue');
  await inWorkout();
  await tick('e1-s1');
  await until('the rest bar', byId('rest-time'));
  for (const name of ['Finish', '-15', '+15', 'Skip', 'Add exercise']) await measure(name);
  await press('Finish');
  await onSummary();
  await measure('Done');
  await press('Done');
  await onFirstTab();
  await measure('Start empty workout');
  assert.deepEqual(low, [], 'buttons that are too low');
});

for (const [mode, night] of [['light', 'no'], ['dark', 'yes']]) {
  check(`L.${mode} screenshots`, async () => {
    adb('shell', 'cmd', 'uimode', 'night', night);
    prepare();
    await startApp();
    shot(`${mode}-first-tab-empty`);
    prepare((db) => {
      db.routine({ ...push, exercises: [{ ex: BENCH, sets: 3, rest: 300 }, { ex: DIP, sets: 2 }, { ex: 'ex-plank', sets: 1 }] });
      db.workout(earlier(bench({ w: 60, r: 8 }, { w: 62.5, r: 6 }), { ex: DIP, sets: [{ r: 11 }] }, { ex: 'ex-plank', sets: [{ s: 45 }] }));
    });
    await startApp();
    shot(`${mode}-first-tab-routines`);
    await press('Edit Push');
    await until('the routine form', field('Name'));
    shot(`${mode}-routine-form`);
    await goBack();
    await press('Start Push');
    await inWorkout();
    await tick('e1-s1');
    await tick('e1-s2');
    await until('the rest bar', byId('rest-time'));
    shot(`${mode}-workout-rest`);
    await tapId('e1-menu');
    await until('the exercise menu', button('Exercise history'));
    shot(`${mode}-action-sheet`);
    await goBack();
    await until('the menu closes', (list) => !button('Exercise history')(list));
    await press('Add exercise');
    await until('the picker', (list) => field('Search')(list) && row('Ab wheel')(list));
    shot(`${mode}-picker`);
    await goBack();
    await until('the workout', button('Finish')); // still scrolled down
    await goBack();
    await until('the card of the open workout', button('Continue'));
    shot(`${mode}-first-tab-open-workout`);
    await press('Continue');
    await press('Finish');
    await answer(/sets are not ticked/, 'Finish');
    await onSummary();
    shot(`${mode}-summary`);
  });
}

test('E.1 no crash or JavaScript error during all of this', async () => {
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
