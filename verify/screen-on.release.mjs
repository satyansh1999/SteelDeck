// Checks 17.7 and 21.1 (screen) on the release APK in dist/. A debug app of Expo always keeps the screen on.
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { PKG, tap } from './device.mjs';
import { ROOT, adb } from './lib.mjs';
import { button, byId, field, goBack, hideKeyboard, openTab, press, startApp, typeInto, until } from './ui.mjs';
import { installFastDump, pickExercise, poll, removeFastDump, screenKeptOn, tick } from './workout.mjs';

before(() => {
  try { adb('uninstall', PKG); } catch { /* not installed */ }
  adb('install', join(ROOT, 'dist', 'steeldeck-0.1.0.apk'));
  adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS'); // else the first tick asks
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

test('21.1 the screen may turn off while an old workout is read', async () => {
  await openTab('Workout');
  await press('Continue');
  await press('Add exercise');
  await pickExercise('Bench press');
  // The ids of a real workout are random: find the fields by their end.
  const endsWith = (end) => (list) => list.find((n) => n.id.endsWith(end));
  const id = (await until('the first set', endsWith('-weight'))).id.replace(/-weight$/, '');
  await typeInto(`${id}-weight`, '60');
  await typeInto(`${id}-reps`, '8');
  await hideKeyboard();
  await tick(id);
  await poll('the screen stays on in the workout', screenKeptOn);
  await press('Finish');
  await until('the summary', byId('summary-sets'));
  await press('Done');
  await openTab('History');
  tap(await until('the card', (list) => list.find((n) => n.id.startsWith('history-'))));
  await until('the old workout', button('Edit'));
  await poll('the screen may turn off', () => !screenKeptOn());
});
