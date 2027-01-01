// Checks 5.3 to 5.5 and 5.9, shared by the debug and the release run.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearLog, fatalErrors, forceStop, launch, screenshot, tap, waitFor } from './device.mjs';

const count = (n) => waitFor(new RegExp(`^Exercises: ${n}$`));

export function countFlow(shots) {
  test('5.3 a fresh install shows 56 exercises', async () => {
    forceStop();
    clearLog();
    launch();
    await count(56);
    screenshot('step-05', `${shots}-first-start`);
  });

  test('5.4 every tap adds one', async () => {
    for (let n = 57; n <= 59; n++) {
      tap(await waitFor(/^add test exercise$/i));
      await count(n);
    }
    screenshot('step-05', `${shots}-after-3-taps`);
  });

  test('5.5 the number is kept after closing the app', async () => {
    forceStop();
    launch();
    await count(59);
    assert.deepEqual(fatalErrors(), []);
  });
}
