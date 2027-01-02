import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_LAYOUT, LAYOUT_SETTING, hiddenOf, hide, isDefault, knownLayout, move, parseLayout, show, writeLayout, type ProgressLayout,
} from '../src/analytics/sections/layout.ts';
import { SECTIONS } from '../src/analytics/sections/types.ts';
import { getSetting, setSetting } from '../src/db/rows.ts';
import { makePhone } from './helpers.ts';

const AT_FIRST = 'workouts,volume,strength,records,muscles,muscle_time,changes,rep_ranges,top_exercises,weekdays';

test('the keys and their order never change: they are in settings and in backups', () => {
  assert.equal(LAYOUT_SETTING, 'progress_sections');
  assert.deepEqual(SECTIONS.map((s) => s.key), [...AT_FIRST.split(','), 'sets', 'length', 'balance']);
});

test('at first ten are shown and three are hidden', () => {
  const layout = parseLayout(null);
  assert.equal(writeLayout(layout), AT_FIRST);
  assert.deepEqual(hiddenOf(layout), ['sets', 'length', 'balance']);
  assert.ok(isDefault(layout));
});

test('show and hide', () => {
  let layout = hide(show(DEFAULT_LAYOUT, 'length'), 'workouts');
  assert.equal(writeLayout(layout), `${AT_FIRST.replace('workouts,', '')},length`);
  assert.deepEqual(hiddenOf(layout), ['workouts', 'sets', 'balance'], 'in the default order');
  assert.ok(!isDefault(layout));
  layout = show(layout, 'workouts');
  assert.equal(layout.at(-1), 'workouts', 'comes last, wherever it was before');
  assert.equal(show(layout, 'volume'), layout, 'a second tap changes nothing');
  assert.equal(hide(layout, 'balance'), layout);
  assert.equal(writeLayout(DEFAULT_LAYOUT), AT_FIRST, 'the original stays');
});

test('move up, down and to both ends', () => {
  const layout = parseLayout('workouts,records,volume');
  assert.equal(writeLayout(move(layout, 0, 1)), 'records,workouts,volume');
  assert.equal(writeLayout(move(layout, 0, 2)), 'records,volume,workouts');
  assert.equal(writeLayout(move(layout, 2, 0)), 'volume,workouts,records');
  assert.deepEqual(move(move(layout, 0, 2), 2, 0), layout);
  assert.equal(writeLayout(layout), 'workouts,records,volume', 'the original stays');
});

test('a move to or from a place that does not exist changes nothing', () => {
  const layout = parseLayout('workouts,records');
  for (const [from, to] of [[0, 2], [0, -1], [2, 0], [-1, 0], [1, 1], [0, NaN]]) assert.equal(move(layout, from, to), layout);
  const none: ProgressLayout = [];
  assert.equal(move(none, 0, 0), none);
});

test('unknown, double and missing keys', () => {
  const layout = parseLayout('volume,forecast,records,volume,, sets ');
  assert.equal(writeLayout(layout), 'volume,records,sets');
  assert.ok(hiddenOf(layout).includes('workouts'), 'missing means hidden, also a section of a later version');
  assert.equal(layout.length + hiddenOf(layout).length, SECTIONS.length);
});

test('what can not be read is the default', () => {
  for (const text of [null, '?', ',', ' ', 'forecast,WORKOUTS', '["workouts"]', 'toString']) assert.ok(isDefault(parseLayout(text)), String(text));
});

test('knownLayout: how a layout from a backup is stored', () => {
  assert.equal(knownLayout(''), '');
  assert.equal(knownLayout('records,volume'), 'records,volume');
  assert.equal(knownLayout('records,forecast,volume,records'), 'records,volume');
  for (const text of ['?', ',', ' ', 'forecast']) assert.equal(knownLayout(text), null, text);
});

test('all hidden and another order are remembered', () => {
  const { db } = makePhone('a');
  const save = (layout: ProgressLayout) => setSetting(db, LAYOUT_SETTING, writeLayout(layout));
  const load = () => parseLayout(getSetting(db, LAYOUT_SETTING));
  assert.ok(isDefault(load()));
  save(DEFAULT_LAYOUT.reduce(hide, DEFAULT_LAYOUT));
  assert.equal(getSetting(db, LAYOUT_SETTING), '');
  assert.deepEqual(load(), []);
  assert.deepEqual(hiddenOf(load()), SECTIONS.map((s) => s.key));
  assert.ok(!isDefault(load()));
  save(parseLayout('length,workouts'));
  assert.deepEqual(load(), ['length', 'workouts']);
});
