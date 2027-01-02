// U.* are the checks of docs/test-plans/steps-26-36.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestSet } from '../src/analytics/bestSet.ts';
import { compareWeek } from '../src/analytics/overview.ts';
import { goalText, hasUsualWeek, muscleRows, muscleText, strengthHint, strengthRow } from '../src/analytics/progress.ts';
import { recordTimeline, repRanges, shownRecords, type RecordEvent } from '../src/analytics/records.ts';
import { sessionPoints, type DoneSet } from '../src/analytics/strength.ts';
import { changeText, recordText } from '../src/analytics/summaryText.ts';
import { percentages } from '../src/components/charts/scale.ts';
import { MUSCLES } from '../src/data/muscles.ts';
import { shortDay } from '../src/format/date.ts';
import { toKg } from '../src/format/format.ts';
import { formatLength } from '../src/format/length.ts';

/** One workout per list, a day apart. */
const workouts = (...list: [number, number, number?][][]): DoneSet[] => list.flatMap((sets, w) =>
  sets.map(([weightKg, reps, durationS = 0], i) =>
    ({ weightKg, reps, durationS, workoutId: `w${w}`, localDate: `2026-12-0${w + 1}`, completedAt: w * 100 + i })));
const set = (weightKg: number, reps: number, durationS = 0) => ({ weightKg, reps, durationS });
const DATA_A = workouts(
  [[60, 8], [60, 8], [60, 8]], [[60, 10], [60, 9], [60, 8]], [[60, 12], [60, 12], [60, 12]],
  [[62.5, 8], [62.5, 8], [62.5, 8]], [[62.5, 10], [62.5, 9], [62.5, 8]]);

test('U.3 shownRecords', () => {
  const start: [number, number][] = [[60, 8], [62.5, 6]];
  assert.deepEqual(shownRecords([], 'weight_reps'), []);
  assert.ok(recordTimeline(workouts(start)).length > 0);
  assert.deepEqual(shownRecords(workouts(start), 'weight_reps'), []);
  assert.deepEqual(shownRecords(workouts(start, [[65, 5]]), 'weight_reps').map((e) => [e.weightKg, e.reps]), [[65, 5]]);
  const dip = workouts([[10, 1], [5, 5]], [[8, 8]]);
  assert.deepEqual(recordTimeline(dip).at(-1)!.kinds, ['e1rm']);
  assert.deepEqual(shownRecords(dip, 'bodyweight_reps'), []);
  assert.deepEqual(shownRecords(workouts([[0, 8]], [[0, 9]]), 'bodyweight_reps').map((e) => e.kinds), [['reps_at_weight']]);
  assert.deepEqual(shownRecords(workouts([[0, 8, 45]], [[0, 9, 60]]), 'duration'), []);
});
test('U.4 the records of data A', () => {
  assert.deepEqual(shownRecords(DATA_A, 'weight_reps').reverse().map((e) => [e.weightKg, e.reps, e.kinds]), [
    [62.5, 10, ['reps_at_weight']], [62.5, 8, ['weight']],
    [60, 12, ['e1rm', 'reps_at_weight']], [60, 10, ['e1rm', 'reps_at_weight']]]);
});

const event = (weightKg: number, reps: number): RecordEvent => ({ localDate: '2027-01-01', workoutId: 'w', weightKg, reps, kinds: ['weight'] });
const weight = (name: string, ...events: RecordEvent[]) => ({ name, tracking: 'weight_reps' as const, events });
const body = (name: string, ...events: RecordEvent[]) => ({ name, tracking: 'bodyweight_reps' as const, events });

test('U.5 recordText', () => {
  const bench = weight('Bench press', event(62.5, 11));
  const [dip, squat] = [body('Dip', event(5, 8)), weight('Squat', event(80, 5))];
  assert.equal(recordText([], 'kg'), null);
  assert.equal(recordText([weight('Bench press')], 'kg'), null);
  assert.equal(recordText([weight('Row'), bench], 'kg'), 'New record: Bench press 62.5 kg × 11');
  assert.equal(recordText([bench, dip], 'kg'), '2 new records: Bench press and Dip');
  assert.equal(recordText([bench, dip, squat], 'kg'), '3 new records: Bench press, Dip and Squat');
  assert.equal(recordText([bench, dip, squat, weight('Row', event(50, 8)), weight('Curl', event(10, 8))], 'kg'), '5 new records: Bench press, Dip and 3 more');
  assert.equal(recordText([weight('Bench press', event(62.5, 9), event(65, 5))], 'kg'), 'New record: Bench press 65 kg × 5');
  assert.equal(recordText([weight('Bench press', event(65, 5), event(65, 6))], 'kg'), 'New record: Bench press 65 kg × 6');
  assert.equal(recordText([body('Pull-up', event(0, 10))], 'kg'), 'New record: Pull-up 10 reps');
  assert.equal(recordText([dip], 'kg'), 'New record: Dip +5 kg × 8');
  assert.equal(recordText([weight('Bench press', event(toKg(140, 'lb'), 8))], 'lb'), 'New record: Bench press 140 lb × 8');
});
test('recordText counts an exercise that stands twice in the workout once', () => {
  assert.equal(recordText([weight('Bench press', event(60, 9)), weight('Bench press', event(62.5, 6))], 'kg'), 'New record: Bench press 62.5 kg × 6');
});

test('U.10 muscleRows and muscleText', () => {
  assert.deepEqual(muscleRows(new Map()).map((r) => r.muscle), [...MUSCLES]);
  const rows = muscleRows(new Map([['chest', 3], ['triceps', 1.5], ['back', 0]]));
  const place = (muscle: string) => rows.findIndex((r) => r.muscle === muscle);
  assert.ok(place('back') < place('triceps') && place('triceps') < place('chest'));
  assert.deepEqual(rows.at(-1), { muscle: 'chest', sets: 3 });
  const texts: [number, string][] = [[0, '0 of 10'], [4, '4 of 10'], [7.5, '7.5 of 10'], [10, '10'], [12, '12'], [20, '20'], [20.5, '20.5 high']];
  for (const [sets, text] of texts) assert.equal(muscleText(sets, 10, 20), text);
});
test('U.12 goalText', () => {
  assert.deepEqual([0, 2, 3, 4].map((n) => goalText(n, 3)), ['3 more to reach your goal', '1 more to reach your goal', 'Goal reached', 'Goal reached']);
});

test('U.14 strengthRow', () => {
  const row = (sets: DoneSet[], tracking: Parameters<typeof strengthRow>[1], unit: 'kg' | 'lb' = 'kg') => strengthRow(sessionPoints(sets), tracking, unit);
  const estimates = (...list: number[]) => workouts(...list.map((kg): [number, number][] => [[kg, 1]]));
  assert.equal(row(estimates(76, 80), 'weight_reps'), null);
  assert.deepEqual(row(DATA_A, 'weight_reps'), { value: '83.3 kg', change: '+7.3 kg estimated', less: false });
  assert.deepEqual(row(DATA_A, 'weight_reps', 'lb'), { value: '183.7 lb', change: '+16.1 lb estimated', less: false });
  assert.deepEqual(row(estimates(80, 84, 76), 'weight_reps'), { value: '76 kg', change: '-4 kg estimated', less: true });
  assert.deepEqual(row(estimates(80, 84, 80), 'weight_reps'), { value: '80 kg', change: 'No change', less: false });
  assert.deepEqual(row(workouts([[0, 8]], [[0, 9]], [[0, 10]]), 'bodyweight_reps'), { value: '10 reps', change: '+2 reps', less: false });
  assert.deepEqual(row(workouts([[0, 0, 45]], [[0, 0, 60]], [[0, 0, 75]]), 'duration'), { value: '1:15', change: '+0:30', less: false });
  assert.deepEqual(row(workouts([[0, 8]], [[0, 8]], [[5, 8]]), 'bodyweight_reps'), { value: '+5 kg', change: '+5 kg', less: false });
  assert.deepEqual(row(workouts([[-20, 8]], [[-20, 8]], [[-10, 8]]), 'bodyweight_reps'), { value: '-10 kg', change: '+10 kg', less: false });
});
test('strengthRow: workouts without an estimate are no points', () => {
  assert.equal(strengthRow(sessionPoints(workouts([[40, 15]], [[60, 8]], [[60, 9]])), 'weight_reps', 'kg'), null);
});
test('U.15 strengthHint', () => {
  assert.deepEqual([0, 1, 2].map(strengthHint), [
    'Do an exercise three times in 90 days and you see a line here.',
    'Two more workouts with the same exercise and you see a line here.',
    'One more workout with the same exercise and you see a line here.']);
});
test('U.16 hasUsualWeek', () => {
  const has = (first: string | null) => hasUsualWeek(first, '2027-01-02');
  assert.deepEqual([has('2026-11-30'), has('2026-12-06'), has('2026-12-07'), has(null)], [true, true, false, false]);
});
test('U.17 compareWeek with data A', () => {
  const weeks = (now: number, before: number[]) => compareWeek([
    { localDate: '2026-12-28', value: now },
    ...['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'].map((localDate, i) => ({ localDate, value: before[i] })),
  ], '2027-01-02');
  assert.deepEqual(weeks(2887.5, [1440, 1620, 2160, 1500]), { thisWeek: 2887.5, average: 1680, percent: 72 });
  assert.equal(weeks(90, [60, 60, 60, 60]).percent, 50);
});
test('U.18 formatLength', () => {
  const texts: [number, string][] = [[0, '0 min'], [21, '21 s'], [2820, '47 min'], [3599, '1 h'], [3600, '1 h'], [3900, '1 h 5 min'], [9600, '2 h 40 min']];
  for (const [seconds, text] of texts) assert.equal(formatLength(seconds), text);
});

test('U.20 changeText', () => {
  const text = (now: ReturnType<typeof set> | null, before: ReturnType<typeof set> | null, tracking: Parameters<typeof changeText>[2] = 'weight_reps') => {
    const c = changeText(now, before, tracking, 'kg');
    return [c.text, c.better];
  };
  assert.deepEqual(text(set(60, 8), null), ['First time', false]);
  assert.deepEqual(text(set(60, 8), set(60, 8)), ['Same as last time', false]);
  assert.deepEqual(text(set(62.5, 8), set(60, 8)), ['2.5 kg more than last time', true]);
  assert.deepEqual(text(set(60, 8), set(62.5, 8)), ['2.5 kg less than last time', false]);
  assert.deepEqual(text(set(60, 9), set(60, 8)), ['One rep more than last time', true]);
  assert.deepEqual(text(set(60, 10), set(60, 8)), ['2 reps more than last time', true]);
  assert.deepEqual(text(set(60, 7), set(60, 8)), ['One rep fewer than last time', false]);
  assert.deepEqual(text(set(60, 6), set(60, 8)), ['2 reps fewer than last time', false]);
  assert.deepEqual(text(set(62.5, 8), set(60, 12)), ['2.5 kg more, 4 reps fewer than last time', true]);
  assert.deepEqual(text(set(-10, 8), set(-20, 8), 'bodyweight_reps'), ['10 kg less help than last time', true]);
  assert.deepEqual(text(set(-20, 8), set(-10, 8), 'bodyweight_reps'), ['10 kg more help than last time', false]);
  assert.deepEqual(text(set(0, 0, 75), set(0, 0, 60), 'duration'), ['15 s longer than last time', true]);
  assert.deepEqual(text(set(0, 0, 60), set(0, 0, 75), 'duration'), ['15 s shorter than last time', false]);
  assert.deepEqual(text(set(0, 0, 135), set(0, 0, 60), 'duration'), ['1:15 longer than last time', true]);
  assert.deepEqual(text(null, set(60, 8)), ['Only warm-up sets', false]);
});
test('U.20 changeText: old workouts and lb', () => {
  assert.equal(changeText(set(62.5, 10), set(62.5, 8), 'weight_reps', 'kg', true).text, '2 reps more than the time before');
  assert.equal(changeText(set(60, 8), set(60, 8), 'weight_reps', 'kg', true).text, 'Same as the time before');
  assert.equal(changeText(set(toKg(140, 'lb'), 8), set(toKg(135, 'lb'), 8), 'weight_reps', 'lb').text, '5 lb more than last time');
});
test('U.21 bestSet', () => {
  assert.deepEqual(bestSet([set(62.5, 6), set(60, 10)], 'weight_reps'), set(60, 10));
  // 60 × 15 counts like 60 × 12 = 84: less than 62.5 × 11 = 85.4, more than 62.5 × 10 = 83.3.
  assert.deepEqual(bestSet([set(60, 15), set(62.5, 11)], 'weight_reps'), set(62.5, 11));
  assert.deepEqual(bestSet([set(62.5, 10), set(60, 15)], 'weight_reps'), set(60, 15));
  const [first, second] = [set(60, 8), set(60, 8)];
  assert.equal(bestSet([first, second], 'weight_reps'), first);
  assert.equal(bestSet([], 'weight_reps'), null);
});
test('U.22 percent of the rep ranges', () => {
  const thirds = percentages([1, 1, 1]);
  assert.ok(thirds.every(Number.isInteger));
  assert.equal(thirds.reduce((a, b) => a + b), 100);
  assert.deepEqual(percentages([3, 12, 0]), [20, 80, 0]);
  const last4Weeks = [...DATA_A.slice(3), ...workouts([[80, 5], [80, 5], [80, 5]])];
  assert.deepEqual(percentages(Object.values(repRanges(last4Weeks))), [20, 80, 0]);
});
test('U.24 shortDay', () => {
  assert.equal(shortDay('2026-12-31'), '31 Dec');
  assert.equal(shortDay('2026-02-30'), '2026-02-30');
});
