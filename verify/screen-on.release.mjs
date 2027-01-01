// Check 17.7 on the release APK in dist/. A debug app of Expo always keeps the screen on.
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { PKG } from './device.mjs';
import { ROOT, adb } from './lib.mjs';
import { field, goBack, openTab, press, startApp, until } from './ui.mjs';
import { installFastDump, poll, removeFastDump, screenKeptOn } from './workout.mjs';

before(() => {
  try { adb('uninstall', PKG); } catch { /* not installed */ }
  adb('install', join(ROOT, 'dist', 'steeldeck-0.1.0.apk'));
  installFastDump();
});
after(() => { removeFastDump(); adb('uninstall', PKG); });

test('17.7 the screen stays on only in the workout', async () => {
  await startApp();
  await poll('the screen may turn off on the first tab', () => !screenKeptOn());
  await press('Start empty workout');
  await until('the workout', field('Workout name'));
  await poll('the screen stays on in the workout', screenKeptOn);
  await goBack();
  await openTab('History');
  await poll('the screen may turn off again on other tabs', () => !screenKeptOn());
});
