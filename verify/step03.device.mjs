// Device checks for step 03: the release APK on its own, with no Metro and no network.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { after, before, test } from 'node:test';
import { PKG, clearLog, fatalErrors, forceStop, isRunning, launch, screenshot, waitFor } from './device.mjs';
import { ROOT, adb } from './lib.mjs';

const flightMode = (on) => adb('shell', 'cmd', 'connectivity', 'airplane-mode', on ? 'enable' : 'disable');

before(() => {
  try { adb('uninstall', PKG); } catch { /* not installed */ }
  adb('reverse', '--remove-all'); // the app cannot reach a Metro server on this PC
  adb('install', join(ROOT, 'dist', 'steeldeck-0.1.0.apk'));
  flightMode(true);
});
after(() => flightMode(false));

test('3.6 the release app starts in flight mode without Metro', async () => {
  assert.equal(adb('shell', 'settings', 'get', 'global', 'airplane_mode_on').trim(), '1');
  assert.equal(adb('reverse', '--list').trim(), '');
  clearLog();
  launch();
  await waitFor(/Edit src\/app\/index\.tsx/, 60_000);
  screenshot('step-03', 'release-flight-mode');
});

test('3.7 it opens again after a force-stop and stays up', async () => {
  forceStop();
  launch();
  await waitFor(/Edit src\/app\/index\.tsx/, 60_000);
  await sleep(5000);
  assert.ok(isRunning());
  assert.deepEqual(fatalErrors(), []);
});
