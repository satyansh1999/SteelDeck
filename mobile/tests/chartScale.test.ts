import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  barAxis, barSlots, labelIndexes, axisTextWidth, labelLeft, labelsThatFit, lineAxis, nearestIndex, percentages, pointSlots,
} from '../src/components/charts/scale.ts';

test('lineAxis starts below the smallest value and covers the largest', () => {
  for (const values of [[60, 82.5], [100, 101], [1, 2, 3], [14200, 9800], [0.4, 0.9], [72.4, 74.2, 73.1], [5, 1000]]) {
    const { start, end, ticks } = lineAxis(values);
    assert.ok(start < Math.min(...values), `${values}: start ${start}`);
    assert.ok(start >= 0, `${values}: start ${start}`);
    assert.ok(end >= Math.max(...values), `${values}: end ${end}`);
    assert.ok(ticks.length <= 3);
    assert.equal(ticks[0], start);
    assert.equal(ticks.at(-1), end);
  }
});
test('lineAxis: 0 stands on the axis, never a negative weight', () => {
  assert.equal(lineAxis([0, 40]).start, 0);
  assert.deepEqual(lineAxis([0, 0]).ticks, [0, 1, 2]);
});
test('lineAxis: equal values and a single point lie inside', () => {
  assert.deepEqual(lineAxis([80, 80, 80]), lineAxis([80]));
  for (const value of [80, 82.5, 1, 0.5, -20, 15000]) {
    const { start, end, ticks } = lineAxis([value]);
    assert.ok(start < value && end > value, String(value));
    assert.equal(ticks[1], value); // in the middle
  }
});
test('lineAxis: negative values, as help from a machine', () => {
  const { start, end } = lineAxis([-20, -12.5, 5]);
  assert.ok(start < -20 && end >= 5);
});
test('lineAxis: decimals stay clean', () => {
  const { ticks } = lineAxis([0.1, 0.3]);
  for (const tick of ticks) assert.ok(String(tick).length <= 4, String(tick));
});
test('lineAxis: ticks never read the same', () => {
  const whole = (v: number) => `${Math.round(v)} kg`;
  const { ticks } = lineAxis([80, 80.4], whole);
  assert.equal(new Set(ticks.map(whole)).size, 3);
});
test('lineAxis without values', () => {
  assert.deepEqual(lineAxis([]).ticks, [0, 1, 2]);
});
test('barAxis starts at 0 and has room for the goal line', () => {
  assert.deepEqual(barAxis([1, 2], 3).ticks, [0, 2, 4]);
  assert.deepEqual(barAxis([5]).ticks, [0, 3, 6]);
  assert.deepEqual(barAxis([0, 0]).ticks, [0, 1, 2]);
  assert.deepEqual(barAxis([]).ticks, [0, 1, 2]);
  assert.ok(barAxis([7.5, 12]).end >= 12);
});
test('barAxis: counts get no half steps', () => {
  assert.deepEqual(barAxis([1]).ticks, [0, 1, 2]);
});
test('labelIndexes: at most 6, always the newest', () => {
  assert.deepEqual(labelIndexes(0), []);
  assert.deepEqual(labelIndexes(1), [0]);
  assert.deepEqual(labelIndexes(2), [0, 1]);
  assert.deepEqual(labelIndexes(6), [0, 1, 2, 3, 4, 5]);
  for (let count = 1; count <= 400; count++) {
    const shown = labelIndexes(count);
    assert.ok(shown.length <= 6, String(count));
    assert.equal(shown.at(-1), count - 1);
  }
  assert.deepEqual(labelIndexes(30, 1), [29]);
});
test('labels fit and stay inside', () => {
  assert.equal(labelsThatFit(1000, 50), 6);
  assert.equal(labelsThatFit(160, 50), 3);
  assert.equal(labelsThatFit(10, 50), 1);
  assert.equal(labelLeft(0, 50, 300), 0);
  assert.equal(labelLeft(300, 50, 300), 250);
  assert.equal(labelLeft(150, 50, 300), 125);
});
test('slots and the point next to a tap', () => {
  assert.deepEqual(pointSlots(1, 300, 8), { first: 150, spacing: 0 });
  assert.deepEqual(pointSlots(2, 300, 10), { first: 10, spacing: 280 });
  assert.deepEqual(barSlots(3, 300), { first: 50, spacing: 100 });
  const slots = pointSlots(200, 300, 8);
  assert.equal(nearestIndex(0, 200, slots), 0);
  assert.equal(nearestIndex(300, 200, slots), 199);
  assert.equal(nearestIndex(299, 3, barSlots(3, 300)), 2);
  assert.equal(nearestIndex(12, 1, pointSlots(1, 300, 8)), 0);
});
test('percentages add up to 100', () => {
  assert.deepEqual(percentages([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(percentages([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(percentages([0, 7, 0]), [0, 100, 0]);
});

test('axisTextWidth: room for wide digits, also for two of them', () => {
  for (const text of ['0', '40', '120', '1,200']) assert.ok(axisTextWidth(['0', text], 12) >= text.length * 12 * 0.65, text);
  assert.ok(axisTextWidth(['40'], 12 * 1.3) > axisTextWidth(['40'], 12));
});
