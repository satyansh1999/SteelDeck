// Checks 17.7, 21.1 (screen) and 27.1 (charts) on the release APK in dist/. A debug app of Expo always keeps the screen on.
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { PKG, screenshot, tap } from './device.mjs';
import { ROOT, adb } from './lib.mjs';
import { button, byId, field, goBack, hideKeyboard, openTab, press, reveal, startApp, typeInto, until } from './ui.mjs';
import { installFastDump, openLink, pickExercise, poll, removeFastDump, screenKeptOn, tick } from './workout.mjs';

before(() => {
  try { adb('uninstall', PKG); } catch { /* not installed */ }
  adb('install', join(ROOT, 'dist', 'steeldeck-0.1.0.apk'));
  // The notification permission is not granted: a question at the first tick would stop check 21.1.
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

// The release app finds its files in another way than Metro does (docs/platform-notes.md, P31).
test('27.1 the charts of an exercise show', async () => {
  openLink('exercise/ex-bench-press');
  for (const id of ['ex-e1rm-plot', 'ex-top-plot', 'ex-volume-plot']) await reveal(id, byId(id));
  screenshot('release', 'exercise');
});

test('T.9 and T.10 a color theme can be chosen and stays after a restart', async () => {
  await startApp();
  await openTab('Settings');
  tap(await reveal('Violet', byId('theme-violet')));
  await until('Violet is checked', (list) => byId('theme-violet')(list)?.checked);
  await startApp();
  await openTab('Settings');
  await until('Violet is still checked', (list) => byId('theme-violet')(list)?.checked);
  screenshot('release', 'theme');
});
