// Device checks for the color themes on the debug app (Metro running). See docs/test-plans/color-themes.md.
// Only for the emulator: the data of the app is deleted.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, isRunning, screenshot } from './device.mjs';
import { addDays, assertEmulator, dated, openSettings, phoneToday, removeCachedBackups, removeDownloads, rowsOnDisk, usePhoneTime, weekdayOf } from './history.mjs';
import { adb, exe, sdk } from './lib.mjs';
import { byId, density, field, hideKeyboard, openTab, press, reveal, startApp, tab, typeInto, until } from './ui.mjs';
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



/** The colors of the screen now, as "#RRGGBB". */
function pixels() {
  const raw = execFileSync(join(sdk(), 'platform-tools', exe('adb')), ['exec-out', 'screencap'], { maxBuffer: 64 * 1024 * 1024 });
  const [width, height] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const start = raw.length - width * height * 4;
  return (x, y) => `#${raw.subarray(start + (y * width + x) * 4, start + (y * width + x) * 4 + 3).toString('hex').toUpperCase()}`;
}
/** Which part of an element has this color, from 0 to 1. */
function share(node, color) {
  const at = pixels();
  let hits = 0, all = 0;
  for (let y = node.y1 + 1; y < node.y2; y += 3) for (let x = node.x1 + 1; x < node.x2; x += 3) { all++; if (at(x, y) === color) hits++; }
  return hits / all;
}
async function hasColor(what, find, color, least) {
  const node = typeof find === 'function' ? await reveal(what, find) : find;
  let now = 0;
  await poll(what, () => (now = share(node, color)) >= least, 6000).catch(() => {});
  assert.ok(now >= least, `${what}: ${(now * 100).toFixed(1)} % has ${color}, expected at least ${least * 100} %`);
}
const stored = () => rowsOnDisk("SELECT value FROM settings WHERE key = 'color_theme'").map((r) => r.value);
const night = (value) => adb('shell', 'cmd', 'uimode', 'night', value);
const checked = async () => {
  const list = [];
  for (const key of THEME_KEYS) if ((await reveal(key, byId(`theme-${key}`))).checked) list.push(key);
  return list;
};
const choose = async (key) => {
  await tapId(`theme-${key}`);
  await until(`${key} is checked`, (list) => byId(`theme-${key}`)(list)?.checked);
};
/** Five weeks of bench press, heavier each time, and a body to show the ring, a chart and records. */
const data = (db) => {
  const monday = addDays(phoneToday(), -weekdayOf(phoneToday()));
  for (let n = 4; n >= 0; n--) {
    dated(db, { id: `a${n}`, name: 'Push', date: addDays(monday, -7 * n), time: '08:00', minutes: 60,
      exercises: [{ ex: BENCH, sets: [0, 1, 2].map(() => ({ w: 70 - n * 2.5, r: 8 })) }] });
  }
};

check('T.8 and T.14 five themes, the default is chosen, nothing is stored', async () => {
  prepare();
  await openSettings();
  assert.deepEqual(await checked(), [DEFAULT_THEME]);
  // What comes after them, so that no row is cut off by the tab bar when it is measured.
  await reveal('the backup', byId('backup-status'));
  for (const key of THEME_KEYS) {
    const row = await reveal(key, byId(`theme-${key}`));
    assert.equal(row.desc, THEMES[key].name);
    assert.ok(row.height / (density() / 160) >= 47.5, `${key} is too low`);
  }
  assert.deepEqual(stored(), []);
});

check('T.9 each theme changes the screen at once and is saved', async () => {
  prepare();
  await openSettings();
  for (const key of [...THEME_KEYS.slice(1), 'steel']) {
    await choose(key);
    assert.deepEqual(await checked(), [key]);
    await poll('the theme on disk', () => stored()[0] === key, 5000);
    await hasColor(`the chosen unit in ${key}`, byId('unit-kg'), THEMES[key].light.accent, 0.5);
  }
});

check('T.10 the theme is still there after a restart', async () => {
  prepare();
  await openSettings();
  await choose('copper');
  await poll('the theme on disk', () => stored()[0] === 'copper', 5000);
  await startApp();
  await hasColor('the tab of the first screen', tab('Workout'), THEMES.copper.light.accent, 0.005);
  await openTab('Settings');
  assert.deepEqual(await checked(), ['copper']);
});

check('T.11 and T.12 other screens, and dark without a restart', async () => {
  prepare((db) => { data(db); db.setting('color_theme', 'violet'); });
  const { light, dark } = THEMES.violet;
  await startApp();
  await openTab('Settings');
  await hasColor('the tab', tab('Settings'), light.accent, 0.005);
  night('yes');
  await hasColor('the tab in dark mode', tab('Settings'), dark.accent, 0.005);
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
  assert.deepEqual(await checked(), [DEFAULT_THEME]);
  await hasColor('the chosen unit', byId('unit-kg'), THEMES.steel.light.accent, 0.5);
});

for (const [mode, value] of [['light', 'no'], ['dark', 'yes']]) {
  check(`T.16 screenshots, ${mode}`, async () => {
    try {
      night(value);
      for (const key of THEME_KEYS) {
        prepare((db) => { data(db); db.setting('color_theme', key); });
        await openSettings();
        await reveal('the last theme', byId('theme-graphite'));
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
