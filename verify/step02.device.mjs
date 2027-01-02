// Device checks for step 02. The debug app must be installed and Metro running
// (npx expo run:android in mobile/).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PKG, clearLog, fatalErrors, forceStop, isRunning, launch, screenshot, waitFor } from './device.mjs';
import { adb } from './lib.mjs';

test('2.10 the app runs and shows the first screen', async () => {
  forceStop();
  clearLog();
  launch();
  await waitFor(/Edit src\/app\/index\.tsx/);
  screenshot('step-02', 'start');
  assert.ok(isRunning());
  assert.deepEqual(fatalErrors(), []);
});

test('2.11 it is installed as SteelDeck', () => {
  assert.match(adb('shell', 'pm', 'list', 'packages', PKG), new RegExp(`package:${PKG.replaceAll('.', '\\.')}`));
  assert.match(adb('shell', 'dumpsys', 'package', PKG), /versionName=0\.1\.0/);
});
