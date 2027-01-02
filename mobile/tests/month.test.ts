import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthGrid } from '../src/format/month.ts';

test('January 2027 begins on a Friday', () => {
  const g = monthGrid(2027, 1);
  assert.equal(g.length, 5);
  assert.deepEqual(g[0], [null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(g[4][0], '2027-01-25');
  assert.equal(g[4][6], '2027-01-31');
});
test('February 2027 fills four weeks exactly', () => {
  const g = monthGrid(2027, 2);
  assert.equal(g.length, 4);
  assert.ok(g.flat().every((d) => d !== null));
});
test('leap year, six weeks, every row has 7 days', () => {
  assert.ok(monthGrid(2028, 2).flat().includes('2028-02-29'));
  const may = monthGrid(2027, 5); // begins on a Saturday, 31 days
  assert.equal(may.length, 6);
  assert.deepEqual(may[5], ['2027-05-31', null, null, null, null, null, null]);
  assert.ok(may.every((row) => row.length === 7));
  assert.equal(monthGrid(2026, 12).flat().filter(Boolean).length, 31);
});
