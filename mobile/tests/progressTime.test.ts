import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bucketLabel, bucketsOf, bucketTitle, FIRST_TIME, historyRange, historyTimeOf, PROGRESS_TIMES, rangeOf, readTime, timeText, type ProgressTime,
} from '../src/analytics/progressTime.ts';
import { addDays, weekStart } from '../src/analytics/strength.ts';

const LONG_AGO = '2020-03-04';
const SATURDAY = '2027-01-02';

test('V.1 the days of 4.1 on 2 Jan 2027', () => {
  const days = (time: ProgressTime, first = LONG_AGO) => {
    const buckets = bucketsOf(time, SATURDAY, first);
    return [buckets[0].kind, buckets.length, buckets[0].from, buckets.at(-1)?.to];
  };
  assert.deepEqual(days('4w'), ['week', 4, '2026-12-07', '2027-01-03']);
  assert.deepEqual(days('3m'), ['week', 13, '2026-10-05', '2027-01-03']);
  assert.deepEqual(days('6m'), ['month', 6, '2026-08-01', '2027-01-31']);
  assert.deepEqual(days('12m'), ['month', 12, '2026-02-01', '2027-01-31']);
  assert.deepEqual(days('all', '2026-10-05'), ['week', 13, '2026-10-05', '2027-01-03'], 'just inside 3 months');
  assert.deepEqual(days('all', '2026-12-16'), ['week', 3, '2026-12-14', '2027-01-03']);
  assert.deepEqual(days('all', '2026-10-04'), ['month', 4, '2026-10-01', '2027-01-31'], 'one day more: months');
  assert.deepEqual(days('all', '2024-02-29'), ['month', 36, '2024-02-01', '2027-01-31'], 'exactly 36 months');
  assert.deepEqual(days('all', '2023-10-10'), ['month', 36, '2024-02-01', '2027-01-31'], '40 months: the latest 36');
  assert.deepEqual(days('all', SATURDAY), ['week', 1, '2026-12-28', '2027-01-03']);
  assert.deepEqual(days('all', '2027-02-20'), ['week', 1, '2026-12-28', '2027-01-03'], 'a first workout after today');
});

test('V.1 a Monday, a Sunday and 29 February', () => {
  const edge = (time: ProgressTime, today: string) => [rangeOf(time, today, LONG_AGO).from, rangeOf(time, today, LONG_AGO).to];
  assert.deepEqual(edge('4w', '2027-01-04'), ['2026-12-14', '2027-01-10']);
  assert.deepEqual(edge('4w', '2027-01-03'), ['2026-12-07', '2027-01-03']);
  assert.deepEqual(edge('3m', '2028-02-29'), ['2027-12-06', '2028-03-05']);
  assert.deepEqual(edge('6m', '2028-02-29'), ['2027-09-01', '2028-02-29']);
  assert.deepEqual(edge('12m', '2028-02-29'), ['2027-03-01', '2028-02-29']);
});

test('V.1 no gaps, no overlap, whole weeks and months, one running', () => {
  for (const today of [SATURDAY, '2027-01-03', '2027-01-04', '2028-02-29', '2027-12-31', '2026-03-29']) {
    for (const first of [LONG_AGO, addDays(today, -300), addDays(today, -40), today]) {
      for (const { value } of PROGRESS_TIMES) {
        const buckets = bucketsOf(value, today, first);
        buckets.forEach((b, i) => {
          const where = `${value} ${today} ${first} ${b.from}`;
          if (i > 0) assert.equal(b.from, addDays(buckets[i - 1].to, 1), where);
          if (b.kind === 'week') assert.deepEqual([b.from, b.to], [weekStart(b.from), addDays(b.from, 6)], where);
          else assert.deepEqual([b.from.slice(8), addDays(b.to, 1).slice(8)], ['01', '01'], where);
          assert.equal(b.running, b.from <= today && today <= b.to, where);
          assert.equal(b.running, i === buckets.length - 1, where);
          assert.equal(b.averaged, b.to < today && b.to >= first, where);
        });
      }
    }
  }
});

test('V.1 the stored time, and the days for History', () => {
  assert.equal(FIRST_TIME, '3m');
  assert.deepEqual([null, '', '2y', '4W', '4w', 'all'].map(readTime), ['3m', '3m', '3m', '3m', '4w', 'all']);
  assert.deepEqual(historyRange('all', SATURDAY), { from: null, to: null });
  for (const time of ['4w', '3m', '6m', '12m'] as const) assert.deepEqual(historyRange(time, SATURDAY), rangeOf(time, SATURDAY, LONG_AGO));
  for (const { value } of PROGRESS_TIMES) {
    const { from, to } = historyRange(value, SATURDAY);
    assert.equal(historyTimeOf(from, to, SATURDAY), value);
  }
  assert.equal(historyTimeOf('2026-12-14', '2026-12-20', SATURDAY), null);
  assert.equal(historyTimeOf('2026-12-07', null, SATURDAY), null);
});

test('V.1 the names of times and buckets', () => {
  const week = { kind: 'week', from: '2026-12-14', running: false } as const;
  const month = { kind: 'month', from: '2026-12-01', running: false } as const;
  assert.deepEqual([bucketTitle(week), bucketLabel(week)], ['Week of 14 Dec 2026', '14 Dec']);
  assert.deepEqual([bucketTitle(month), bucketLabel(month)], ['December 2026', 'Dec']);
  assert.equal(bucketTitle({ ...week, running: true }), 'This week so far');
  assert.equal(bucketTitle({ ...month, running: true }), 'This month so far');
  assert.equal(timeText('3m', SATURDAY, LONG_AGO), '3 months');
  assert.equal(timeText('all', SATURDAY, '2024-02-29'), 'All');
  assert.equal(timeText('all', SATURDAY, '2024-01-31'), 'Latest 36 months');
});
