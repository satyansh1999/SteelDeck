// Device checks for steps 06 to 09 on the debug app (Metro running). See docs/test-plans/steps-06-09.md.
// Every check starts the app again and uses its own exercise, so that one failure does not
// cause the next. Only 9.10 reads what 9.4 and 9.9 saved.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot, tap } from './device.mjs';
import { adb } from './lib.mjs';
import { SEED_EXERCISES } from '../mobile/src/data/seedExercises.ts';
import { installFastDump, removeFastDump } from './workout.mjs';
import {
  backToList, button, choose, field, heightOf, hideKeyboard, idsWith, keyboardShown, label, nameIn, openExercise,
  openForm, openList, openTab, press, pullDb, pushDb, reveal, row, rows, screenSize, scroll, search, startApp, tab,
  typeInto, until, view, waitForKeyboard,
} from './ui.mjs';

const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'];
const shot = (name) => screenshot('steps-06-09', name);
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

// The keyboard on screen must open, without the tip about handwriting that new emulators show over it.
const SETTINGS = { show_ime_with_hard_keyboard: '1', stylus_handwriting_enabled: '0' };
const old = {};
before(() => {
  for (const [name, value] of Object.entries(SETTINGS)) {
    old[name] = adb('shell', 'settings', 'get', 'secure', name).trim();
    adb('shell', 'settings', 'put', 'secure', name, value);
  }
  adb('shell', 'cmd', 'uimode', 'night', 'no');
  assert.match(adb('shell', 'pm', 'clear', PKG), /Success/, `${PKG} is not installed`);
  installFastDump();
  clearLog();
});
after(() => {
  removeFastDump();
  adb('shell', 'cmd', 'uimode', 'night', 'no');
  for (const [name, value] of Object.entries(old)) {
    if (value === 'null') adb('shell', 'settings', 'delete', 'secure', name);
    else adb('shell', 'settings', 'put', 'secure', name, value);
  }
});

check('7.3 all four tabs open and show their title, and the gear opens the settings', async () => {
  await startApp();
  for (const name of ['History', 'Progress', 'Exercises', 'Settings', 'Workout']) await openTab(name);
});

check('8.1 the list starts with Ab wheel, Core · Other', async () => {
  await openList();
  const [first] = await until('rows in the list', (list) => rows(list).length > 0 && rows(list));
  assert.deepEqual([first.name, first.line], ['Ab wheel', 'Core · Other'], 'first row');
});

check('8.2 the search finds names', async () => {
  await openList();
  await search('press');
  await until('"Ab wheel" goes away and "Bench press" shows', (list) => !row('Ab wheel')(list) && row('Bench press')(list));
  await hideKeyboard();
  await reveal('row "Leg press"', row('Leg press'));
  assert.equal(row('Ab wheel')(await view()), undefined, '"Ab wheel" must not match "press"');
});

check('8.3 search and muscle work together', async () => {
  const chips = (list) => button('Back')(list) ?? button('Shoulders')(list) ?? button('Triceps')(list) ?? button('Quads')(list);
  await openList();
  await search('press');
  await hideKeyboard();
  tap(await reveal('chip "Quads"', button('Quads'), chips));
  await until('only "Leg press" is left', (list) => row('Leg press')(list) && !row('Bench press')(list));
  const names = rows(await view()).map((r) => r.name);
  assert.deepEqual(names, ['Leg press'], 'rows for "press" with Quads');
  tap(await reveal('chip "All"', button('All'), chips));
  await until('"Bench press" is back', row('Bench press'));
});

check('8.4 nothing found', async () => {
  await openList();
  await search('zzz');
  await until('"No exercise found" shows', label(/No exercise found/));
  assert.deepEqual(rows(await view()), [], 'no rows');
});

check('8.5 the first tap on a row works while the keyboard is open', async () => {
  await openList();
  await search('press');
  const target = await until('"Bench press" in the upper half, above the keyboard', (list) => {
    const hit = row('Bench press')(list);
    return !row('Ab wheel')(list) && hit?.y < screenSize().height * 0.55 && hit;
  });
  await waitForKeyboard();
  assert.ok(keyboardShown(), 'the keyboard must be open before the tap');
  tap(target); // once
  await until('one tap opens "Bench press"', (list) => button('Edit')(list) && label(nameIn('Bench press'))(list), 10_000);
});

check('8.6 the exercise screen shows name, muscles and Edit', async () => {
  await openList();
  await openExercise('Bench press');
  const all = (await view()).map((n) => `${n.text} ${n.desc}`).join(' ');
  for (const muscle of ['chest', 'triceps', 'shoulders']) assert.match(all, new RegExp(muscle, 'i'), `muscle ${muscle} is missing`);
});

check('9.2 an empty name is refused', async () => {
  await openList();
  await openForm();
  assert.equal(label(/Enter a name/)(await view()), undefined, 'the error must not show before Save');
  await press('Save');
  await reveal('"Enter a name"', label(/Enter a name/));
  await reveal('the field "Name" (still on the form)', field('Name'));
});

check('9.3 a name that exists is refused, also in other case', async () => {
  await openList();
  await openForm();
  await typeInto('Name', 'bench PRESS');
  await choose('main-', 'chest');
  await choose('equipment-', 'barbell');
  await press('Save');
  await reveal('the error for a name that exists', label(/There is already an exercise with this name/));
  await reveal('the field "Name" (still on the form)', field('Name'));
});

check('9.4 an own exercise can be created and found', async () => {
  await openList();
  await openForm();
  await typeInto('Name', 'Landmine press');
  await choose('main-', 'shoulders');
  await choose('other-', 'triceps');
  await choose('equipment-', 'barbell');
  await choose('type-', 'weight_reps');
  await press('Save');
  await until('Save goes back to the list', field('Search'));
  await search('Landmine press');
  const found = await until('row "Landmine press"', row('Landmine press'));
  assert.equal(found.line, 'Shoulders · Barbell', 'second line of the new exercise');
});

check('9.5 the main muscle is not offered as another muscle', async () => {
  await openList();
  await openForm();
  for (const main of ['chest', 'back']) {
    await choose('main-', main);
    const expected = MUSCLES.filter((m) => m !== main).map((m) => `other-${m}`).sort();
    assert.deepEqual(await idsWith('other-'), expected, `other muscles while the main muscle is ${main}`);
  }
});

check('9.6 a new name shows at once', async () => {
  await openList();
  await openForm('Cable fly');
  await typeInto('Name', 'Cable fly low');
  await press('Save');
  await until('the exercise screen shows "Cable fly low"', (list) => button('Edit')(list) && label(nameIn('Cable fly low'))(list));
  assert.equal(label(nameIn('Cable fly'))(await view()), undefined, 'the old name is still on the exercise screen');
  await backToList(); // not started again: the list must refresh by itself
  await until('the list shows "Cable fly low" and not "Cable fly"', (list) => row('Cable fly low')(list) && !row('Cable fly')(list));
});

check('9.7 archive and bring back', async () => {
  const line = async (expected) => {
    await backToList();
    await until(`the row "Pec deck" says "${expected}"`, (list) => row('Pec deck')(list)?.line === expected);
  };
  await openList();
  await openForm('Pec deck');
  await press('Archive');
  await until('"Archive" goes away', (list) => !button('Archive')(list));
  await line('Chest · Machine · Archived');
  await openForm('Pec deck');
  await press('Bring back');
  await until('"Bring back" goes away', (list) => !button('Bring back')(list));
  await line('Chest · Machine');
});

check('9.8 the type of a used exercise can not change', async () => {
  await startApp(); // makes the database if this check runs alone
  const tracking = (db) => db.prepare("SELECT tracking FROM exercises WHERE id = 'ex-leg-extension'").get().tracking;
  const db = pullDb();
  const phone = db.prepare("SELECT value FROM settings WHERE key = 'device_id'").get()?.value;
  assert.ok(phone, 'no device_id in settings');
  const now = Date.now();
  db.prepare(`INSERT INTO workouts (id, name, local_date, started_at, ended_at, created_at, updated_at, updated_by, dirty)
    VALUES ('check-9-8-workout', 'Check 9.8', ?, ?, ?, ?, ?, ?, 1)`)
    .run(new Date(now).toLocaleDateString('sv'), now - 3_600_000, now, now, now, phone);
  db.prepare(`INSERT INTO workout_exercises (id, workout_id, exercise_id, position, created_at, updated_at, updated_by, dirty)
    VALUES ('check-9-8-exercise', 'check-9-8-workout', 'ex-leg-extension', 0, ?, ?, ?, 1)`).run(now, now, phone);
  pushDb(db);

  await openList();
  await openForm('Leg extension');
  await choose('type-', 'duration');
  await press('Save');
  await reveal('the error for a type in use', label(/The type can['’]t change, because you already used this exercise/));
  const after = pullDb();
  assert.equal(tracking(after), 'weight_reps', 'the type in the database must not change');
  after.close();
});

check('9.9 a new name is kept after closing the app', async () => {
  await openList();
  await openForm('Squat');
  await typeInto('Name', 'Squat deep');
  await press('Save');
  await until('the exercise screen shows "Squat deep"', (list) => button('Edit')(list) && label(nameIn('Squat deep'))(list));
  await openList(); // force-stops and starts the app
  await search('Squat');
  await hideKeyboard();
  await reveal('row "Squat deep" after the restart', row('Squat deep'));
  assert.equal(row('Squat')(await view()), undefined, 'the old name "Squat" is still in the list');
});

check('9.10 the rows on disk are right', () => {
  const db = pullDb();
  const phone = db.prepare("SELECT value FROM settings WHERE key = 'device_id'").get().value;
  const custom = db.prepare('SELECT name, primary_muscle, secondary_muscles, equipment, tracking, archived, dirty, deleted_at, updated_by FROM exercises WHERE is_custom = 1').all();
  assert.deepEqual(custom.map((r) => ({ ...r })), [{
    name: 'Landmine press', primary_muscle: 'shoulders', secondary_muscles: '["triceps"]', equipment: 'barbell',
    tracking: 'weight_reps', archived: 0, dirty: 1, deleted_at: null, updated_by: phone,
  }], 'custom exercises (made by 9.4)');
  const squat = db.prepare("SELECT name, is_custom, dirty, secondary_muscles FROM exercises WHERE id = 'ex-squat'").get();
  assert.deepEqual({ ...squat }, { name: 'Squat deep', is_custom: 0, dirty: 1, secondary_muscles: '["glutes","hamstrings"]' }, 'ex-squat (renamed by 9.9)');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 0 AND id LIKE 'ex-%'").get().n, SEED_EXERCISES.length, 'starter exercises');
  db.close();
});

check('B.1 buttons are at least 48 dp high', async () => {
  const low = [];
  const measure = async (name) => {
    const dp = await heightOf(name);
    if (dp < 47.5) low.push(`${name}: ${dp.toFixed(1)} dp`); // half a dp for rounding to pixels
  };
  await openList();
  await measure('New exercise');
  await openExercise('Deadlift');
  await measure('Edit');
  await press('Edit');
  await until('the form', field('Name'));
  await measure('Save');
  await measure('Archive');
  assert.deepEqual(low, [], 'buttons that are too low');
});

for (const [mode, night] of [['light', 'no'], ['dark', 'yes']]) {
  check(`L.${mode} screenshots of the tabs, the exercise and the form`, async () => {
    adb('shell', 'cmd', 'uimode', 'night', night);
    await startApp();
    for (const name of ['Workout', 'History', 'Progress', 'Exercises', 'Settings']) {
      await openTab(name);
      if (name === 'Exercises') await until('exercise rows', (list) => rows(list).length > 0);
      shot(`${mode}-tab-${name.toLowerCase()}`);
    }
    await openTab('Exercises');
    await search('press');
    await until('the search result', (list) => !row('Ab wheel')(list) && row('Bench press')(list));
    shot(`${mode}-list-search-keyboard`);
    await hideKeyboard();
    await openExercise('Bench press');
    shot(`${mode}-exercise`);
    await press('Edit');
    await until('the form', field('Name'));
    shot(`${mode}-form-top`);
    await reveal('button "Archive"', button('Archive'));
    shot(`${mode}-form-archive`);
    await backToList();
    await openForm();
    await press('Save');
    await reveal('"Enter a name"', label(/Enter a name/));
    shot(`${mode}-form-error`);
  });

  check(`C.${mode} screenshots of every component`, async (t) => {
    adb('shell', 'cmd', 'uimode', 'night', night);
    await startApp();
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', 'steeldeck://ui-check', PKG);
    const missing = label(/unmatched route|page could not be found|screen does(n['’]t| not) exist/i);
    await until('the link steeldeck://ui-check opens a page', (list) => missing(list) || !tab('Exercises')(list));
    // The unmatched page may still replace the first thing that showed.
    if (missing(await until('the page has content', (list) => list.some((n) => n.text || n.desc) && list))) {
      t.skip('there is no page /ui-check');
      return;
    }
    let last = '';
    for (let i = 1; i <= 8; i++) {
      const now = (await until('the page can be read', (list) => list)).map((n) => `${n.text}${n.desc}${n.y1}`).join();
      if (now === last) break;
      shot(`${mode}-components-${i}`);
      last = now;
      scroll(0.45);
    }
  });
}

test('9.11 no crash or JavaScript error during all of this', async () => {
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
