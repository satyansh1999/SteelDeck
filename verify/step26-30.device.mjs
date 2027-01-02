// Device checks for steps 26 to 30 on the debug app (Metro running). See docs/test-plans/steps-26-36.md.
// Only for the emulator: the data of the app is deleted. One step only:
//   node --test --test-name-pattern "^30" verify/step26-30.device.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot, tap } from './device.mjs';
import { addDays, assertEmulator, dated, openCard, openHistory, phoneToday, removeCachedBackups, removeDownloads, startEditing, stopEditing, usePhoneTime, weekdayOf, workoutMenu } from './history.mjs';
import { adb } from './lib.mjs';
import { byId, density, field, forgetScreenSize, goBack, hideKeyboard, idsWith, keyboardShown, label, press, reveal, scroll, startApp, typeInto, until, view } from './ui.mjs';
import { answer, gone, installFastDump, keepFreshDb, onDisk, openLink, prepare, removeFastDump, setMenu, shows, tapId, textOf, tick } from './workout.mjs';

const BENCH = 'ex-bench-press', DIP = 'ex-dip', PULL = 'ex-pull-up', PLANK = 'ex-plank', SQUAT = 'ex-squat';
const ROW = 'ex-barbell-row', PRESS = 'ex-overhead-press';
const shot = (name) => screenshot('step26-30', name);
const errors = [];
let night, emulator = false;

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
  removeFastDump();
});


// ---- Data of the test plan ----

/** The Monday n weeks ago. */
const M = (n) => addDays(phoneToday(), -weekdayOf(phoneToday()) - 7 * n);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const long = (date) => { const [y, m, d] = date.split('-').map(Number); return `${DAYS[new Date(y, m - 1, d).getDay()]}, ${d} ${MONTHS[m - 1]} ${y}`; };
const brief = (date) => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
const s = (w, r, type) => ({ w, r, ...(type && { type }) });
const ex = (id, ...sets) => ({ ex: id, sets });
const bench = (...sets) => ex(BENCH, ...sets);
const push = (id, date, ...sets) => ({ id, name: 'Push', date, time: '08:00', minutes: 60, exercises: [bench(...sets)] });
const DATA_A = () => ({
  a4: push('a4', M(4), s(60, 8), s(60, 8), s(60, 8)),
  a3: push('a3', M(3), s(60, 10), s(60, 9), s(60, 8)),
  a2: push('a2', M(2), s(60, 12), s(60, 12), s(60, 12)),
  a1: push('a1', M(1), s(62.5, 8), s(62.5, 8), s(62.5, 8)),
  a0: push('a0', M(0), s(62.5, 10), s(62.5, 9), s(62.5, 8)),
  legs: { id: 'legs', name: 'Legs', date: M(0), time: '10:00', minutes: 30, exercises: [ex(SQUAT, s(80, 5), s(80, 5), s(80, 5))] },
});
const A = (db, ...names) => { const all = DATA_A(); for (const n of names.length ? names : Object.keys(all)) dated(db, all[n]); };
const B = (db) => dated(db, { id: 'b', name: 'Mixed', date: M(1), minutes: 60, exercises: [
  bench(s(60, 12), s(60, 12), s(60, 12), s(40, 12, 'drop')), ex(SQUAT, s(100, 9), s(100, 8), s(80, 12)), ex(ROW, s(60, 8), s(60, 6)),
  ex(PRESS, s(40, 12), s(40, 12), s(35, 12)), ex(PULL, s(0, 8)), ex(PLANK, { s: 45 }),
] });
const C = (db) => {
  const day = (id, n, pull, dip, plank) => dated(db, { id, name: 'Body', date: M(n), time: '08:00', minutes: 30,
    exercises: [ex(PULL, ...pull.map((r) => s(0, r))), ...(dip ? [ex(DIP, s(...dip))] : []), ex(PLANK, ...plank.map((t) => ({ s: t })))] });
  day('c2', 2, [8, 7], null, [45, 40]);
  day('c1', 1, [9, 8], [-20, 8], [60, 45]);
  day('c0', 0, [10, 8], [-10, 8], [75, 60]);
};
const D = (db) => {
  let n = 0;
  const one = (date, time) => dated(db, { id: `n${++n}`, name: 'Push', date, time, minutes: 30, exercises: [bench(s(60, 8))] });
  for (let week = 16; week >= 1; week--) for (const day of [0, 2, 4]) one(addDays(M(week), day), '18:00');
  one(M(0), '08:00');
  one(M(0), '10:00');
};

// ---- Reading ----

const all = async (expected) => { for (const [id, text] of Object.entries(expected)) await shows(id, text); };
/** Not at any scroll position. */
const missing = async (...ids) => { for (const id of ids) assert.deepEqual((await idsWith(id)).filter((x) => x === id), [], `${id} must not be there`); };
async function openPage(path, id) {
  await startApp();
  openLink(path);
  await until(`${path} with ${id}`, byId(id));
}
const openExercise = (id, first) => openPage(`exercise/${id}`, first);
async function repeat(id) {
  await openHistory();
  await openCard(id);
  await workoutMenu('Repeat');
  await until('the workout', field('Workout name'));
}
const OPEN = (place) => `SELECT s.weight_kg AS w, s.reps AS r FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
  JOIN workouts w ON w.id = we.workout_id WHERE w.ended_at IS NULL AND w.deleted_at IS NULL AND s.deleted_at IS NULL AND we.position = ${place - 1} ORDER BY s.position`;
const pairs = (...list) => list.map(([w, r]) => ({ w, r }));
/** Finishes the workout and answers the question about sets without a tick. */
async function finish() {
  await press('Finish');
  const list = await until('the summary or a question', (l) => (byId('summary-sets')(l) || label(/not ticked/)(l)) && l);
  if (label(/not ticked/)(list)) await answer(/not ticked/, 'Finish');
  await until('the summary', byId('summary-sets'));
}
const tapAt = async (id, part) => { const n = await reveal(id, byId(id)); tap({ x: Math.round(n.x1 + n.width * part), y: n.y }); };

// ---- Step 26 ----

check('26.1 and 26.2 the chart page, and a tap at both ends', async () => {
  await openPage('chart-test', 'line-0');
  await reveal('the card after them, so that both are completely in view', byId('line-1'));
  await shows('line-0', /Not enough data yet/);
  await shows('bar-0', /Not enough data yet/);
  for (const n of [1, 2, 30, 200]) await reveal(`line-${n}`, byId(`line-${n}-plot`));
  await reveal('bar-200', byId('bar-200-plot'));
  const last = textOf('line-30-label')([await reveal('the label', byId('line-30-label'))]);
  await tapAt('line-30-plot', 0.12);
  await until('another label', (list) => { const now = textOf('line-30-label')(list); return now && now !== last; });
  await tapAt('line-30-plot', 0.97);
  await shows('line-30-label', last);
});

// ---- Step 27 ----

check('27.1, 27.2 and 27.5 the bench press of data A', async () => {
  prepare((db) => A(db));
  await openExercise(BENCH, 'ex-e1rm');
  await all({ 'ex-e1rm-value': '83.3 kg', 'ex-top-value': '62.5 kg', 'ex-volume-value': '1,688 kg' });
  assert.ok((await reveal('3 months', byId('ex-period-3m'))).selected, '3 months is chosen');
  await tapAt('ex-e1rm-plot', 0.12);
  await all({ 'ex-e1rm-value': '76 kg', 'ex-e1rm-label': brief(M(4)) });
  await shows('ex-history-count', /^5 workouts$/);
  await shows('ex-history-a0', /62\.5 × 10, 62\.5 × 9, 62\.5 × 8/);
  await shows('ex-history-a0', new RegExp(long(M(0))));
  const both = await until('the two newest', (list) => byId('ex-history-a0')(list) && byId('ex-history-a1')(list) && list);
  assert.ok(byId('ex-history-a0')(both).y < byId('ex-history-a1')(both).y, 'newest first');
  await tapId('ex-history-a4');
  await until('the workout', byId('workout-edit'));
  await goBack();
  await until('the exercise again', byId('ex-history-a4'));
});

check('27.3 and 27.4 the period', async () => {
  const old = (db) => dated(db, push('old', addDays(phoneToday(), -400), s(50, 8)));
  prepare((db) => { old(db); A(db); });
  await openExercise(BENCH, 'ex-e1rm');
  for (const [chip, value] of [['ex-period-3m', '76 kg'], ['ex-period-1y', '76 kg'], ['ex-period-all', '63.3 kg']]) {
    await tapId(chip);
    await until(`${chip} is chosen`, (list) => byId(chip)(list)?.selected);
    // The same points in two periods: then the first one is still chosen, and a tap would let it go.
    if (textOf('ex-e1rm-value')([await reveal('the value', byId('ex-e1rm-value'))]) !== value) await tapAt('ex-e1rm-plot', 0.12);
    await shows('ex-e1rm-value', value);
  }
  prepare(old);
  await openExercise(BENCH, 'ex-no-period');
  await shows('ex-no-period', 'No workouts with this exercise in the last 3 months.');
  await tapId('ex-period-all');
  await shows('ex-e1rm-value', '63.3 kg');
});

check('27.6 a long history', async () => {
  prepare(D);
  await openExercise(BENCH, 'ex-e1rm');
  await shows('ex-history-count', /^Last 20 of 50 workouts$/);
  assert.equal((await idsWith('ex-history-n')).length, 20);
});

check('27.7 and 29.8 exercises without weights', async () => {
  prepare(C);
  await openExercise(PULL, 'ex-best-reps');
  await all({ 'ex-best-reps-value': '10 reps', 'ex-total-reps-value': '18 reps', 'ex-record-1': /10 reps[\s\S]*Most reps/, 'ex-record-2': /9 reps[\s\S]*Most reps/ });
  await missing('ex-added', 'ex-best-1', 'ex-record-3');
  await openExercise(DIP, 'ex-best-reps');
  await all({ 'ex-added-value': '-10 kg', 'ex-record-1': /Least help/ });
  await openExercise(PLANK, 'ex-longest');
  await shows('ex-longest-value', '1:15');
});

check('27.8 the info button, and an exercise that was never done', async () => {
  prepare((db) => A(db));
  await openExercise(BENCH, 'ex-e1rm');
  await tapId('ex-info-e1rm');
  await answer(/The most you could probably lift once, calculated from your best set with up to 12 reps\./, 'OK');
  await openExercise('ex-leg-press', 'ex-empty');
  await shows('ex-empty', /Not done yet[\s\S]*Your sets appear here after the first workout with it\./);
  await missing('ex-e1rm', 'ex-period-3m');
});

check('27.9 pounds', async () => {
  prepare((db) => { A(db); db.setting('unit', 'lb'); });
  await openExercise(BENCH, 'ex-e1rm');
  await all({ 'ex-e1rm-value': '183.7 lb', 'ex-top-value': '137.79 lb', 'ex-volume-value': '3,720 lb' });
});

check('27.10 an open workout is not in the charts', async () => {
  prepare((db) => A(db));
  await repeat('a0');
  await tick('e1-s1');
  await openExercise(BENCH, 'ex-e1rm');
  await shows('ex-e1rm-value', '83.3 kg');
  await shows('ex-history-count', /^5 workouts$/);
});

// ---- Steps 28 and 29 ----

check('29.1 and 29.2 best weights and records', async () => {
  prepare((db) => A(db));
  await openExercise(BENCH, 'ex-e1rm');
  await shows('ex-best-8', new RegExp(`62\\.5 kg[\\s\\S]*${long(M(1))}`));
  await shows('ex-best-10', new RegExp(`62\\.5 kg[\\s\\S]*${long(M(0))}`));
  await shows('ex-best-12', new RegExp(`60 kg[\\s\\S]*${long(M(2))}`));
  await all({
    'ex-record-1': /62\.5 kg × 10[\s\S]*Most reps with this weight/, 'ex-record-2': /62\.5 kg × 8[\s\S]*Heaviest weight/,
    'ex-record-3': /60 kg × 12[\s\S]*Best estimated 1RM, Most reps with this weight/,
    'ex-record-4': /60 kg × 10[\s\S]*Best estimated 1RM, Most reps with this weight/,
  });
  await missing('ex-record-5');
});

check('29.3 to 29.6 a record while training and on the summary', async () => {
  prepare((db) => A(db));
  await repeat('a0');
  await tick('e1-s1');
  assert.equal(byId('e1-s1-record')(await view()), undefined, 'the same as last time is no record');
  await typeInto('e1-s2-reps', '11');
  await tick('e1-s2');
  await until('the trophy', byId('e1-s2-record'));
  await tick('e1-s2', false);
  await gone('e1-s2-record');
  await tick('e1-s2');
  await until('the trophy again', byId('e1-s2-record'));
  await typeInto('e1-s3-reps', '11');
  await tick('e1-s3');
  const list = await view();
  assert.ok(byId('e1-s2-record')(list) && !byId('e1-s3-record')(list), 'only the first of two equal sets');
  await setMenu('e1-s2', 'Warm-up');
  await until('the trophy moves to the third set', (l) => byId('e1-s3-record')(l) && !byId('e1-s2-record')(l));
  await setMenu('e1-s2', 'Working set');
  await until('and back', (l) => byId('e1-s2-record')(l) && !byId('e1-s3-record')(l));
  await tick('e1-s3', false);
  await finish();
  await all({ 'summary-record': /New record: Bench press 62\.5 kg × 11/, 'summary-e1-best': 'Bench press · 62.5 kg × 11' });
});

check('29.7 the first workout ever has no record', async () => {
  prepare((db) => db.workout({ id: 'w', ago: 25, exercises: [bench(s(60, 8), s(62.5, 6))] }));
  await startApp();
  await press('Continue');
  await tick('e1-s1');
  await tick('e1-s2');
  assert.deepEqual(await idsWith('e1-s1-record'), []);
  assert.deepEqual(await idsWith('e1-s2-record'), []);
  await finish();
  await missing('summary-record');
});

// ---- Step 30 ----

const strip = (n, title, detail) => ({ [`e${n}-target-title`]: title, [`e${n}-target-detail`]: detail });

check('30.1 to 30.3 the four strips, nothing before "Use", and what "Use" fills', async () => {
  prepare(B);
  await repeat('b');
  await shows('e1-range', '8-12 reps');
  await all({
    ...strip(1, 'Try 62.5 kg × 8', 'All sets had 12 reps last time'), ...strip(2, 'Try 100 kg × 9', 'One rep more than your weakest set'),
    ...strip(3, 'Try 60 kg × 8', 'Last time a set had fewer than 8'), ...strip(4, 'Try 40 kg × 12 in every set', 'One set was lighter last time'),
  });
  await missing('e5-target', 'e6-target');
  await onDisk('nothing changed', pairs([60, 12], [60, 12], [60, 12], [40, 12]), OPEN(1));
  await onDisk('nothing changed', pairs([100, 9], [100, 8], [80, 12]), OPEN(2));
  for (const n of [1, 2, 4]) { await tapId(`e${n}-target-use`); await gone(`e${n}-target-use`); }
  await onDisk('bench press', pairs([62.5, 8], [62.5, 8], [62.5, 8], [40, 12]), OPEN(1));
  await onDisk('squat', pairs([100, 9], [100, 9], [80, 12]), OPEN(2));
  await onDisk('overhead press', pairs([40, 12], [40, 12], [40, 12]), OPEN(4));
});

check('30.4 to 30.6 after "Use", the first tick, and typed text', async () => {
  prepare(B);
  await repeat('b');
  await tapId('e1-target-use');
  await gone('e1-target-use');
  await shows('e1-target-title', 'Try 62.5 kg × 8');
  await tapId('e1-s1-previous');
  await until('"Use" is back', byId('e1-target-use'));
  await shows('e1-s1-weight', '60');
  await tick('e1-s4'); // the drop set
  assert.ok(byId('e1-target')(await view()), 'a drop set leaves the strip');
  await tick('e1-s1');
  await gone('e1-target');
  await tick('e1-s1', false);
  await until('the strip is back', byId('e1-target'));
  await typeInto('e1-s1-weight', '70');
  tap(await until('"Use" beside the keyboard', byId('e1-target-use')));
  await shows('e1-s1-weight', '62.5');
  await onDisk('the target wins', pairs([62.5, 8], [62.5, 8], [62.5, 8], [40, 12]), OPEN(1));
});

check('30.7 and 30.8 the range of the routine, and no strip in an old workout', async () => {
  prepare((db) => { B(db); db.routine({ id: 'r', name: 'Heavy', exercises: [{ ex: BENCH, sets: 3, from: 5, to: 6 }] }); });
  await startApp();
  await press('Start Heavy');
  await until('the workout', field('Workout name'));
  await all({ 'e1-range': '5-6 reps', ...strip(1, 'Try 62.5 kg × 5', 'All sets had 6 or more reps last time') });
  await openHistory();
  await openCard('b');
  await startEditing();
  await missing('e1-target');
});

check('30.10 the workout scrolls when a swipe starts on a field, and a tap still opens it', async () => {
  prepare(B);
  await repeat('b');
  for (const part of ['weight', 'reps']) {
    const before = await reveal('a field', byId(`e1-s3-${part}`));
    adb('shell', 'input', 'swipe', String(before.x), String(before.y), String(before.x), String(before.y - 500), '700');
    await until('the field moved up', (list) => { const now = byId(`e1-s3-${part}`)(list); return !now || now.y < before.y - 300; });
    assert.ok(!keyboardShown(), 'a swipe does not open the field');
    scroll(-0.5);
  }
  await typeInto('e1-s3-weight', '61');
  await hideKeyboard();
  await shows('e1-s3-weight', '61');
});

check('30.9 no progress for a while', async () => {
  prepare((db) => [[10, 100], [4, 95], [3, 95], [2, 95], [1, 95]].forEach(([n, w]) => dated(db, push(`w${n}`, M(n), s(w, 5)))));
  await openExercise(BENCH, 'ex-e1rm');
  await shows('ex-stalled', 'No new best in 6 weeks. Ideas: other reps, one more set, or a lighter week.');
  prepare((db) => A(db));
  await openExercise(BENCH, 'ex-e1rm');
  await missing('ex-stalled');
});

// ---- Together ----

check('N.1 a corrected workout changes all numbers', async () => {
  prepare((db) => A(db));
  await openHistory();
  await openCard('a0');
  await startEditing();
  await typeInto('e1-s1-weight', '65');
  await stopEditing();
  await openExercise(BENCH, 'ex-e1rm');
  await shows('ex-e1rm-value', '86.7 kg');
});

check('B.1 what can be tapped is at least 48 dp high, and R.1 no "rest"', async () => {
  const rest = [], highest = new Map();
  const look = async (where) => {
    await hideKeyboard();
    for (let i = 0, before; i < 12; i++) {
      const list = await view();
      for (const n of list.filter((x) => x.id && x.clickable && !/^e\d|^day-|^button/.test(x.id))) {
        // At the edge of the screen only a part is visible, so the largest size at any place counts.
        const name = `${where} ${n.id}`;
        highest.set(name, Math.max(highest.get(name) ?? 0, n.height / (density() / 160)));
      }
      const texts = list.flatMap((n) => [n.text, n.desc]).filter(Boolean);
      rest.push(...texts.filter((t) => /\brest\b/i.test(t)).map((t) => `${where}: ${t}`));
      if (texts.join() === before) break;
      before = texts.join();
      scroll(0.4);
    }
  };
  prepare((db) => A(db));
  await openExercise(BENCH, 'ex-e1rm');
  await look('exercise');
  await openHistory();
  await openCard('a0');
  await look('old workout');
  assert.deepEqual(rest, []);
  assert.ok(highest.size > 10, `only ${highest.size} found`);
  assert.deepEqual([...highest].filter(([, dp]) => dp < 47.5).map(([name, dp]) => `${name}: ${dp.toFixed(0)} dp`), [], 'too low');
});

// ---- Looked at ----

async function look(mode) {
  const pages = async (name, count) => { for (let i = 1; i <= count; i++) { shot(`${mode}-${name}-${i}`); scroll(0.75); } };
  prepare((db) => A(db));
  await openExercise(BENCH, 'ex-e1rm');
  await pages('exercise', 4);
  await openPage('chart-test', 'line-0');
  await pages('chart-test', 5);
  await repeat('a0');
  await typeInto('e1-s2-reps', '11');
  await tick('e1-s2');
  await hideKeyboard();
  shot(`${mode}-workout-record`);
  await finish();
  shot(`${mode}-summary-record`);
  prepare(B);
  await repeat('b');
  await pages('workout-target', 2);
}
for (const [mode, value] of [['light', 'no'], ['dark', 'yes']]) {
  check(`L.${mode} screenshots`, async () => {
    try {
      adb('shell', 'cmd', 'uimode', 'night', value);
      await look(mode);
    } finally { adb('shell', 'cmd', 'uimode', 'night', 'no'); }
  });
}
check('L.small screenshots at 360 x 640 with large text', async () => {
  try {
    const wide = Number(adb('shell', 'wm', 'size').match(/(\d+)x(\d+)\s*$/)[1]);
    adb('shell', 'wm', 'size', `${wide}x${Math.round((wide * 640) / 360)}`);
    adb('shell', 'wm', 'density', String(Math.round((wide * 160) / 360)));
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.3');
    forgetScreenSize();
    await look('small');
  } finally {
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0');
    adb('shell', 'wm', 'size', 'reset');
    adb('shell', 'wm', 'density', 'reset');
    forgetScreenSize();
  }
});

test('E.1 no fatal error and no red screen during all of this', async () => {
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
