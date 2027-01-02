// Device checks for the color themes on the debug app (Metro running). See docs/test-plans/color-themes.md.
// Only for the emulator: the data of the app is deleted.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot, tap } from './device.mjs';
import { addDays, assertEmulator, dated, openSettings, phoneToday, removeCachedBackups, removeDownloads, rowsOnDisk, settingShows, usePhoneTime, weekdayOf } from './history.mjs';
import { adb } from './lib.mjs';
import { button, byId, choose, chosen, closeSheet, density, field, hasColor, hideKeyboard, nameIn, openSheet, openTab, press, reveal, revealChoice, screenSize, startApp, tab, typeInto, until, view } from './ui.mjs';
import { installFastDump, keepFreshDb, openLink, poll, prepare, removeFastDump, tapId, tick } from './workout.mjs';
import { DEFAULT_THEME, THEME_KEYS, THEMES } from '../mobile/src/themes.ts';

const BENCH = 'ex-bench-press';
const shot = (name) => screenshot('themes', name);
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


const stored = () => rowsOnDisk("SELECT value FROM settings WHERE key = 'color_theme'").map((r) => r.value);
const night = (value) => adb('shell', 'cmd', 'uimode', 'night', value);
/** Five weeks of bench press, heavier each time, and a body to show the ring, a chart and records. */
const data = (db) => {
  const monday = addDays(phoneToday(), -weekdayOf(phoneToday()));
  for (let n = 4; n >= 0; n--) {
    dated(db, { id: `a${n}`, name: 'Push', date: addDays(monday, -7 * n), time: '08:00', minutes: 60,
      exercises: [{ ex: BENCH, sets: [0, 1, 2].map(() => ({ w: 70 - n * 2.5, r: 8 })) }] });
  }
};

/** The filled button of the sheet: it changes at once with everything else. */
const done = (key, shade) => hasColor(`"Done" in ${key}`, button('Done'), THEMES[key][shade].accent, 0.5);

check('T.8 and T.14 thirteen themes, Navy is chosen, nothing is stored', async () => {
  assert.deepEqual([THEME_KEYS.length, DEFAULT_THEME], [13, 'navy']);
  prepare();
  await openSettings();
  await settingShows('set-theme', 'Color theme', 'Navy');
  assert.deepEqual(await chosen('theme-'), ['navy']);
  await openSheet('set-theme');
  for (const key of THEME_KEYS) {
    const row = await revealChoice(`theme-${key}`);
    assert.match(row.desc, nameIn(THEMES[key].name));
    assert.ok(row.height / (density() / 160) >= 47.5 || (await tallest(`theme-${key}`)) >= 47.5, `${key} is too low`);
  }
  await closeSheet('set-theme');
  assert.deepEqual(stored(), []);
});
/** The height in dp of a choice that the edge of the sheet cut off, after a small move in both directions. */
async function tallest(id) {
  let most = 0;
  for (const step of [-60, 120]) {
    const row = await revealChoice(id);
    const px = step * (density() / 160);
    const y = screenSize().height * 0.65;
    adb('shell', 'input', 'swipe', ...[row.x, y, row.x, y + px, 500].map((n) => String(Math.round(n))));
    most = Math.max(most, (byId(id)(await view())?.height ?? 0) / (density() / 160));
  }
  return most;
}

check('T.9 each theme changes the screen at once and is saved', async () => {
  prepare();
  await openSettings();
  await openSheet('set-theme');
  for (const key of [...THEME_KEYS.slice(1), THEME_KEYS[0]]) {
    tap(await revealChoice(`theme-${key}`));
    const list = await until(`${key} is checked`, (l) => byId(`theme-${key}`)(l)?.checked && l);
    assert.deepEqual(list.filter((n) => n.id.startsWith('theme-') && n.checked).map((n) => n.id), [`theme-${key}`]);
    await done(key, 'light');
    await poll('the theme on disk', () => stored()[0] === key, 5000);
  }
  await closeSheet('set-theme');
  await settingShows('set-theme', 'Color theme', THEMES[THEME_KEYS[0]].name);
});

check('T.10 the theme is still there after a restart', async () => {
  prepare();
  await openSettings();
  await choose('theme-', 'copper');
  await poll('the theme on disk', () => stored()[0] === 'copper', 5000);
  await startApp();
  await hasColor('the tab of the first screen', tab('Workout'), THEMES.copper.light.accentSoft, 0.05);
  await openTab('Settings');
  assert.deepEqual(await chosen('theme-'), ['copper']);
});

check('T.11 and T.12 other screens, and dark without a restart', async () => {
  prepare((db) => { data(db); db.setting('color_theme', 'violet'); });
  const { light, dark } = THEMES.violet;
  await startApp();
  await hasColor('the tab', tab('Workout'), light.accentSoft, 0.05);
  night('yes');
  await hasColor('the tab in dark mode', tab('Workout'), dark.accentSoft, 0.05);
  openLink('chart-test');
  await hasColor('the ring in dark mode', byId('ring-5-3'), dark.ember, 0.02);
  night('no');
  await hasColor('the ring in light mode again', byId('ring-5-3'), light.ember, 0.02);
  openLink(`exercise/${BENCH}`);
  await hasColor('the chart', byId('ex-top-plot'), light.accent, 0.002);
  await hasColor('the trophy of a record', byId('ex-record-1'), light.ember, 0.002);
});

check('T.13 an unknown theme is the default', async () => {
  prepare((db) => db.setting('color_theme', 'nonsense'));
  await openSettings();
  assert.deepEqual(await chosen('theme-'), ['navy']);
  await openSheet('set-theme');
  await done('navy', 'light');
});

for (const [mode, value] of [['light', 'no'], ['dark', 'yes']]) {
  check(`T.16 screenshots, ${mode}`, async () => {
    try {
      night(value);
      for (const key of ['navy', 'steel']) { // the others are looked at on Progress, V.30
        prepare((db) => { data(db); db.setting('color_theme', key); });
        await openSettings();
        await reveal('the row of the theme', byId('set-theme'));
        shot(`${mode}-${key}-settings`);
        openLink(`exercise/${BENCH}`);
        await until('the chart', byId('ex-top-plot'));
        shot(`${mode}-${key}-exercise`);
        openLink('workout/a0');
        await until('the workout', byId('workout-edit'));
        await tapId('workout-menu');
        await press('Repeat');
        await until('the open workout', field('Workout name'));
        await typeInto('e1-s1-reps', '9');
        await tick('e1-s1');
        await hideKeyboard();
        shot(`${mode}-${key}-workout`);
      }
    } finally { night('no'); }
  });
}

test('T.15 no fatal error and no red screen during all of this', async () => {
  await startApp();
  assert.ok(isRunning(), 'the app is not running');
  assert.deepEqual([...errors, ...fatalErrors()], []);
});
