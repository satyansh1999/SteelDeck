import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barPath, linePath, nearestReadable, percentOf, readable, stepReadable } from '../src/components/charts/marks.ts';
import { barSlots, pointSlots } from '../src/components/charts/scale.ts';

test('barPath: round at the top, never rounder than the bar is high or wide', () => {
  assert.equal(barPath(10, 20, 20, 100, 4), 'M 10 120 V 24 Q 10 20 14 20 H 26 Q 30 20 30 24 V 120 Z');
  // 2 high: the corners must not reach below the ground.
  assert.equal(barPath(0, 158, 20, 2, 4), 'M 0 160 V 160 Q 0 158 2 158 H 18 Q 20 158 20 160 V 160 Z');
  assert.match(barPath(0, 0, 4, 50, 4), /Q 0 0 2 0 H 2 Q 4 0 4 2/);
});

test('linePath: one line, also across gaps', () => {
  assert.equal(linePath([{ x: 0, y: 5 }, { x: 20, y: 1 / 3 }]), 'M 0 5 L 20 0.33');
  assert.equal(linePath([]), '');
});

test('nearestReadable: every place of the plot belongs to the nearest bar', () => {
  const slots = barSlots(4, 200); // middles at 25, 75, 125, 175
  const values = [3, 0, 2, 1];
  assert.deepEqual([-40, 0, 49, 51, 110, 199, 500].map((x) => nearestReadable(x, values, slots)), [0, 0, 0, 1, 2, 3, 3]);
});

test('nearestReadable: a gap is never read, a 0 is', () => {
  const slots = pointSlots(5, 116, 8); // at 8, 33, 58, 83, 108
  const values = [60, null, null, 70, null];
  assert.deepEqual([0, 33, 44, 47, 83, 116].map((x) => nearestReadable(x, values, slots)), [0, 0, 0, 3, 3, 3]);
  assert.equal(nearestReadable(10, [null, null], pointSlots(2, 100, 8)), null);
  assert.deepEqual(readable([0, null, 5]), [0, 2]);
  // A single point has no neighbors to measure the distance to.
  assert.equal(nearestReadable(90, [5], pointSlots(1, 100, 8)), 0);
});

test('stepReadable: over gaps, and it stays at both ends', () => {
  const values = [60, null, 65, 70, null];
  assert.equal(stepReadable(0, 1, values), 2);
  assert.equal(stepReadable(2, -1, values), 0);
  assert.equal(stepReadable(3, 1, values), 3);
  assert.equal(stepReadable(0, -1, values), 0);
});

test('percentOf: inside 0 to 100, also without anything', () => {
  assert.deepEqual([percentOf(5, 20), percentOf(30, 20), percentOf(-1, 20), percentOf(0, 0)], [25, 100, 0, 0]);
});
