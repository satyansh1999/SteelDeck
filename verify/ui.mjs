// Finds and operates the app's controls through uiautomator, for the device checks from step 06 on.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { PKG, forceStop, launch, tap } from './device.mjs';
import { adb, exe, sdk } from './lib.mjs';

const unescape = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** The old dump is removed first, so a failed dump is never mistaken for the screen. */
export const standardDump = () => adb('exec-out', 'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml 2>/dev/null');
let dump = standardDump;
/** Uses another source of the same XML, for screens that never stop changing (see workout.mjs). */
export const setDump = (source) => { dump = source; };

/** Every view on screen. */
export function nodes() {
  let xml = '';
  try {
    xml = dump();
  } catch { /* the screen was still moving: the caller tries again */ }
  return [...xml.matchAll(/<node [^>]*>/g)].map(([tag]) => {
    const get = (name) => unescape(tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '');
    const [x1, y1, x2, y2] = get('bounds').match(/-?\d+/g).map(Number);
    return {
      text: get('text'), desc: get('content-desc'), id: get('resource-id').replace(/^.*\//, ''),
      input: /EditText/.test(get('class')), role: get('class').replace(/^.*\./, ''), clickable: get('clickable') === 'true', selected: get('selected') === 'true',
      checked: get('checked') === 'true',
      x1, y1, x2, y2, x: (x1 + x2) >> 1, y: (y1 + y2) >> 1, width: x2 - x1, height: y2 - y1,
    };
  // Just scrolled out of view: Android still lists it, with its right side left of its left side.
  }).filter((n) => n.width > 0 && n.height > 0);
}

/** The screen now. Never empty, so that "is not there" can be checked with it. */
export const view = () => until('the screen can be read', (list) => list);

const seen = (list) => list.map((n) => [n.id && `#${n.id}`, n.text || n.desc].filter(Boolean).join(' ')).filter(Boolean).join(' | ');

/** Polls until find(nodes) gives something, and returns it. */
export async function until(what, find, timeout = 20_000) {
  const end = Date.now() + timeout;
  let list = [];
  do {
    list = nodes();
    const hit = list.length > 0 && find(list);
    if (hit) return hit;
    await sleep(300);
  } while (Date.now() < end);
  throw new Error(`${what}: not so after ${timeout / 1000} s. On screen: ${seen(list)}`);
}

// ---- Finders: functions from the list of nodes to a node (or undefined) ----

const biggest = (list) => list.sort((a, b) => b.width * b.height - a.width * a.height)[0];
export const byId = (id) => (list) => list.find((n) => n.id === id);
export const field = (label) => (list) => list.find((n) => n.input && (n.desc === label || n.id === label));
/** A Button or Chip. A title with the same words has no description and is not clickable. */
export const button = (label) => (list) => biggest(list.filter((n) => !n.input
  && (n.desc === label || (n.clickable && n.text === label))))
  ?? parentOf(list, list.find((n) => !n.input && n.text === label));
/** The smallest clickable view around a node. */
function parentOf(list, node) {
  if (!node) return undefined;
  const around = list.filter((n) => n.clickable && !n.input && n.x1 <= node.x1 && n.x2 >= node.x2 && n.y1 <= node.y1 && n.y2 >= node.y2);
  return around.length ? around.sort((a, b) => a.width * a.height - b.width * b.height)[0] : undefined;
}
/** A text anywhere, but not what is typed (or the placeholder) in a field. */
export const label = (pattern) => (list) => list.find((n) => !n.input && (pattern.test(n.text) || pattern.test(n.desc)));

/**
 * The exercise rows on screen, from top to bottom, as { name, line, x, y }. A row is found by
 * its second line ("Chest · Barbell"), which is a text of its own or part of a merged description.
 */
export function rows(list) {
  const found = new Map();
  for (const n of list.filter((v) => !v.input)) {
    const merged = n.desc.match(/^\s*(.+?)[\s,.]+(\w+ · .+?)\s*$/s);
    if (merged && !merged[1].includes('·')) found.set(merged[1].trim(), { name: merged[1].trim(), line: merged[2], x: n.x, y: n.y });
  }
  for (const n of list.filter((v) => !v.input && /^\w+ · \w/.test(v.text))) {
    const name = list.filter((v) => !v.input && v.text && !v.text.includes('·') && v.y < n.y && n.y1 - v.y2 < n.height * 2 && v.x1 < n.x2 && v.x2 > n.x1)
      .sort((a, b) => b.y - a.y)[0];
    if (name && !found.has(name.text)) found.set(name.text, { name: name.text, line: n.text, x: name.x, y: name.y });
  }
  return [...found.values()].sort((a, b) => a.y - b.y);
}
export const row = (name) => (list) => rows(list).find((r) => r.name === name);

// ---- Keyboard, back and typing ----

const key = (...codes) => adb('shell', 'input', 'keyevent', ...codes.map(String));
export const keyboardShown = () => /mInputShown=true/.test(adb('shell', 'dumpsys', 'input_method'));

async function poll(what, test, timeout = 10_000) {
  const end = Date.now() + timeout;
  while (!test()) {
    if (Date.now() > end) throw new Error(`${what}: not so after ${timeout / 1000} s`);
    await sleep(200);
  }
}
export const waitForKeyboard = () => poll('the keyboard opens', keyboardShown);

/** BACK only closes the keyboard while it is shown. Otherwise it would leave the screen. */
export async function hideKeyboard() {
  if (!keyboardShown()) return;
  key(4);
  await poll('the keyboard closes', () => !keyboardShown());
  await sleep(500); // the buttons above the keyboard slide down
}
export async function goBack() {
  await hideKeyboard();
  key(4);
}

/** Replaces the content of a field. Leaves the keyboard open. */
export async function typeInto(name, text) {
  let now;
  for (let attempt = 0; attempt < 3; attempt++) {
    tap(await reveal(`field "${name}"`, field(name)));
    await waitForKeyboard();
    adb('shell', 'input', 'keycombination', '113', '29'); // Ctrl+A
    key(67); // delete
    if (text) adb('shell', 'input', 'text', `'${text.replaceAll("'", "'\\''").replaceAll(' ', '%s')}'`);
    try {
      // An empty field reports its placeholder, so only a text can be compared.
      return await until(`field "${name}" contains "${text}"`, (list) => {
        now = field(name)(list);
        return now && (!text || now.text === text) ? now : undefined;
      }, 5000);
    } catch { /* keys got lost: type it again */ }
  }
  throw new Error(`typing "${text}" into "${name}" failed, it contains "${now?.text}"`);
}

// ---- Scrolling ----

let size;
export function screenSize() {
  size ??= adb('shell', 'wm', 'size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);
  return { width: size[0], height: size[1] };
}
/** After `wm size` has changed it. */
export const forgetScreenSize = () => { size = undefined; };
export const density = () => Number(adb('shell', 'wm', 'density').match(/(\d+)\s*$/)[1]);

const swipe = (...args) => adb('shell', 'input', 'swipe', ...args.map((n) => String(Math.round(n))));
/** dy > 0 shows what is further down. Slow, so that the list does not keep rolling. */
export function scroll(dy) {
  const { width, height } = screenSize();
  const middle = height * 0.48;
  swipe(width / 2, middle + (dy * height) / 2, width / 2, middle - (dy * height) / 2, 700);
}
/** Short flicks to the top of a page, until nothing moves. */
export async function toTop() {
  const { width, height } = screenSize();
  for (let i = 0, before; i < 10; i++) {
    for (let j = 0; j < 2; j++) swipe(width / 2, height * 0.35, width / 2, height * 0.85, 120);
    const now = picture(await view());
    if (now === before) return;
    before = now;
  }
}
/** Goes down a page, half a screen at a time, and calls visit(nodes) at every place. */
export async function walk(visit, limit = 15) {
  let list = await view();
  for (let i = 0; i < limit; i++) {
    visit(list);
    const before = picture(list);
    scroll(0.5);
    list = await view();
    if (picture(list) === before) return;
  }
}
function scrollSideways(y, dx) {
  const { width } = screenSize();
  swipe(width * (0.5 + dx / 2), y, width * (0.5 - dx / 2), y, 700);
}

/** To see whether scrolling moved anything. A running clock does not count. */
const picture = (list) => list.map((n) => `${n.id}${n.text}${n.desc}${n.x1},${n.y1}`.replace(/\d+(:\d\d)+/g, '')).join();

/** Calls visit(nodes) at every scroll position, until it returns something or both ends are reached. */
async function scan(visit, move, limit = 25) {
  let list = await view();
  let hit = visit(list);
  for (const direction of [1, -1]) {
    for (let i = 0; !hit && i < limit; i++) {
      const before = picture(list);
      move(direction);
      list = await view();
      hit = visit(list);
      if (picture(list) === before) break;
    }
  }
  return hit || undefined;
}

/**
 * Finds something, scrolling if needed. With `sibling`, a finder for any element of the same
 * group, a group that scrolls sideways is searched as well.
 */
export async function reveal(what, find, sibling) {
  let list = await view();
  if (find(list)) return find(list);
  await hideKeyboard();
  const beside = sibling?.(await view());
  let hit = beside && await scan(find, (d) => scrollSideways(beside.y, 0.6 * d));
  hit ??= await scan(find, (d) => scroll(0.3 * d));
  if (!hit && sibling) {
    const near = await scan(sibling, (d) => scroll(0.3 * d));
    if (near) hit = await scan(find, (d) => scrollSideways(near.y, 0.6 * d));
  }
  list = hit ? [] : nodes();
  assert.ok(hit, `${what}: not found, also not by scrolling. On screen: ${seen(list)}`);
  return steady(find, hit);
}
/** A tap on a list that still glides only stops it, so wait until the place is the same twice. */
async function steady(find, hit) {
  for (let i = 0; i < 10; i++) {
    const now = find(nodes()) || null;
    if (now && now.x === hit.x && now.y === hit.y) return now;
    hit = now ?? hit;
    await sleep(150);
  }
  return hit;
}

/** All testIDs that start with the prefix, at every scroll position, sorted. */
export async function idsWith(prefix) {
  const ids = new Set();
  const first = (list) => list.find((n) => n.id.startsWith(prefix));
  const collect = (list) => { for (const n of list) if (n.id.startsWith(prefix)) ids.add(n.id); };
  await hideKeyboard();
  await scan(collect, (d) => scroll(0.3 * d));
  const near = await scan(first, (d) => scroll(0.3 * d));
  if (near) await scan(collect, (d) => scrollSideways(near.y, 0.6 * d));
  return [...ids].sort();
}

/**
 * Selects the chip <prefix><name>, for example main-chest. A selected chip is not tapped again.
 * The choices of the settings are in a sheet behind their row, which is opened and closed here.
 */
export async function choose(prefix, name) {
  const id = `${prefix}${name}`;
  if (SHEETS[prefix]) return chooseInSheet(SHEETS[prefix], id);
  await hideKeyboard();
  const chip = await reveal(`chip with testID "${id}"`, byId(id), (list) => list.find((n) => n.id.startsWith(prefix)));
  if (chip.selected) return;
  tap(chip);
  await until(`chip "${id}" becomes selected`, (list) => byId(id)(list)?.selected);
}

/** Taps a button, after closing the keyboard that may cover it. */
export async function press(name) {
  await hideKeyboard();
  tap(await reveal(`button "${name}"`, button(name)));
}

/** The full height of a button in dp: the tallest of three positions, because an edge can cut it off. */
export async function heightOf(name) {
  await hideKeyboard();
  const heights = [(await reveal(`button "${name}"`, button(name))).height];
  for (const d of [0.15, -0.3]) {
    scroll(d);
    const node = button(name)(await view());
    if (node) heights.push(node.height);
  }
  return Math.max(...heights) / (density() / 160);
}

// ---- Sheets ----

/** Which row of the settings opens the sheet with these choices. */
const SHEETS = { 'unit-': 'set-unit', 'goal-': 'set-goal', 'step-': 'set-step', 'theme-': 'set-theme', 'mode-': 'set-mode' };
/** These stay open after a choice, the others close by themselves. */
const STAY_OPEN = ['set-theme', 'set-mode'];

/** Taps the row or chip that opens a sheet. A sheet is a window of its own: the page behind it can't be read any more. */
export async function openSheet(id, sibling) {
  await hideKeyboard();
  tap(await reveal(`testID "${id}"`, byId(id), sibling));
  await until(`the sheet of "${id}" opens`, (list) => !byId(id)(list));
}
/** With "Done" if the sheet has it, else with Back. */
export async function closeSheet(id) {
  await hideKeyboard();
  const done = button('Done')(await view());
  if (done) tap(done); else key(4);
  await until(`the sheet of "${id}" closes`, byId(id));
}
/** The choices in a sheet, without its buttons and the shade behind it. */
export function sheetRows(list) {
  const { width, height } = screenSize();
  return list.filter((n) => n.clickable && !n.input && n.width > width * 0.6 && n.height < height * 0.2
    && !/^(Done|Clear|Close|Save)$/.test(n.desc || n.text));
}
/**
 * Like scan(), but only swipes on the choices: a swipe on the shade would be a tap that closes the
 * sheet. A short list is completely in view and is not swiped at all.
 */
async function scanSheet(visit) {
  const { width, height } = screenSize();
  const choices = () => until('the choices in the sheet', (l) => sheetRows(l).length > 0 && l);
  let list = await choices();
  let hit = visit(list);
  for (const direction of [1, -1]) {
    for (let i = 0; !hit && i < 12; i++) {
      const all = sheetRows(list);
      const top = Math.min(...all.map((n) => n.y1)), bottom = Math.max(...all.map((n) => n.y2));
      if (bottom - top < height * 0.3) return undefined;
      const [low, high] = [top + (bottom - top) * 0.8, top + (bottom - top) * 0.25];
      const before = picture(list);
      swipe(width / 2, direction > 0 ? low : high, width / 2, direction > 0 ? high : low, 700);
      list = await choices();
      hit = visit(list);
      if (picture(list) === before) break;
    }
  }
  return hit || undefined;
}
/** Finds a choice in the open sheet, scrolling if needed. */
export async function revealChoice(id) {
  const hit = await scanSheet(byId(id));
  assert.ok(hit, `choice "${id}": not in the sheet. On screen: ${seen(nodes())}`);
  return steady(byId(id), hit);
}
async function chooseInSheet(rowId, id) {
  await openSheet(rowId);
  const choice = await revealChoice(id);
  if (!choice.checked) {
    tap(choice);
    if (!STAY_OPEN.includes(rowId)) {
      await until(`the sheet closes after "${id}"`, byId(rowId));
      return;
    }
    await until(`"${id}" is checked`, (list) => byId(id)(list)?.checked);
  }
  await closeSheet(rowId);
}
/** Which choices of a setting are checked, for example chosen('unit-') gives ['kg']. Opens and closes the sheet. */
export async function chosen(prefix) {
  const found = new Set();
  await openSheet(SHEETS[prefix]);
  await until(`the choices ${prefix}`, (list) => list.some((n) => n.id.startsWith(prefix)));
  await scanSheet((list) => { for (const n of list) if (n.checked && n.id.startsWith(prefix)) found.add(n.id.slice(prefix.length)); });
  await closeSheet(SHEETS[prefix]);
  return [...found];
}

// ---- Colors on the screen ----

/** The colors of the screen now, as a function (x, y) to "#RRGGBB". */
export function pixels() {
  const raw = execFileSync(join(sdk(), 'platform-tools', exe('adb')), ['exec-out', 'screencap'], { maxBuffer: 64 * 1024 * 1024 });
  const [width, height] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const start = raw.length - width * height * 4;
  return (x, y) => `#${raw.subarray(start + (y * width + x) * 4, start + (y * width + x) * 4 + 3).toString('hex').toUpperCase()}`;
}
/** Which part of an element has this color, from 0 to 1. */
export function share(node, color) {
  const at = pixels(), wanted = color.toUpperCase();
  let hits = 0, all = 0;
  for (let y = node.y1 + 1; y < node.y2; y += 3) for (let x = node.x1 + 1; x < node.x2; x += 3) { all++; if (at(x, y) === wanted) hits++; }
  return hits / all;
}
/** Waits until at least this part of an element has the color. `find` is a finder, or a place that does not move. */
export async function hasColor(what, find, color, least) {
  const node = typeof find === 'function' ? await reveal(what, find) : find;
  const end = Date.now() + 6000;
  let now;
  do { now = share(node, color); } while (now < least && Date.now() < end);
  assert.ok(now >= least, `${what}: ${(now * 100).toFixed(1)} % has ${color}, expected at least ${least * 100} %`);
}

// ---- The app ----

export const TABS = ['Workout', 'History', 'Progress', 'Exercises'];

const inTabBar = (n) => n.y > screenSize().height * 0.85;
export const tab = (name) => (list) => biggest(list.filter((n) => inTabBar(n)
  && [n.text, n.desc].some((t) => t === name || t.startsWith(`${name},`))));

/** From Android 17 on a debug build asks for it at its first start, and the question covers the app. Older ones don't know it. */
function allowMetro() {
  try { execFileSync(join(sdk(), 'platform-tools', exe('adb')), ['shell', 'pm', 'grant', PKG, 'android.permission.ACCESS_LOCAL_NETWORK'], { stdio: 'ignore' }); } catch { /* an older Android */ }
}
export async function startApp() {
  forceStop();
  allowMetro();
  launch();
  await until('the tab bar with "Exercises" shows after the start', tab('Exercises'), 120_000);
}
const tabBar = (list) => TABS.every((name) => tab(name)(list));
/** The title of a page. The gear is also called "Settings". */
export const title = (name) => (list) => list.find((n) => !inTabBar(n) && !n.input && n.id !== 'gear'
  && n.y < screenSize().height * 0.4 && (n.text === name || n.desc === name));
const settingsPage = (list) => (tabBar(list) ? undefined : title('Settings')(list));

/** Opens a tab, or the settings behind the gear. From the settings it goes back to the tabs first. */
export async function openTab(name) {
  await hideKeyboard();
  if (name === 'Settings') {
    const at = await until('the gear or the settings', (list) => settingsPage(list) ?? byId('gear')(list));
    if (at.id === 'gear') tap(at);
    return until('the page of the settings', (list) => byId('set-mode')(list) && settingsPage(list));
  }
  if (settingsPage(await view())) await toTabs();
  tap(await until(`tab "${name}"`, tab(name)));
  return until(`the title "${name}" shows outside the tab bar`, title(name));
}
/** Back to a screen with the tab bar. */
export async function toTabs() {
  if (settingsPage(await view())) await goBack();
  for (let i = 0; i < 4; i++) {
    try { return await until('the tab bar', tabBar, 3000); } catch { await goBack(); }
  }
  return until('the tab bar after going back', tabBar);
}
/** Starts the app and opens the list without search or muscle. */
export async function openList() {
  await startApp();
  await openTab('Exercises');
  await until('the search field and exercise rows show', (list) => field('Search')(list) && rows(list).length > 0);
}
/** Back to the list that is already open below the current screen. */
export async function backToList() {
  await hideKeyboard();
  for (let i = 0; i < 4; i++) {
    try {
      return await until('the exercise list shows', field('Search'), i === 0 ? 3000 : 5000);
    } catch { await goBack(); }
  }
  return until('the exercise list shows after going back', field('Search'));
}
export async function search(text) {
  await typeInto('Search', text);
}
export async function openExercise(name) {
  await search(name);
  await hideKeyboard();
  tap(await reveal(`row "${name}"`, row(name)));
  await until(`the exercise screen of "${name}" with "Edit"`, (list) => button('Edit')(list) && label(nameIn(name))(list));
}
export async function openForm(name) {
  if (name) await openExercise(name);
  await press(name ? 'Edit' : 'New exercise');
  await until('the form with the field "Name"', field('Name'));
}
/** The name as a whole text, or as the first part of a merged description. */
export const nameIn = (name) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[,\\n])`);

// ---- The database on the phone ----

const dir = mkdtempSync(join(tmpdir(), 'sd-ui-'));
const adbBytes = (...args) => execFileSync(join(sdk(), 'platform-tools', exe('adb')), args, { maxBuffer: 64 * 1024 * 1024 });
const DB = 'files/SQLite/ironbook.db';

/** Stops the app, copies its database and write-ahead log to the PC and opens the copy. */
export function pullDb() {
  forceStop();
  const file = join(mkdtempSync(join(dir, 'pull-')), 'ironbook.db');
  const names = adb('shell', 'run-as', PKG, 'ls', 'files/SQLite').split(/\s+/);
  assert.ok(names.includes('ironbook.db'), `no ironbook.db on the phone, only: ${names.join(' ')}`);
  for (const suffix of ['', '-wal']) {
    if (names.includes(`ironbook.db${suffix}`)) writeFileSync(file + suffix, adbBytes('exec-out', 'run-as', PKG, 'cat', DB + suffix));
  }
  return Object.assign(new DatabaseSync(file), { file });
}

/** Closes a pulled database and puts it back in place of the one on the phone. */
export function pushDb(db) {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  db.close();
  forceStop();
  adb('push', db.file, '/data/local/tmp/sd.db');
  adb('shell', 'run-as', PKG, 'rm', '-f', `${DB}-wal`, `${DB}-shm`);
  adb('shell', 'run-as', PKG, 'cp', '/data/local/tmp/sd.db', DB);
  adb('shell', 'rm', '/data/local/tmp/sd.db');
}
