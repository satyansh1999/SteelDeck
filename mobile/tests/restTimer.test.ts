import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setSetting } from '../src/db/rows.ts';
import { addRest, readRest, remainingS, restSecondsFor, startRest, stopRest } from '../src/timer/restTimer.ts';
import { makePhone } from './helpers.ts';

test('no timer', () => {
  const { db } = makePhone('a');
  assert.equal(readRest(db, 0), null);
  assert.equal(addRest(db, 0, 15), null);
  assert.equal(readRest(db, 0), null);
});
test('start, count down, end', () => {
  const { db } = makePhone('a');
  assert.deepEqual(startRest(db, 1000, 90), { endsAt: 91_000, totalS: 90 });
  const rest = readRest(db, 31_000)!;
  assert.deepEqual(rest, { endsAt: 91_000, totalS: 90 });
  assert.equal(remainingS(rest, 31_000), 60);
  assert.equal(remainingS(rest, 90_500), 1);
  assert.equal(remainingS(rest, 99_000), 0);
  assert.equal(readRest(db, 91_000), null);
});
test('add and take away time', () => {
  const { db } = makePhone('a');
  startRest(db, 1000, 90);
  assert.deepEqual(addRest(db, 2000, 15), { endsAt: 106_000, totalS: 105 });
  assert.deepEqual(readRest(db, 2000), { endsAt: 106_000, totalS: 105 });
  assert.equal(addRest(db, 2000, -200), null);
  assert.equal(readRest(db, 2000), null);
});
test('stop, and unreadable values', () => {
  const { db } = makePhone('a');
  startRest(db, 1000, 90); stopRest(db);
  assert.equal(readRest(db, 1000), null);
  for (const bad of ['broken', '{}', 'null', '5']) { setSetting(db, 'rest', bad); assert.equal(readRest(db, 0), null, bad); }
});
test('the rest of the exercise wins, also 0', () => {
  assert.deepEqual([restSecondsFor(null, 120), restSecondsFor(60, 120), restSecondsFor(0, 120)], [120, 60, 0]);
});
