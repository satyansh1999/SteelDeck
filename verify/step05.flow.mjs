// Checks 5.3 to 5.5 and 5.9, shared by the debug and the release run.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearLog, fatalErrors, forceStop, launch, screenshot, tap, waitFor } from './device.mjs';
import { SEED_EXERCISES } from '../mobile/src/data/seedExercises.ts';

const count = (n) => waitFor(new RegExp(`^Exercises: ${n}$`));

export function countFlow(shots) {
  test('5.3 a fresh install shows all starter exercises', async () => {
    forceStop();
    clearLog();
    launch();
    await count(SEED_EXERCISES.length);
    screenshot('step-05', `${shots}-first-start`);
  });

  test('5.4 every tap adds one', async () => {
    for (let n = SEED_EXERCISES.length + 1; n <= SEED_EXERCISES.length + 3; n++) {
      tap(await waitFor(/^add test exercise$/i));
      await count(n);
    }
    screenshot('step-05', `${shots}-after-3-taps`);
  });

  test('5.5 the number is kept after closing the app', async () => {
    forceStop();
    launch();
    await count(SEED_EXERCISES.length + 3);
    assert.deepEqual(fatalErrors(), []);
  });
}
