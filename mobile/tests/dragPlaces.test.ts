import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dragTo, edgeSpeed, GAP, groupOf, intoView, PADDING, placesOf, sameKeys, scrollOn, type DragShape,
} from '../src/components/ui/dragPlaces.ts';

/** hint, heading, the rows, heading below. */
function shapeOf(rows: Record<string, number>): DragShape {
  const names = Object.keys(rows);
  return {
    keys: ['hint', 'shown', ...names, 'hidden', 'z'], first: 2, count: names.length,
    heights: { hint: 40, shown: 30, hidden: 30, z: 64, ...rows },
  };
}
const START = 40 + GAP + 30 + GAP;
const EQUAL = shapeOf({ a: 64, b: 64, c: 64, d: 64 });
/** c is open, d has a long text. */
const MIXED = shapeOf({ a: 64, b: 90, c: 130, d: 200 });
const rowsOf = (order: readonly string[]) => order.slice(2, -2).join('');

test('places: one below the other with a gap, whatever the heights', () => {
  const { tops, height } = placesOf(MIXED.keys, MIXED.heights);
  assert.deepEqual(tops, { hint: 0, shown: 48, a: START, b: START + 72, c: START + 170, d: START + 308, hidden: START + 516, z: START + 554 });
  assert.equal(height, START + 554 + 64);
  assert.deepEqual(placesOf([], {}), { tops: {}, height: 0 });
  assert.deepEqual(groupOf(MIXED), { top: START, bottom: START + 508 });
  assert.deepEqual(groupOf({ ...EQUAL, count: 0 }), { top: START, bottom: START });
});

test('a small movement follows the finger and changes no place', () => {
  const at = dragTo(EQUAL, EQUAL.keys, 'b', START + 72 + 20);
  assert.equal(at.y, START + 92);
  assert.equal(at.order, EQUAL.keys);
});

test('the next place counts from the middle between two places on', () => {
  const to = (y: number, order = EQUAL.keys) => rowsOf(dragTo(EQUAL, order, 'a', START + y).order);
  assert.equal(to(36), 'abcd');
  assert.equal(to(39), 'bacd');
  assert.equal(to(72), 'bacd');
  assert.equal(to(144), 'bcad');
  const moved = dragTo(EQUAL, EQUAL.keys, 'a', START + 39).order;
  assert.equal(to(35, moved), 'bacd', 'a finger that trembles there does not make the rows jump');
  assert.equal(to(33, moved), 'abcd');
});

test('from every place to every place, with any heights, in one go and in small steps', () => {
  for (const shape of [EQUAL, MIXED, shapeOf({ a: 300, b: 64 }), shapeOf({ a: 64, b: 300 }), shapeOf({ a: 64 })]) {
    const rows = shape.keys.slice(2, -2);
    for (const key of rows) {
      for (let to = 0; to < rows.length; to++) {
        const wanted = rows.filter((k) => k !== key);
        wanted.splice(to, 0, key);
        const whole = ['hint', 'shown', ...wanted, 'hidden', 'z'];
        const from = placesOf(shape.keys, shape.heights).tops[key];
        const target = placesOf(whole, shape.heights).tops[key];
        assert.deepEqual(dragTo(shape, shape.keys, key, target).order, whole, `${key} to ${to}`);
        let order = shape.keys;
        for (let i = 1; i <= 50; i++) order = dragTo(shape, order, key, from + ((target - from) * i) / 50).order;
        assert.deepEqual(order, whole, `${key} to ${to}, slowly`);
      }
    }
  }
});

test('it stays between the first and the last place, however far the finger goes', () => {
  for (const key of ['a', 'b', 'c', 'd']) {
    const up = dragTo(MIXED, MIXED.keys, key, -5000);
    assert.equal(up.y, START);
    assert.equal(up.order[2], key);
    const down = dragTo(MIXED, MIXED.keys, key, 5000);
    assert.equal(down.y, START + 508 - MIXED.heights[key]);
    assert.equal(down.order[5], key);
  }
});

test('on any way no item is missing, none is there twice, and the others keep their order', () => {
  let order = MIXED.keys;
  for (let i = 0; i < 500; i++) {
    order = dragTo(MIXED, order, 'c', ((i * 7919) % 1400) - 300).order;
    assert.deepEqual(order.filter((k) => k !== 'c'), MIXED.keys.filter((k) => k !== 'c'));
    assert.equal(order.filter((k) => k === 'c').length, 1);
  }
  assert.ok(sameKeys(MIXED.keys, ['hint', 'shown', 'a', 'b', 'c', 'd', 'hidden', 'z']), 'the original stays');
});

test('the page scrolls near its ends, faster the closer', () => {
  assert.equal(edgeSpeed(300, 600), 0);
  assert.equal(edgeSpeed(72, 600), 0);
  assert.equal(edgeSpeed(36, 600), -300);
  assert.equal(edgeSpeed(0, 600), -600);
  assert.equal(edgeSpeed(-200, 600), -600, 'also beyond it');
  assert.equal(edgeSpeed(564, 600), 300);
  assert.equal(edgeSpeed(900, 600), 600);
  assert.equal(edgeSpeed(50, 100), 0, 'a very low page still has a middle');
  assert.equal(edgeSpeed(10, 0), 0, 'not measured yet');
});

test('scrolling stops when the first or last row that can be dragged is in view', () => {
  assert.equal(scrollOn(MIXED, 200, -600, 0.1, 300), 140);
  assert.equal(scrollOn(MIXED, 100, -600, 0.1, 300), START);
  assert.equal(scrollOn(MIXED, 20, -600, 0.1, 300), 20, 'already further up: it does not go back');
  const end = START + 508 + 2 * PADDING - 300;
  assert.equal(scrollOn(MIXED, 0, 600, 0.1, 300), 60);
  assert.equal(scrollOn(MIXED, end - 10, 600, 0.1, 300), end);
  assert.equal(scrollOn(MIXED, end + 50, 600, 0.1, 300), end + 50);
  assert.equal(scrollOn(MIXED, 0, 600, 0.1, 3000), 0, 'all of it is in view');
});

test('every place is reached by scrolling, from both ends', () => {
  const page = 300;
  let offset = 1000;
  for (let i = 0; i < 1000; i++) offset = scrollOn(MIXED, offset, -600, 1 / 60, page);
  assert.ok(offset <= PADDING + START, 'the first place is in view');
  for (let i = 0; i < 1000; i++) offset = scrollOn(MIXED, offset, 600, 1 / 60, page);
  assert.ok(offset + page >= PADDING + groupOf(MIXED).bottom, 'the last place is in view');
});

test('into view: only as far as needed', () => {
  assert.equal(intoView(200, 64, 100, 400), 100);
  assert.equal(intoView(500, 64, 100, 400), PADDING + 564 + GAP - 400);
  assert.equal(intoView(50, 64, 300, 400), PADDING + 50 - GAP);
  assert.equal(intoView(0, 64, 50, 400), PADDING - GAP);
  assert.equal(intoView(100, 900, 0, 400), PADDING + 100 - GAP, 'higher than the page: its upper end');
});
