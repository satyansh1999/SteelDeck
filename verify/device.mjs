// Drives the running emulator with adb, for the device checks.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { ROOT, adb, exe, sdk } from './lib.mjs';

export const PKG = 'dev.satyansh.steeldeck';

// Two runs on one emulator disturb each other, so the second one stops at once.
const LOCK = join(tmpdir(), 'steeldeck-device-run.lock');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let owner = 0;
try { owner = Number(readFileSync(LOCK, 'utf8')); } catch { /* nobody */ }
if (owner && owner !== process.pid && alive(owner)) throw new Error(`another device run is still going: process ${owner}`);
writeFileSync(LOCK, String(process.pid));
process.on('exit', () => rmSync(LOCK, { force: true }));

const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#10;/g, '\n')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Every view on screen with its text, description and centre. */
export function screen() {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
  } catch { return []; }
  const xml = adb('exec-out', 'cat', '/sdcard/ui.xml');
  return [...xml.matchAll(/<node [^>]*>/g)].map(([tag]) => {
    const get = (name) => unescape(tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '');
    const [x1, y1, x2, y2] = get('bounds').match(/\d+/g).map(Number);
    return { text: get('text'), desc: get('content-desc'), x: (x1 + x2) >> 1, y: (y1 + y2) >> 1, height: y2 - y1 };
  });
}

/** Waits until a view's text or description matches, and returns it. */
export async function waitFor(pattern, timeout = 90_000) {
  const end = Date.now() + timeout;
  let last = [];
  do {
    last = screen();
    const hit = last.find((n) => pattern.test(n.text) || pattern.test(n.desc));
    if (hit) return hit;
    await sleep(1000);
  } while (Date.now() < end);
  throw new Error(`not on screen: ${pattern}. Seen: ${last.map((n) => n.text || n.desc).filter(Boolean).join(' | ')}`);
}

export const tap = (node) => adb('shell', 'input', 'tap', String(node.x), String(node.y));
export const forceStop = () => adb('shell', 'am', 'force-stop', PKG);
export const launch = () => {
  adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS');
  return adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1');
};
export const isRunning = () => { try { return adb('shell', 'pidof', PKG).trim() !== ''; } catch { return false; } };
export const clearLog = () => adb('logcat', '-b', 'all', '-c');

/** Native crashes and uncaught JavaScript errors since clearLog(). */
export function fatalErrors() {
  const log = adb('logcat', '-d', '-b', 'main', '-b', 'crash', '-b', 'system');
  return log.split('\n').filter((l) => /FATAL EXCEPTION|E ReactNativeJS|Fatal signal/.test(l));
}

export function screenshot(step, name) {
  const dir = join(ROOT, 'artifacts', 'visual-qa', step);
  mkdirSync(dir, { recursive: true });
  const png = execFileSync(join(sdk(), 'platform-tools', exe('adb')), ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(join(dir, `${name}.png`), png);
  return join(dir, `${name}.png`);
}
