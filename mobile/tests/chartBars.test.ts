import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barPath, barsPath } from '../src/components/charts/marks.ts';

test('barsPath: one shape for all bars, none without a value', () => {
  const look = { width: 10, top: 100, plot: 100, ground: 110, inset: 0, corner: 4 };
  assert.equal(barsPath([0, 20], [0, 0], look), 'M 0 0');
  assert.equal(barsPath([0, 20, 40], [50, 0, 100], look).match(/M/g)?.length, 2);
  assert.equal(barsPath([0], [50], look).trim(), barPath(0, 60, 10, 50, 4));
  assert.equal(barsPath([0], [0.1], look).trim(), barPath(0, 108, 10, 2, 4), 'a very small value is still not nothing');
  assert.equal(barsPath([0], [900], look).trim(), barPath(0, 0, 10, 110, 4), 'while it moves it is cut at the top');
  assert.equal(barsPath([0], [50], { ...look, inset: 0.5 }).trim(), barPath(0.5, 60.5, 9, 49.5, 4));
});
