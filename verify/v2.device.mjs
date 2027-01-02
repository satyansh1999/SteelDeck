// Device checks for release v2.0 on the debug app (Metro running): V.20 to V.30 of docs/specs/v2.0-product.md.
// Only for the emulator: the data of the app is deleted. One part only:
//   node --test --test-name-pattern "^V\.24" verify/v2.device.mjs
// Written from the two documents, not from the code. The expected numbers are counted here, over the same
// workouts that prepare() puts on the phone, with none of the functions of the app.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot, tap } from './device.mjs';
import {
  addDays, assertEmulator, cardShows, clearFilters, dated, dayText, openHistory, openSettings, phoneToday, plainText, pushDownload,
  removeCachedBackups, removeDownloads, removeFilter, restore, rowsOnDisk, saveBackup, saveSets, setFilter, setTime, settingShows,
  showCalendar, showList, swipeCard, unfiltered, usePhoneTime, weekdayOf, workoutMenu,
} from './history.mjs';
import { adb } from './lib.mjs';
import {
  TABS, button, byId, choose, chosen, closeSheet, density, field, forgetScreenSize, goBack, hasColor, hideKeyboard,
  label, nameIn, openSheet, openTab, pixels, press, reveal, revealChoice, rows, screenSize, scroll, sheetRows, startApp, tab, title, toTabs,
  toTop, typeInto, until, view, waitForKeyboard, walk,
} from './ui.mjs';
import { installFastDump, keepFreshDb, openLink, poll, prepare, removeFastDump, shows, tapId, textOf } from './workout.mjs';
import { THEME_KEYS, THEMES } from '../mobile/src/themes.ts';

const BENCH = 'ex-bench-press', PRESS = 'ex-overhead-press', SQUAT = 'ex-squat', ROW = 'ex-barbell-row', PLANK = 'ex-plank', DIP = 'ex-dip';
const shot = (name) => screenshot('v2', name);
// Before the first hook: node starts it while the rest of this file is still being read.
const night = (value) => adb('shell', 'cmd', 'uimode', 'night', value);
const errors = [];
let nightBefore, emulator = false;

function check(name, run) {
  test(name, async (t) => {
    assert.ok(emulator, 'not run: no single emulator is connected, see the first error');
    try { await run(t); } catch (e) {
      try { shot(`failed-${name.split(':')[0].replaceAll(' ', '-')}`); } catch { /* the first error matters */ }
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
  night('no');
  assert.match(adb('shell', 'pm', 'clear', PKG), /Success/, `${PKG} is not installed`);
  installFastDump();
  await keepFreshDb();
  clearLog();
});
after(() => {
  if (!emulator) return;
  if (nightBefore) night(nightBefore);
  for (const [name, value] of Object.entries(old)) {
    if (value === 'null') adb('shell', 'settings', 'delete', 'secure', name);
    else adb('shell', 'settings', 'put', 'secure', name, value);
  }
  removeDownloads();
  try { removeCachedBackups(); } catch { /* the app is not installed */ }
  removeFastDump();
});

const dp = (px) => px / (density() / 160);

/** 360 x 640 with text at 130 %. */
async function small(run) {
  try {
    const wide = Number(adb('shell', 'wm', 'size').match(/(\d+)x(\d+)\s*$/)[1]);
    adb('shell', 'wm', 'size', `${wide}x${Math.round((wide * 640) / 360)}`);
    adb('shell', 'wm', 'density', String(Math.round((wide * 160) / 360)));
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.3');
    forgetScreenSize();
    await run();
  } finally {
    adb('shell', 'wm', 'size', 'reset');
    adb('shell', 'wm', 'density', 'reset');
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0');
    forgetScreenSize();
  }
}

// ---- The known workouts ----

const times = (n, set) => Array.from({ length: n }, () => ({ ...set }));
/** The Monday n weeks ago. */
const W = (n) => addDays(phoneToday(), -weekdayOf(phoneToday()) - 7 * n);
const mondayOf = (date) => addDays(date, -weekdayOf(date));
const sunday = (n) => addDays(W(n), 6);
const WEEKS = 9; // full weeks since the first workout
const SETS_MIN = 3, SETS_MAX = 10;

/**
 * Ten Mondays of "Push", the bench press heavier in every second week and with one set more in the last
 * five; "Legs" in six weeks; one workout without a routine. Only 6 and 9 reps, so that the estimated 1RM
 * is a round number. Made when a check runs, because the day is the one of the phone.
 */
function known() {
  const list = [];
  [60, 60, 62.5, 62.5, 65, 65, 67.5, 67.5, 70, 70].forEach((w, i) => {
    const n = WEEKS - i;
    list.push({ id: `p${n}`, name: 'Push', routine: 'push', date: W(n), time: '08:00', exercises: [
      { ex: BENCH, sets: [{ w: 40, r: 10, type: 'warmup' }, ...times(n > 4 ? 3 : 4, { w, r: 6 })] },
      { ex: PRESS, sets: times(2, { w: 40, r: 6 }) },
    ] });
  });
  for (const n of [8, 7, 6, 5, 4, 2]) {
    list.push({ id: `l${n}`, name: 'Legs', routine: 'legs', date: addDays(W(n), 2), exercises: [{ ex: SQUAT, sets: [...times(3, { w: 100, r: 6 }), { w: 100, r: 6, done: false }] }] });
  }
  list.push({ id: 'x3', name: 'Extra', routine: null, date: addDays(W(3), 4), exercises: [
    { ex: ROW, sets: [...times(5, { w: 60, r: 9 }), { w: 50, r: 9, type: 'drop' }] }, { ex: PLANK, sets: [{ s: 45 }] },
  ] });
  return list;
}
const routine = (id, name, position, ...list) => ({ id, name, position, exercises: list.map((ex) => ({ ex })) });
function fill(db) {
  db.routine(routine('push', 'Push', 0, BENCH, PRESS));
  db.routine(routine('legs', 'Legs', 1, SQUAT));
  for (const w of known()) dated(db, w);
  // Deleted, so it counts nowhere. With it every number would be another one.
  dated(db, { id: 'gone', name: 'Deleted', date: W(2), exercises: [{ ex: BENCH, sets: times(5, { w: 300, r: 6 }) }] });
  db.sql("UPDATE workouts SET deleted_at = ended_at WHERE id = 'gone'");
  db.setting('sets_min', String(SETS_MIN));
  db.setting('sets_max', String(SETS_MAX));
  db.setting('weekly_goal', '1');
}
const openWorkout = { id: 'open', name: 'Still open', ago: 25, exercises: [{ ex: BENCH, sets: times(3, { w: 300, r: 6, done: true }) }] };

// ---- Counting, after sections 3 and 4 of the document ----

const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'];
/** The main muscle and then the others. */
const WORKS = {
  [BENCH]: ['chest', 'triceps', 'shoulders'], [PRESS]: ['shoulders', 'triceps'], [SQUAT]: ['quads', 'glutes', 'hamstrings'],
  [ROW]: ['back', 'biceps', 'forearms'], [PLANK]: ['core'], [DIP]: ['chest', 'triceps', 'shoulders'],
};
const NAMES = { [BENCH]: 'Bench press', [PRESS]: 'Overhead press', [SQUAT]: 'Squat', [ROW]: 'Barbell row', [PLANK]: 'Plank', [DIP]: 'Dip' };
const cap = (word) => word[0].toUpperCase() + word.slice(1);

const one = (n) => String(Math.round((n + 1e-9) * 10) / 10);
const whole = (n) => Math.round(n).toLocaleString('en');
const many = (n, word, text = one(n)) => `${text} ${word}${n === 1 ? '' : 's'}`;
const sum = (list, value) => list.reduce((n, x) => n + value(x), 0);
/** "14 Dec 2026" */
const dayOf = (date) => dayText(date).replace(/^\w+, /, '');

function shareOf({ muscles = [], exercises = [] }, ex) {
  if (exercises.length && !exercises.includes(ex)) return 0;
  if (!muscles.length) return 1;
  const [main, ...others] = WORKS[ex];
  return muscles.includes(main) ? 1 : others.some((m) => muscles.includes(m)) ? 0.5 : 0;
}
/** What a filter { from, to, muscles, routines, exercises } finds. parts: the exercises that match, with their share. */
function found(filter = {}) {
  const { from = '', to = '9999', muscles = [], routines = [], exercises = [] } = filter;
  const workouts = known()
    .filter((w) => w.date >= from && w.date <= to && (!routines.length || routines.includes(w.routine ?? 'none')))
    .map((w) => ({ ...w, parts: w.exercises.map(({ ex, sets }) => ({ ex, share: shareOf(filter, ex), sets: sets.filter((s) => s.done !== false && s.type !== 'warmup') }))
      .filter((p) => p.share > 0 && p.sets.length > 0) }))
    .filter((w) => !(muscles.length || exercises.length) || w.parts.length > 0);
  const parts = workouts.flatMap((w) => w.parts.map((p) => ({ ...p, workout: w })));
  return {
    workouts, parts, count: workouts.length,
    sets: sum(parts, (p) => p.share * p.sets.length),
    kg: sum(parts, (p) => p.share * sum(p.sets, (s) => Math.max(0, s.w ?? 0) * (s.r ?? 0))),
  };
}
/** "12 workouts · 46.5 sets · 8,400 kg" */
const line = (filter) => { const { count, sets, kg } = found(filter); return `${many(count, 'workout')} · ${many(sets, 'set')} · ${whole(kg)} kg`; };

const monthStart = (back) => { const [y, m] = phoneToday().split('-').map(Number); const d = new Date(y, m - 1 - back, 1, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
/** The bars of a time, the running one last. averaged: full, and not before the first workout. */
function barsOf(time) {
  const first = W(WEEKS);
  if (time === '4w' || time === '3m' || (time === 'all' && first >= W(12))) {
    const from = { '4w': 3, '3m': 12, all: WEEKS }[time];
    return Array.from({ length: from + 1 }, (_, i) => from - i).map((n) => ({ unit: 'week', from: W(n), to: sunday(n), averaged: n > 0 && n <= WEEKS }));
  }
  const from = { '6m': 5, '12m': 11 }[time];
  return Array.from({ length: from + 1 }, (_, i) => from - i)
    .map((n) => ({ unit: 'month', from: monthStart(n), to: addDays(monthStart(n - 1), -1), averaged: n > 0 && monthStart(n) >= `${first.slice(0, 7)}-01` }));
}
const rangeOf = (time) => { const bars = barsOf(time); return { from: bars[0].from, to: bars.at(-1).to }; };
/** The average of the full bars, null with fewer than 2. */
function average(time, filter, value) {
  const full = barsOf(time).filter((b) => b.averaged);
  return full.length < 2 ? null : sum(full, (b) => value(found({ ...filter, from: b.from, to: b.to }))) / full.length;
}
/** The weeks that are averaged for the muscles. */
const fullWeeks = (time) => Array.from({ length: WEEKS }, (_, i) => i + 1).filter((n) => W(n) >= rangeOf(time).from);
const setsOfMuscle = (muscle, filter) => found({ ...filter, muscles: [muscle] }).sets;
const perWeek = (time, filter, muscle) => { const weeks = fullWeeks(time); return setsOfMuscle(muscle, { ...filter, from: W(Math.max(...weeks)), to: sunday(1) }) / weeks.length; };

/** Exercise, day and set of every record: compared with all earlier sets, none in the first workout. */
function records(time, filter) {
  const list = [], { from, to } = rangeOf(time), e1rm = (s) => s.w * (1 + s.r / 30);
  const shown = new Set(found({ ...filter, from, to }).parts.map((p) => `${p.workout.id} ${p.ex}`));
  for (const ex of Object.keys(WORKS)) {
    const before = [];
    for (const { workout, sets } of found({ exercises: [ex] }).parts.sort((a, b) => a.workout.date.localeCompare(b.workout.date))) {
      if (ex === PLANK) continue; // none for time
      const better = sets.filter((s) => before.length > 0 && (s.w > Math.max(...before.map((b) => b.w)) || e1rm(s) > Math.max(...before.map(e1rm)) + 0.01
        || (before.some((b) => b.w === s.w) && s.r > Math.max(...before.filter((b) => b.w === s.w).map((b) => b.r)))));
      before.push(...sets);
      if (better.length && shown.has(`${workout.id} ${ex}`)) list.push({ ex, date: workout.date, set: better.sort((a, b) => e1rm(b) - e1rm(a))[0] });
    }
  }
  return list.sort((a, b) => b.date.localeCompare(a.date));
}
/** The five exercises with the most workouts, then by name, each with the best value of every bar that has one. */
function strength(time, filter) {
  const all = found({ ...filter, ...rangeOf(time) }).parts;
  const done = (ex) => all.filter((p) => p.ex === ex).length;
  const value = (s) => (s.s ? s.s : s.w * (1 + s.r / 30));
  return [...new Set(all.map((p) => p.ex))].sort((a, b) => done(b) - done(a) || NAMES[a].localeCompare(NAMES[b])).slice(0, 5).map((ex) => {
    let points = barsOf(time).map((bar, i, bars) => ({ bar, running: i === bars.length - 1, sets: all.filter((p) => p.ex === ex && p.workout.date >= bar.from && p.workout.date <= bar.to).flatMap((p) => p.sets) }))
      .filter((p) => p.sets.length > 0).map((p) => ({ ...p, value: Math.max(...p.sets.map(value)) }));
    if (points.length > 1 && points.at(-1).running && points.at(-1).value < points.at(-2).value) points = points.slice(0, -1);
    return { ex, points, last: points.at(-1).value, change: points.at(-1).value - points[0].value, since: points[0].bar.from };
  });
}
const kilos = (n) => `${one(n)} kg`;

/** The large number of every section and the line below it, at rest. */
function expected(time, filter = {}) {
  const at = found({ ...filter, ...rangeOf(time) }), { unit } = barsOf(time)[0];
  const workouts = average(time, filter, (f) => f.count), kg = average(time, filter, (f) => f.kg);
  const [top] = strength(time, filter);
  const most = MUSCLES.map((m) => [m, setsOfMuscle(m, { ...filter, ...rangeOf(time) })]).sort((a, b) => b[1] - a[1])[0][0];
  const sets = average(time, filter, (f) => sum(f.parts, (p) => shareOf({ muscles: [most] }, p.ex) * p.sets.length));
  const list = records(time, filter);
  return {
    workouts: [many(at.count, 'workout'), `${one(workouts)} a ${unit} on average`],
    volume: [`${whole(at.kg)} kg`, `${whole(kg)} kg a ${unit} on average`],
    strength: [kilos(top.last), unit === 'week' && top.change > 0 ? `+${kilos(top.change)} since ${dayOf(top.since).replace(/ \d+$/, '')}` : null],
    records: [list.length ? many(list.length, 'record') : null, null],
    muscles: [`${MUSCLES.filter((m) => perWeek(time, filter, m) >= SETS_MIN - 1e-9).length} of 11 muscles`, `with ${SETS_MIN} or more sets a week`],
    'muscle-time': [`${one(sets)} sets a ${unit}`, null],
  };
}

// ---- Reading Progress ----

const id = (section, part) => `progress-${section}-${part}`;
const read = (name) => (list) => { const text = textOf(name)(list); return text === undefined ? undefined : plainText(text); };

/** Goes down the page once and returns every text of a section, and the rows of the muscles in their order. */
async function readAll() {
  const texts = {}, muscles = [];
  await walk((list) => {
    for (const n of [...list].sort((a, b) => a.y - b.y)) {
      if (!n.id.startsWith('progress-')) continue;
      const now = read(n.id)(list);
      // At the edge of the screen a part can be missing: the longest text counts.
      if ((texts[n.id] ?? '').length < (now ?? '').length) texts[n.id] = now;
      const muscle = MUSCLES.find((m) => n.id === id('muscles', `plot-${m}`));
      if (muscle && !muscles.some((m) => m[0] === muscle)) muscles.push([muscle, n.desc]);
    }
  });
  return { texts, muscles };
}
async function sectionsAre(time, filter, ...only) {
  const { texts, muscles } = await readAll();
  const wrong = [];
  for (const [section, [number, detail]] of Object.entries(expected(time, filter))) {
    if (only.length && !only.includes(section)) continue;
    const now = [texts[id(section, 'number')], texts[id(section, 'detail')]];
    if (number && now[0] !== plainText(number)) wrong.push(`${section}: "${now[0]}", expected "${number}"`);
    if (number && detail && now[1] !== plainText(detail)) wrong.push(`${section}, below the number: "${now[1]}", expected "${detail}"`);
  }
  assert.deepEqual(wrong, [], `Progress with ${time} and ${JSON.stringify(filter)}`);
  return { texts, muscles };
}
/** "3.5 sets a week", and where that is in the range. Also "1 set a week". */
function muscleSpoken(muscle, sets) {
  const where = sets < SETS_MIN ? `${one(SETS_MIN - sets)} below your range` : sets > SETS_MAX ? `${one(sets - SETS_MAX)} above your range` : 'in your range';
  return new RegExp(`^${cap(muscle)}, ${one(sets).replace('.', '\\.')} sets? a week, ${where.replace('.', '\\.')}`);
}

async function openProgress() {
  await startApp();
  await openTab('Progress');
  await until('the time chips and the first number', (list) => byId('time-3m')(list) && byId(id('workouts', 'number'))(list));
}
const isOn = (name) => (list) => { const n = byId(name)(list); return Boolean(n && (n.checked || n.selected)); };
async function chooseTime(key) {
  await toTop();
  tap(await reveal(`time ${key}`, byId(`time-${key}`), (list) => list.find((n) => n.id.startsWith('time-'))));
  await until(`time ${key} is chosen`, isOn(`time-${key}`));
}

/** The plot with the texts above it, completely in view. */
const plot = (section) => (list) => {
  const at = byId(id(section, 'plot'))(list);
  return at && byId(id(section, 'number'))(list) && at.y2 < byBar(list) && dp(at.height) > 140 ? at : undefined;
};
const byBar = (list) => tab('History')(list)?.y1 ?? screenSize().height;
/** The Monday in "Week of 14 Dec 2026", this week's for "This week so far", and null at rest. */
function weekIn(text) {
  if (/This week so far/.test(text ?? '')) return W(0);
  const day = text?.match(/Week of (\d+ \w+ \d+)/)?.[1];
  return day ? Array.from({ length: 60 }, (_, n) => W(n)).find((monday) => dayOf(monday) === day) ?? assert.fail(`"${text}" is no Monday`) : null;
}
const both = (section) => (list) => ({ number: read(id(section, 'number'))(list), detail: read(id(section, 'detail'))(list) });
/** The week that is chosen or read now, after checking that the number belongs to it. */
function weekShown(section, list, filter = {}) {
  const now = both(section)(list), week = weekIn(now.detail);
  if (!week) return null;
  const at = found({ ...filter, from: week, to: addDays(week, 6) });
  assert.equal(now.number, plainText(section === 'volume' ? `${whole(at.kg)} kg` : many(at.count, 'workout')), `${section}, ${now.detail}`);
  return week;
}
/** Taps until the week n weeks ago is chosen. Every wrong bar on the way is checked too. Returns the place of the tap. */
async function pickWeek(section, n, bars, filter = {}) {
  let part = 1 - (n + 0.5) / (bars + 1);
  for (let i = 0; i < 6; i++) {
    const at = await reveal(`the chart of ${section}`, plot(section));
    const was = weekShown(section, await view(), filter);
    const place = { x: Math.round(at.x1 + at.width * part), y: Math.round(at.y1 + at.height * 0.7) };
    tap(place);
    const now = await until('another bar after the tap', (list) => { const shown = weekShown(section, list, filter); return shown !== was && { shown }; });
    if (now.shown === W(n)) return place;
    const week = now.shown ?? was; // at rest: the tap was on the bar that was chosen before
    part += Math.round((new Date(W(n)) - new Date(week)) / (7 * 86_400_000)) / (bars + 1);
  }
  throw new Error(`the bar of ${W(n)} can't be chosen in ${section}`);
}
/** Opens what is behind a number, compares the line with what was counted, and goes back. */
async function opens(what, tapOn, filter) {
  const before = await reveal(what, tapOn);
  tap(before);
  await until(`the page "Workouts" from ${what}`, (list) => title('Workouts')(list) && byId('result-line')(list));
  let now;
  await until('', (list) => { now = read('result-line')(list); return now === plainText(line(filter)); }, 6000)
    .catch(() => assert.fail(`${what} opens "${now}", expected "${line(filter)}"`));
  assert.equal(byId('gear')(await view()), undefined, 'the page "Workouts" has no gear');
  await goBack();
  const after = await until('Progress again, at the same place', (list) => tab('Progress')(list) && title('Progress')(list) && tapOn(list));
  assert.ok(Math.abs(after.y - before.y) < 4, `after ${what} and Back the page is ${after.y - before.y} px away`);
}

// ---- V.20 ----

check('V.20 a: four tabs in this order, and the gear of each', async () => {
  prepare(fill);
  await startApp();
  const list = await until('the first tab', (l) => byId('gear')(l) && tab('History')(l) && l);
  const places = TABS.map((name) => tab(name)(list));
  assert.ok(places.every((n, i) => i === 0 || n.x > places[i - 1].x), 'Workout, History, Progress, Exercises from left to right');
  const bar = list.filter((n) => n.clickable && n.y > screenSize().height * 0.85 && n.y1 <= places[0].y && n.y2 >= places[0].y && n.width < screenSize().width * 0.5);
  assert.equal(bar.length, 4, `the tab bar has ${bar.map((n) => n.desc || n.text)}`);
  for (const name of TABS) {
    await openTab(name);
    if (name === 'Exercises') scroll(0.3);
    const before = await view(), gear = byId('gear')(before);
    assert.equal(gear?.desc, 'Settings', `the gear of ${name}`);
    assert.ok(Math.min(dp(gear.width), dp(gear.height)) >= 47.5, `the gear of ${name}: ${dp(gear.width)} x ${dp(gear.height)}`);
    const firstRow = rows(before)[0]?.name;
    await openTab('Settings');
    assert.equal(byId('gear')(await view()), undefined, 'no gear in the settings');
    await goBack();
    const after = await until(`${name} again`, (l) => tab('History')(l) && title(name)(l) && byId('gear')(l) && l);
    if (name === 'Exercises') assert.equal(rows(after)[0]?.name, firstRow, 'the same place in the list');
  }
  await openTab('History');
  await showCalendar();
  await openTab('Settings');
  await goBack();
  await until('still the calendar', byId('month-title'));
});

check('V.20 b: the same with an open workout, and no gear on other pages', async () => {
  prepare((db) => { fill(db); db.workout(openWorkout); });
  await startApp();
  const first = await until('"Continue"', (l) => button('Continue')(l) && l);
  assert.ok(first.some((n) => n.desc.startsWith('Workout, a workout is open')), 'the tab says that a workout is open');
  for (const name of TABS) {
    await openTab(name);
    await openTab('Settings');
    await goBack();
    await until(`${name} again`, (l) => tab('History')(l) && title(name)(l));
  }
  const without = async (path, sign) => { openLink(path); await until(path, (l) => sign(l) && l); assert.equal(byId('gear')(await view()), undefined, `a gear on ${path}`); };
  await without('workout/open', field('Workout name'));
  await without('workout/p1', byId('workout-edit'));
  await without(`exercise/${BENCH}`, button('Edit'));
  await without('recently-deleted', label(/^Deleted /));
  await without('workouts', title('Workouts'));
});

// ---- V.21 ----

const setting = (key) => rowsOnDisk('SELECT value FROM settings WHERE key = ?', key)[0]?.value;
const storedIs = (key, value) => poll(`${key} is stored as ${value}`, () => { const now = setting(key); return now === value || (typeof value === 'number' && Math.abs(Number(now) - value) < 1e-6); }, 6000);

check('V.21 a: every row changes its value, the line follows, and all is there after a restart', async () => {
  prepare();
  await openSettings();
  const show = async (values) => { for (const [row, ...texts] of values) await settingShows(row, ...texts); };
  const atFirst = [
    ['set-mode', 'Mode', 'System default'], ['set-theme', 'Color theme', 'Navy'], ['set-unit', 'Unit', 'Kilograms (kg)'],
    ['set-goal', 'Weekly goal', '3 workouts a week'], ['set-step', 'Weight step', '2.5 kg'], ['set-sets', 'Sets per muscle and week', '10 to 20'],
  ];
  await show(atFirst);
  const order = [];
  await walk((list) => { for (const n of [...list].sort((a, b) => a.y - b.y)) if (/^(set-\w+|backup-save|auto-backup|backup-restore|trash-row|expiry-notice)$/.test(n.id) && !order.includes(n.id)) order.push(n.id); });
  assert.deepEqual(order, [...atFirst.map(([row]) => row), 'backup-save', 'auto-backup', 'backup-restore', 'trash-row'], 'the rows; the reminder is only on an iPhone');
  await toTop();
  await choose('unit-', 'lb');
  await settingShows('set-step', 'Weight step', '5 lb'); // it changes with the unit
  await choose('goal-', '5');
  await choose('step-', '2');
  await saveSets('8', '16');
  await choose('theme-', 'ocean');
  await choose('mode-', 'dark');
  const changed = [
    ['set-mode', 'Mode', 'Dark'], ['set-theme', 'Color theme', 'Ocean'], ['set-unit', 'Unit', 'Pounds (lb)'],
    ['set-goal', 'Weekly goal', '5 workouts a week'], ['set-step', 'Weight step', '10 lb'], ['set-sets', 'Sets per muscle and week', '8 to 16'],
  ];
  await show(changed);
  await openSettings(); // closes the app completely
  await show(changed);
  for (const [key, value] of [['theme_mode', 'dark'], ['color_theme', 'ocean'], ['unit', 'lb'], ['weekly_goal', 5], ['step_kg', 4.5359237], ['sets_min', 8], ['sets_max', 16]]) await storedIs(key, value);
});

check('V.21 b: 1 workout a week, and a closed sheet changes nothing', async () => {
  prepare();
  await openSettings();
  await choose('goal-', '1');
  await settingShows('set-goal', 'Weekly goal', '1 workout a week');
  await openSheet('set-sets');
  await typeInto('sets-min', '7');
  await hideKeyboard();
  await goBack(); // closes the sheet only
  await settingShows('set-sets', 'Sets per muscle and week', '10 to 20');
  assert.equal(setting('sets_min') ?? '10', '10');
  for (const prefix of ['unit-', 'step-', 'mode-']) assert.equal((await chosen(prefix)).length, 1, prefix);
});

check('V.21 c: backup, restore, recently deleted and version', async () => {
  prepare(fill);
  const count = known().length;
  await openSettings();
  await shows('backup-status', 'No backup yet');
  await shows('backup-text', `${count} workouts are not in a backup yet`);
  const { text } = await saveBackup('Yes');
  await shows('backup-status', 'Last backup today');
  await restore(pushDownload('sd-check-v2.json', text), /Everything was already there/);
  await settingShows('trash-row', 'Recently deleted', '1 workout');
  const installed = adb('shell', 'dumpsys', 'package', PKG).match(/versionName=(\S+)/)[1];
  const version = await reveal('the version', label(new RegExp(`(^|\\D)${installed.replaceAll('.', '\\.')}$`)));
  assert.equal(version.clickable, false, 'the version is no button');
  await tapId('trash-row');
  await until('the deleted workout', byId('restore-gone'));
  await goBack();
  await until('the settings again', byId('trash-row'));
});

// ---- V.22 ----

const light = (color) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** Header, page and tab bar have the color of the page, and the clock can be read on it. */
async function pageIs(shade, theme = 'navy') {
  const color = THEMES[theme][shade].background.toUpperCase();
  const list = await until('a tab', (l) => byId('gear')(l) && tab('History')(l) && l);
  const gear = byId('gear')(list), width = screenSize().width;
  const top = { x1: 0, x2: width, y1: 2, y2: Math.max(40, Math.round(gear.y1 * 0.9)) };
  await hasColor(`the status bar, ${shade}`, top, color, 0.6);
  await hasColor(`the header, ${shade}`, { x1: Math.round(width * 0.4), x2: gear.x1 - 4, y1: gear.y1, y2: gear.y2 }, color, 0.9);
  await hasColor(`the tab bar, ${shade}`, { ...tab('Exercises')(list) }, color, 0.5);
  const at = pixels();
  let readable = 0, all = 0;
  for (let y = top.y1; y < top.y2; y += 2) for (let x = 0; x < width * 0.35; x += 2) { all++; if (contrast(at(x, y), color) > 4) readable++; }
  assert.ok(readable / all > 0.003, `the clock can't be read on the status bar in ${shade}: ${(100 * readable / all).toFixed(2)} % stands out`);
}
/** The question of the phone when a workout is deleted: light or dark. */
async function dialogIs(shade) {
  openLink('workout/p1');
  await until('the workout', byId('workout-edit'));
  await workoutMenu('Delete workout');
  const question = await until('the question', label(/Delete workout\?/));
  const at = pixels(), seen = [];
  for (let x = question.x1; x < question.x2; x += 3) seen.push(light(at(x, question.y1 + 1)));
  seen.sort((a, b) => a - b);
  const middle = seen[seen.length >> 1];
  assert.ok(shade === 'dark' ? middle < 0.2 : middle > 0.6, `the question is not ${shade}: ${middle.toFixed(2)}`);
  await goBack();
  await until('the workout again', byId('workout-edit'));
  await goBack();
}

for (const [phone, value, app] of [['light', 'no', 'dark'], ['dark', 'yes', 'light']]) {
  check(`V.22 a: phone ${phone} and app ${app}`, async (t) => {
    try {
      night(value);
      prepare(fill);
      await startApp();
      await pageIs(phone); // "System default" at first
      await openTab('Settings');
      await choose('mode-', app);
      await toTabs();
      await pageIs(app);
      await startApp();
      await pageIs(app); // also after a restart
      await dialogIs(app);
      await startApp();
      await openTab('Exercises');
      tap(await until('the search', field('Search')));
      await waitForKeyboard();
      await until('the keyboard stands still', (l) => l);
      shot(`keyboard-app-${app}`);
      // The keyboard is another app on Android, and may follow only the phone: told here, not failed.
      const at = pixels(), { width, height } = screenSize(), seen = [];
      for (let y = height * 0.72; y < height * 0.9; y += 12) for (let x = 6; x < width; x += 12) seen.push(light(at(Math.round(x), Math.round(y))));
      const middle = seen.sort((a, b) => a - b)[seen.length >> 1];
      t.diagnostic(`the keyboard is ${middle < 0.3 ? 'dark' : 'light'} while the app is ${app} and the phone ${phone}`);
    } finally { night('no'); }
  });
}

check('V.22 b: "System default" follows the phone at once, and a stored theme stays', async () => {
  try {
    prepare((db) => { fill(db); db.setting('color_theme', 'steel'); db.setting('theme_mode', 'light'); });
    night('yes');
    await startApp();
    await pageIs('light', 'steel');
    await openTab('Settings');
    await settingShows('set-theme', 'Color theme', 'Steel and ember');
    await settingShows('set-mode', 'Mode', 'Light');
    await choose('mode-', 'system');
    await toTabs();
    await pageIs('dark', 'steel');
    night('no');
    await pageIs('light', 'steel');
  } finally { night('no'); }
});

check('V.22 c: an unknown mode is "System default"', async () => {
  prepare((db) => db.setting('theme_mode', 'nonsense'));
  await openSettings();
  await settingShows('set-mode', 'Mode', 'System default');
  assert.deepEqual(await chosen('mode-'), ['system']);
});

// ---- V.23 ----

const fab = button('New exercise');
const overlap = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

check('V.23 a: "New exercise" goes away, comes back and opens the form', async () => {
  prepare();
  await startApp();
  await openTab('Exercises');
  const at = await until('the floating button', fab);
  assert.ok(dp(at.height) >= 55.5, `${dp(at.height)} dp high`);
  assert.ok(at.x2 > screenSize().width * 0.9 && at.x1 > 0, 'at the right edge');
  scroll(0.3);
  await until('it goes away on the way down', (l) => rows(l).length > 0 && !fab(l));
  scroll(-0.1);
  await until('it comes back on the way up', fab);
  tap(await until('the search', field('Search')));
  await waitForKeyboard();
  await until('it is not there above the keyboard', (l) => field('Search')(l) && !fab(l));
  await hideKeyboard();
  await typeInto('Search', 'curl'); // a short list, that can't scroll
  await hideKeyboard();
  await until('it is there with a short list', fab);
  tap(fab(await view()));
  await until('the form', field('Name'));
});

check('V.23 b: the last row is free of it', async () => {
  prepare();
  const [{ name: last }] = rowsOnDisk('SELECT name FROM exercises ORDER BY name COLLATE NOCASE DESC LIMIT 1');
  await startApp();
  await openTab('Exercises');
  const { width, height } = screenSize();
  const flick = [width * 0.4, height * 0.75, width * 0.4, height * 0.25, 130].map((n) => String(Math.round(n)));
  for (let i = 0; i < 8; i++) { for (let j = 0; j < 3; j++) adb('shell', 'input', 'swipe', ...flick); if (rows(await view()).some((r) => r.name === last)) break; }
  for (let i = 0; i < 2; i++) adb('shell', 'input', 'swipe', ...flick);
  const list = await until('the button is back at the end of the list', (l) => fab(l) && rows(l).some((r) => r.name === last) && l);
  const row = rows(list).find((r) => r.name === last);
  const box = list.find((n) => n.clickable && n.width > width * 0.6 && dp(n.height) < 120 && n.y1 <= row.y && n.y2 >= row.y);
  assert.ok(box && !overlap(box, fab(list)), `the button lies on the row "${last}"`);
  tap(row);
  await until(`"${last}"`, (l) => button('Edit')(l) && label(nameIn(last))(l));
});

check('V.23 c: no other screen has one, and the Undo bar does not cover it', async () => {
  prepare(fill);
  await startApp();
  const wrong = [];
  const look = async (where) => {
    const { width, height } = screenSize();
    // Something to tap that stands free at the bottom right, above the tab bar.
    const list = await view(), edge = byBar(list);
    wrong.push(...list.filter((n) => n.clickable && !n.input && (/fab|new-exercise/i.test(n.id) || (n.x1 > width * 0.5 && n.x2 > width * 0.9 && n.y2 > edge - height * 0.04 && n.y2 <= edge && dp(n.height) >= 54 && dp(n.height) <= 60)))
      .map((n) => `${where}: ${n.id} ${n.desc || n.text}`));
  };
  for (const name of ['Workout', 'Progress', 'Settings', 'History']) { await openTab(name); await look(name); }
  assert.deepEqual(wrong, []);
  await swipeCard('p0', 0.7);
  await until('the Undo bar', byId('undo'));
  tap(await until('the tab', tab('Exercises')));
  const list = await until('both', (l) => byId('undo-bar')(l) && fab(l) && l, 6000);
  assert.ok(!overlap(byId('undo-bar')(list), fab(list)), 'the bar and the button cover each other');
  shot('undo-and-button');
});

// ---- V.24 ----

check('V.24 a: seven sections with the numbers of 3 months', async () => {
  prepare((db) => { fill(db); db.workout(openWorkout); });
  await openProgress();
  assert.ok(isOn('time-3m')(await view()), '"3 months" is chosen at first');
  const { texts, muscles } = await sectionsAre('3m', {});
  assert.equal(texts[id('workouts', 'note')], `${WEEKS + 1} weeks in a row with 1 workout`);
  // The order of the sections is the order in which the ids were seen first.
  const seen = [...new Set(Object.keys(texts).map((k) => k.match(/^progress-(workouts|volume|strength|records|muscles|muscle-time|changes)\b/)?.[1]).filter(Boolean))];
  assert.deepEqual(seen, ['workouts', 'volume', 'strength', 'records', 'muscles', 'muscle-time', 'changes']);

  const perMuscle = MUSCLES.map((m) => [m, perWeek('3m', {}, m)]).sort((a, b) => a[1] - b[1]);
  assert.deepEqual(muscles.map(([m]) => m), perMuscle.map(([m]) => m), 'the muscles, fewest sets first');
  muscles.forEach(([m, spoken], i) => assert.match(spoken, muscleSpoken(m, perMuscle[i][1])));

  for (const { ex, last, change, points, since } of strength('3m', {})) {
    const row = texts[id('strength', ex)];
    assert.ok(row?.includes(NAMES[ex]), `strength has no row for ${NAMES[ex]}: ${Object.keys(texts)}`);
    if (ex === PLANK) assert.match(row, /0:45/);
    else assert.ok(row.includes(kilos(last)), `${NAMES[ex]}: "${row}", expected ${kilos(last)}`);
    if (points.length > 1 && change > 0) assert.ok(row.includes(`+${kilos(change)} since ${dayOf(since).replace(/ \d+$/, '')}`), `${NAMES[ex]}: "${row}"`);
  }
  const rowsOfRecords = Object.values(texts).filter((text) => /kg × \d/.test(text) && text.includes('Bench press'));
  for (const { set } of records('3m', {})) assert.ok(rowsOfRecords.some((text) => text.includes(`${set.w} kg × ${set.r}`)), `no record ${set.w} kg × ${set.r} in ${rowsOfRecords}`);

  const weeks4 = (muscle, last) => setsOfMuscle(muscle, { from: W(last), to: sunday(last - 3) }) / 4;
  for (const muscle of MUSCLES) {
    const [before, now] = [weeks4(muscle, 8), weeks4(muscle, 4)], row = texts[id('changes', `plot-${muscle}`)];
    if (Math.abs(now - before) < 1) { assert.equal(row, undefined, `${muscle} changed by ${now - before} only`); continue; }
    assert.ok(row, `"What changed" has no row for ${muscle}`);
    assert.match(row, new RegExp(`${cap(muscle)}.*${now > before ? '\\+' : '[-−–]'}${one(Math.abs(now - before)).replace('.', '\\.')}( |$)`));
    assert.ok(row.includes(before === 0 ? 'new' : `${one(before)} to ${one(now)} sets a week`), `${muscle}: "${row}"`);
  }
});

for (const time of ['4w', '6m', 'all']) {
  check(`V.24 b: the numbers of the time ${time}`, async () => {
    prepare(fill);
    await openProgress();
    await chooseTime(time);
    await sectionsAre(time, {});
  });
}

const FILTERS = {
  muscle: [{ muscles: ['triceps'] }, 'Muscle: Triceps'],
  routine: [{ routines: ['legs'] }, 'Routine: Legs'],
  exercise: [{ exercises: [BENCH] }, 'Exercise: Bench press'],
};
for (const [key, [filter, spoken]] of Object.entries(FILTERS)) {
  check(`V.24 c: the filter ${key} changes the numbers`, async () => {
    prepare(fill);
    await openProgress();
    await setFilter(key, ...Object.values(filter)[0]);
    assert.ok((await until('the chip', byId(`filter-${key}`))).desc.startsWith(spoken), `the chip says "${byId(`filter-${key}`)(await view())?.desc}"`);
    const { texts, muscles } = await sectionsAre('3m', filter, 'workouts', 'volume', 'strength', 'records');
    assert.equal(texts[id('workouts', 'note')], undefined, 'no goal with a filter');
    if (key === 'muscle') {
      assert.deepEqual(muscles.map(([m]) => m), ['triceps'], 'only the muscle of the filter');
      assert.match(muscles[0][1], muscleSpoken('triceps', perWeek('3m', {}, 'triceps')));
    } else assert.ok(muscles.every(([, text]) => !/your range/.test(text)), 'no range with this filter');
    await toTop();
    await clearFilters();
    await until('the number of all workouts', (list) => read(id('workouts', 'number'))(list) === expected('3m').workouts[0]);
  });
}

check('V.24 d: two filters together; after a restart the time is there and the filters are not', async () => {
  prepare(fill);
  await openProgress();
  await chooseTime('4w');
  await setFilter('muscle', 'triceps', 'quads');
  await setFilter('routine', 'push');
  await sectionsAre('4w', { muscles: ['triceps', 'quads'], routines: ['push'] }, 'workouts', 'volume', 'records');
  await openProgress();
  const list = await view();
  assert.ok(isOn('time-4w')(list), '"4 weeks" is still chosen');
  assert.ok(unfiltered(list), 'the filters are forgotten');
  assert.equal(read(id('workouts', 'number'))(list), expected('4w').workouts[0]);
});

// ---- V.25 ----

const finger = (action, x, y) => adb('shell', 'input', 'motionevent', action, String(Math.round(x)), String(Math.round(y)));

check('V.25 a: a tap chooses, a second tap lets go, and the choice outlives a change of time', async () => {
  prepare(fill);
  await openProgress();
  for (const section of ['workouts', 'volume']) {
    const rest = expected('3m')[section].map(plainText);
    const atRest = (list) => { const now = both(section)(list); return now.number === rest[0] && now.detail === rest[1]; };
    const place = await pickWeek(section, 3, 13); // 2 workouts in this week
    tap(place);
    await until('at rest after the second tap', atRest);
    await pickWeek(section, 0, 13); // the running week, called "This week so far"
    await pickWeek(section, 2, 13);
  }
  await chooseTime('4w');
  await reveal('the chart', plot('workouts'));
  assert.equal(weekShown('workouts', await view()), W(2), 'the week is still chosen with 4 weeks');
});

check('V.25 b: a moving finger reads without choosing', async () => {
  prepare(fill);
  await openProgress();
  const rest = expected('3m').volume.map(plainText);
  const move = async (from, to) => {
    const at = await reveal('the chart', plot('volume')), y = at.y1 + at.height * 0.6, x = (part) => at.x1 + at.width * part;
    const seen = [];
    finger('DOWN', x(from), y);
    try {
      for (let i = 1; i <= 4; i++) finger('MOVE', x(from + ((to - from) * i) / 12), y);
      for (const part of [0.5, 1]) {
        finger('MOVE', x(from + (to - from) * part), y);
        seen.push(await until('the week below the finger', (list) => { const week = weekShown('volume', list); return week !== seen[0] && week; }));
      }
    } finally { finger('UP', x(to), y); }
    return seen;
  };
  const [first, second] = await move(0.95, 0.5);
  assert.ok(first > second, 'from right to left the weeks get older');
  await until('as before, nothing is chosen', (list) => both('volume')(list).number === rest[0] && both('volume')(list).detail === rest[1]);
  await pickWeek('volume', 2, 13);
  await move(0.9, 0.4);
  await until('the chosen week is back', (list) => weekShown('volume', list) === W(2));
});

check('V.25 c: the page scrolls when a finger starts on a chart', async () => {
  prepare(fill);
  await openProgress();
  const at = await reveal('the chart', plot('volume'));
  const up = screenSize().height * 0.25;
  adb('shell', 'input', 'swipe', ...[at.x, at.y, at.x, at.y - up, 600].map((n) => String(Math.round(n))));
  await until('the chart moved up with the finger', (list) => { const now = byId(id('volume', 'plot'))(list); return list.length > 5 && (!now || now.y2 < at.y2 - up * 0.6); });
  await toTop();
  await reveal('the chart', plot('volume'));
  assert.equal(both('volume')(await view()).number, plainText(expected('3m').volume[0]), 'nothing was chosen');
});

// ---- V.26 ----

const see = (section) => byId(id(section, 'see'));

check('V.26 a: the workouts behind a bar, a total and an exercise', async () => {
  prepare(fill);
  await openProgress();
  const all = rangeOf('3m');
  await opens('"See workouts" of all weeks', see('workouts'), all);
  await pickWeek('workouts', 3, 13);
  await opens('"See workouts" of one week', see('workouts'), { from: W(3), to: sunday(3) });
  await reveal('the chart', plot('workouts'));
  assert.equal(weekShown('workouts', await view()), W(3), 'the bar is still chosen');
  await opens('"See workouts" of the volume', see('volume'), all);
  await opens('"See workouts" of an exercise', see('strength'), { ...all, exercises: [strength('3m', {})[0].ex] });
  await openTab('History');
  const list = await until('the history', (l) => byId('filter-time')(l) && l);
  assert.ok(unfiltered(list), 'the tab History has no filter');
  assert.equal(byId('result-line')(list), undefined);
});

check('V.26 b: the workouts behind a muscle and a change', async () => {
  prepare(fill);
  await openProgress();
  // From the last muscle to the next section: there "See workouts" would be.
  await reveal('the last muscle', byId(id('muscles', 'plot-shoulders')));
  scroll(0.2);
  const end = await until('the next section', (l) => byId(id('muscle-time', 'number'))(l) && l);
  assert.equal(see('muscles')(end), undefined, 'nothing to open while no muscle is chosen');
  await tapId(id('muscles', 'plot-chest'));
  const sets = perWeek('3m', {}, 'chest');
  await shows(id('muscles', 'number'), new RegExp(`^${one(sets).replace('.', '\\.')}\\s+sets a week$`));
  await shows(id('muscles', 'detail'), /Chest.*in your range/);
  await opens('"See workouts" of a muscle', see('muscles'), { from: W(WEEKS), to: sunday(1), muscles: ['chest'] });
  const most = MUSCLES.map((m) => [m, setsOfMuscle(m, rangeOf('3m'))]).sort((a, b) => b[1] - a[1])[0][0];
  await opens('"See workouts" of one muscle over time', see('muscle-time'), { ...rangeOf('3m'), muscles: [most] });
  const last4 = { from: W(4), to: sunday(1), muscles: ['back'] };
  assert.equal(found(last4).sets, 4 * 1.5, 'the known workouts');
  await opens('a row of "What changed"', byId(id('changes', 'plot-back')), last4);
});

check('V.26 c: with a filter of the tab, and the filter is still there after Back', async () => {
  prepare(fill);
  await openProgress();
  await setFilter('muscle', 'triceps');
  await opens('"See workouts" of the volume', see('volume'), { ...rangeOf('3m'), muscles: ['triceps'] });
  await toTop();
  assert.ok((await until('the chip', byId('filter-muscle'))).desc.startsWith('Muscle: Triceps'));
  await tapId(id('workouts', 'see'));
  const list = await until('the page "Workouts"', (l) => title('Workouts')(l) && byId('filter-muscle')(l) && l);
  assert.ok(byId('filter-muscle')(list).desc.startsWith('Muscle: Triceps'), 'the chips say what is behind the number');
  await removeFilter('muscle');
  await until('without the muscle', (l) => read('result-line')(l) === plainText(line(rangeOf('3m'))));
});

// ---- V.27 ----

const lineIs = async (filter) => {
  let now;
  await until('', (list) => { now = read('result-line')(list); return now === plainText(line(filter)); }, 6000)
    .catch(() => assert.fail(`the line says "${now}", expected "${line(filter)}" for ${JSON.stringify(filter)}`));
};
const noLine = () => until('no line without a filter', (list) => unfiltered(list) && !byId('result-line')(list));

check('V.27 a: time, muscle, routine and exercise, alone and together', async () => {
  prepare(fill);
  await openHistory();
  await noLine();
  const from = W(3);
  await setTime('4w');
  await lineIs({ from });
  await setFilter('muscle', 'triceps');
  await lineIs({ from, muscles: ['triceps'] });
  await removeFilter('time');
  await lineIs({ muscles: ['triceps'] });
  await cardShows('p0', '6 sets'); // the card counts the whole workout: 4 and 2
  await clearFilters();
  await noLine();
  await setFilter('routine', 'legs', 'none');
  await lineIs({ routines: ['legs', 'none'] });
  await setFilter('exercise', SQUAT);
  await lineIs({ routines: ['legs', 'none'], exercises: [SQUAT] });
});

check('V.27 b: together with a text, nothing found, and "Clear all"', async () => {
  prepare((db) => { fill(db); db.sql("UPDATE routines SET deleted_at = 5 WHERE id = 'legs'"); });
  await openHistory();
  await openSheet('filter-routine');
  assert.ok((await revealChoice('filter-routine-legs')).desc.startsWith('Legs (deleted)'), 'a deleted routine with workouts');
  await closeSheet('filter-routine');
  await openSheet('filter-muscle');
  assert.ok((await view()).some((n) => n.input), '11 muscles have a search field');
  await closeSheet('filter-muscle');
  await setFilter('muscle', 'shoulders', 'quads');
  await typeInto('Search', 'push');
  await lineIs({ muscles: ['shoulders', 'quads'], routines: ['push'] }); // only "Push" is called so
  await typeInto('Search', 'zzz');
  await hideKeyboard();
  const list = await until('nothing found', (l) => label(/^No workout found$/)(l) && label(/^Try other words or filters\.$/)(l) && l);
  assert.equal(list.some((n) => n.id.startsWith('history-') && n.id !== 'history-search'), false, 'no card');
  await press('Clear all');
  await noLine();
  await until('all, and the field is empty', (l) => byId('history-p0')(l) && field('Search')(l)?.text !== 'zzz');
});

check('V.27 c: delete and Undo in a filtered list, and the calendar shows all', async () => {
  prepare(fill);
  await openHistory();
  await setFilter('exercise', BENCH);
  await lineIs({ exercises: [BENCH] });
  await swipeCard('p0', 0.7);
  await until('the Undo bar', byId('undo'));
  await lineIs({ exercises: [BENCH], to: addDays(W(0), -1) });
  await tapId('undo');
  await lineIs({ exercises: [BENCH] });
  await showCalendar();
  await tapId('month-prev');
  const month = monthStart(1).slice(0, 7);
  await shows('month-count', many(known().filter((w) => w.date.startsWith(month)).length, 'workout'));
  const list = await view();
  assert.equal(list.some((n) => n.id.startsWith('filter-')) || Boolean(field('Search')(list)), false, 'no filter and no search in the calendar');
  await showList();
  await lineIs({ exercises: [BENCH] }); // still set
});

// ---- V.28 ----

check('V.28 a: no finished workout', async () => {
  prepare((db) => db.workout(openWorkout)); // an open one does not count
  await startApp();
  await openTab('Progress');
  const list = await until('the message', (l) => label(/^No workouts yet$/)(l) && label(/^Finish a workout and you see here how you are doing\.$/)(l) && l);
  assert.deepEqual(list.filter((n) => /^(time-|filter-|progress-(workouts|volume|strength))/.test(n.id)).map((n) => n.id), [], 'no chips and no sections');
});

const bench = (sets) => [{ ex: BENCH, sets: times(sets, { w: 60, r: 6 }) }];

check('V.28 b: one workout', async () => {
  prepare((db) => dated(db, { id: 'a', date: W(0), time: '08:00', exercises: bench(2) }));
  await openProgress();
  const { texts } = await readAll();
  assert.equal(texts[id('workouts', 'number')], '1 workout');
  assert.doesNotMatch(texts[id('workouts', 'detail')] ?? '', /average/, 'no average without 2 full weeks');
  assert.equal(texts[id('volume', 'number')], '720 kg');
  assert.match(texts[id('strength', 'number')], /^72 kg$/);
  assert.ok(Object.values(texts).some((text) => text.includes('Do it in one more week and you see a line here')), 'strength says what it needs');
  assert.match(texts[id('records', 'empty')] ?? '', /^No new record in this time$/);
  assert.match(texts[id('changes', 'empty')] ?? '', /^Shows after 8 full weeks$/);
  assert.ok(Object.entries(texts).some(([key, text]) => key.startsWith('progress-muscles') && text.includes('This week so far')), 'the running week, because there is no full one');
  await toTop();
  await setFilter('muscle', 'calves');
  await until('nothing found', (l) => label(/^Nothing found$/)(l) && label(/^No set matches these filters\.$/)(l) && byId('time-3m')(l));
  await press('Clear all');
  await until('everything is back', byId(id('workouts', 'number')));
});

check('V.28 c: three workouts without a weight', async () => {
  prepare((db) => [0, 1, 2].forEach((n) => dated(db, { id: `d${n}`, date: W(n), time: '08:00', exercises: [{ ex: DIP, sets: times(2, { r: 10 - n }) }] })));
  await openProgress();
  const { texts } = await readAll();
  assert.equal(texts[id('workouts', 'number')], '3 workouts');
  assert.equal(texts[id('workouts', 'detail')], '1 a week on average');
  assert.match(texts[id('volume', 'empty')] ?? '', /^These workouts have no weight to add up$/);
  assert.match(texts[id('strength', 'number')], /^10 reps$/);
  assert.match(texts[id('changes', 'empty')] ?? '', /^Shows after 8 full weeks$/);
});

check('V.28 d: every tab says what to do when it is empty', async () => {
  prepare();
  await startApp();
  await until('the first tab', (l) => byId('empty-workout')(l) && label(/^Ready for your first workout$/)(l) && button('Start empty workout')(l) && button('New routine')(l));
  assert.ok(!label(/^(Routines|Last workouts|This week)$/)(await view()), 'no empty parts on the first tab');
  shot('empty-workout');
  for (const name of ['History', 'Progress']) {
    await openTab(name);
    await until(`the message of ${name}`, (l) => byId(`empty-${name.toLowerCase()}`)(l) && label(/^No workouts yet$/)(l));
    assert.ok(!(await view()).some((n) => /^(time-|filter-|history-search)/.test(n.id)), `${name}: nothing to filter`);
    shot(`empty-${name.toLowerCase()}`);
    await press('Go to Workout');
    await until('the first tab again', byId('empty-workout'));
  }
  await openTab('Exercises');
  await typeInto('Search', 'zzz');
  await hideKeyboard();
  await until('nothing found', (l) => byId('empty-exercises')(l) && label(/^No exercise found$/)(l));
  shot('empty-exercises');
  await press('Show all');
  await until('all exercises', (l) => rows(l).length > 3 && !byId('empty-exercises')(l));
  await openTab('Workout');
  await press('Start empty workout');
  await until('the open workout', label(/^Add your first exercise$/));
  await goBack();
  await until('the first tab shows the open workout', (l) => button('Continue')(l) && !byId('empty-workout')(l));
});

// ---- V.29 ----

check('V.29 a: role, label and state for a screen reader', async () => {
  prepare(fill);
  await openProgress();
  const wrong = [];
  const is = (what, node, role, spoken) => {
    if (!node) wrong.push(`${what}: not there`);
    else if (!role.test(node.role) || !spoken.test(node.desc)) wrong.push(`${what}: ${node.role} "${node.desc}", expected ${role} ${spoken}`);
  };
  const top = await view();
  is('a time chip', byId('time-3m')(top), /RadioButton/, /^3 months$/);
  assert.ok(isOn('time-3m')(top) && !isOn('time-4w')(top), 'one time is checked');
  is('a filter chip', byId('filter-muscle')(top), /Button/, /^Muscle: all$/);
  await reveal('the chart', plot('workouts'));
  is('a chart', byId(id('workouts', 'plot'))(await view()), /SeekBar/, /^Workouts, 13 weeks/);
  await pickWeek('workouts', 3, 13);
  is('"See workouts"', see('workouts')(await view()), /Button/, new RegExp(`^See workouts, week of ${dayOf(W(3))}$`));
  const row = id('muscles', 'plot-chest');
  await tapId(row);
  is('a muscle', await until('the chosen muscle', (l) => byId(row)(l)?.selected && byId(row)(l)), /Button/, muscleSpoken('chest', perWeek('3m', {}, 'chest')));
  await toTop();
  await setFilter('muscle', 'chest', 'back');
  const set = await view();
  is('a set filter', byId('filter-muscle')(set), /Button/, /^Muscle: Chest, Back/);
  is('its cross', byId('filter-muscle-clear')(set), /Button/, /^Remove filter Muscle$/);
  await openSheet('filter-muscle');
  is('a choice of several', await revealChoice('filter-muscle-chest'), /CheckBox/, /^Chest/);
  await closeSheet('filter-muscle');
  await openTab('Settings');
  is('a row of the settings', byId('set-goal')(await view()), /Button/, /^Weekly goal, 1 workout a week$/);
  await openSheet('set-goal');
  is('a choice of one', await revealChoice('goal-1'), /RadioButton/, /./);
  await closeSheet('set-goal');
  assert.deepEqual(wrong, []);
});

/** The largest size of everything to tap that has a testID, at all places of a page: an edge can cut it off. */
async function sizes(where, low) {
  const size = new Map();
  await walk((list) => {
    for (const n of list) {
      if (n.clickable && n.id && !/^(button\d|day-)/.test(n.id)) size.set(n.id, [Math.max(size.get(n.id)?.[0] ?? 0, n.width), Math.max(size.get(n.id)?.[1] ?? 0, n.height)]);
    }
  }, 20);
  for (const [name, [w, h]] of size) {
    // Chips: 36 high and 48 to touch, but the larger area can't be read. The row of chips goes over the edge, so no width.
    const chip = /^(time|filter)-/.test(name);
    if (chip ? dp(h) < 35.5 : dp(h) < 47.5 || dp(w) < 47.5) low.push(`${where}: ${name} ${dp(w).toFixed(0)} x ${dp(h).toFixed(0)}`);
  }
  return size.size;
}

check('V.29 b: sizes at 360 x 640 with text at 130 %', async () => {
  await small(async () => {
    prepare(fill);
    const low = [];
    await openProgress();
    assert.ok(await sizes('Progress', low) > 15, 'too few things found to measure');
    await openTab('Settings');
    await sizes('Settings', low);
    await openTab('History');
    await setFilter('muscle', 'chest');
    await sizes('History', low);
    await openTab('Exercises');
    const at = await until('the floating button', fab);
    if (dp(at.height) < 55.5 || dp(at.width) > 328.5 || at.x1 < 0) low.push(`the floating button: ${dp(at.width)} x ${dp(at.height)}`);
    assert.deepEqual([...new Set(low)], []);
  });
});

check('V.29 c: without animations everything still works', async () => {
  const names = ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'];
  const was = names.map((name) => adb('shell', 'settings', 'get', 'global', name).trim());
  try {
    for (const name of names) adb('shell', 'settings', 'put', 'global', name, '0');
    prepare(fill);
    await startApp();
    // A debug app warns about it in a strip over the tab bar, which takes the first tap. It is not in the list of nodes.
    const { width, height } = screenSize();
    await new Promise((done) => setTimeout(done, 1500));
    adb('shell', 'input', 'tap', String(Math.round(width * 0.925)), String(Math.round(height * 0.898)));
    await openTab('Progress');
    await pickWeek('workouts', 3, 13);
    await setFilter('muscle', 'chest');
    await openTab('Exercises');
    await until('the floating button', fab);
    scroll(0.3);
    await until('it goes away', (l) => rows(l).length > 0 && !fab(l));
    scroll(-0.1);
    await until('it comes back', fab);
    await openTab('Settings');
    await choose('goal-', '4');
    await settingShows('set-goal', 'Weekly goal', '4 workouts a week');
  } finally {
    names.forEach((name, i) => (was[i] === 'null' ? adb('shell', 'settings', 'delete', 'global', name) : adb('shell', 'settings', 'put', 'global', name, was[i])));
  }
});

// ---- V.30 ----

/** The pictures of one theme in one mode. Nothing is compared here: they are looked at. */
async function pictures(name) {
  await startApp();
  await until('the week', byId('week-number'));
  shot(`${name}-1-workout`);
  await openTab('History');
  await until('the list', byId('history-p0'));
  shot(`${name}-2-history`);
  await setFilter('muscle', 'triceps');
  await until('the line', byId('result-line'));
  shot(`${name}-3-history-filtered`);
  await showCalendar();
  await tapId('month-prev');
  await until('the month', byId('month-count'));
  shot(`${name}-4-calendar`);
  await openTab('Exercises');
  await until('the button', fab);
  shot(`${name}-5-exercises`);
  await openTab('Settings');
  shot(`${name}-6-settings`);
  await openSheet('set-theme');
  await until('the themes', (l) => sheetRows(l).length > 2);
  shot(`${name}-7-theme-sheet`);
  await closeSheet('set-theme');
  scroll(0.6);
  await view();
  shot(`${name}-8-settings-end`);
  await openTab('Progress');
  await until('the first number', byId(id('workouts', 'number')));
  await openSheet('filter-muscle');
  await until('the muscles', (l) => sheetRows(l).length > 2);
  shot(`${name}-9-filter-sheet`);
  await closeSheet('filter-muscle');
  for (let i = 1; i <= 5; i++) { await view(); shot(`${name}-10-progress-${i}`); scroll(0.6); }
  await toTop();
  await tapId(id('workouts', 'see'));
  await until('the page "Workouts"', (l) => title('Workouts')(l) && byId('result-line')(l));
  shot(`${name}-11-workouts`);
}
for (const theme of ['navy', 'steel']) for (const [mode, value] of [['light', 'no'], ['dark', 'yes']]) {
  check(`V.30 pictures ${theme} ${mode}`, async () => {
    try {
      night(value);
      prepare((db) => { fill(db); db.setting('color_theme', theme); });
      await pictures(`${theme}-${mode}`);
    } finally { night('no'); }
  });
}
check('V.30 pictures small', async () => {
  await small(async () => { prepare(fill); await pictures('small'); });
});
for (const theme of THEME_KEYS.filter((key) => key !== 'navy' && key !== 'steel')) {
  check(`V.30 theme ${theme}`, async () => {
    try {
      prepare((db) => { fill(db); db.setting('color_theme', theme); });
      await openProgress();
      shot(`theme-${theme}-light`);
      night('yes');
      await hasColor('the tab bar in dark', tab('Exercises'), THEMES[theme].dark.background, 0.5);
      shot(`theme-${theme}-dark`);
    } finally { night('no'); }
  });
}

test('V.30 z: no fatal error and no red screen during all of this', async () => {
  assert.ok(emulator, 'not run: no single emulator is connected, see the first error');
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  const red = (await view()).find((n) => /Render Error|Uncaught Error|Console Error|Unable to load script/.test(n.text));
  assert.equal(red?.text, undefined, 'a red screen shows');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
