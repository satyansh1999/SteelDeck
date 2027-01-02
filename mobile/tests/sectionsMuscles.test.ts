import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MUSCLES, type Muscle } from '../src/data/muscles.ts';
import { bucketsOf } from '../src/analytics/progressTime.ts';
import { readAnalysis } from '../src/repo/analysisRepo.ts';
import { saveSettings } from '../src/settings.ts';
import { countPlain, emptyPhone, filter, FILTERS, full, input, mixedPhone, ready, TODAY } from './sectionsHelpers.ts';

type Phone = ReturnType<typeof emptyPhone>;
const sections = (db: Phone['db'], change: Parameters<typeof input>[0] = {}) => ready(readAnalysis(db, input(change)));
const near = (a: number, b: number, text?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${text ?? ''}: ${a} is not ${b}`);
const times = (n: number, kg = 50): [number, number][] => Array.from({ length: n }, () => [kg, 8]);

test('V.8 an average week: 1 and 0.5, full weeks only', () => {
  const { db, add } = emptyPhone();
  add('2026-12-09', [['bench', times(12)]]);
  add('2026-12-22', [['bench', times(20)], ['pushdown', times(5)]]);
  add(TODAY, [['bench', times(9)], ['row', times(9)]]);
  const shown = full(sections(db).muscles);
  const values = Object.fromEntries(shown.rows.map((r) => [r.key, r.value]));
  assert.deepEqual([values.chest, values.shoulders, values.triceps, values.back], [10.7, 5.3, 7, 0], 'over 3 weeks, without the running one');
  assert.deepEqual([shown.from, shown.to, shown.weeks, shown.note], ['2026-12-07', '2026-12-27', 3, null]);
  assert.deepEqual(shown.rows.map((r) => r.key).slice(-3), ['shoulders', 'triceps', 'chest']);
  assert.deepEqual(shown.rows.map((r) => r.key).slice(0, 8), MUSCLES.filter((m) => !['chest', 'shoulders', 'triceps'].includes(m)), 'equal ones in the order of MUSCLES');
  assert.deepEqual([shown.number.value, shown.number.unit, shown.detail], ['1 of 11', 'muscles', 'with 10 or more sets a week']);
  const row = (key: Muscle) => shown.rows.find((r) => r.key === key)!;
  assert.deepEqual([row('triceps').number.value, row('triceps').number.unit, row('triceps').detail], ['7', 'sets a week', 'Triceps, 3 below your range']);
  assert.equal(row('chest').spoken, 'Chest, 10.7 sets a week, in your range');
  assert.deepEqual([row('back').see, shown.see], [null, null]);
  assert.deepEqual(row('chest').see, filter({ from: '2026-12-07', to: '2026-12-27', muscles: ['chest'] }));
  saveSettings(db, { setsMin: 4, setsMax: 5 });
  assert.equal(full(sections(db).muscles).rows.at(-1)?.detail, 'Chest, 5.7 above your range');
  const months = full(sections(db, { time: '6m' }).muscles);
  assert.deepEqual([months.from, months.weeks, months.rows.at(-1)?.value], ['2026-12-07', 3, 10.7], 'months, but still sets a week');
});

test('V.8 months: only the weeks that lie wholly in the time', () => {
  const { db, add } = emptyPhone();
  add('2026-07-01', [['bench', times(3)]]);
  add('2026-08-01', [['bench', times(30)]]); // a Saturday: its week began in July
  add('2026-08-05', [['bench', times(21)]]);
  const shown = full(sections(db, { time: '6m' }).muscles);
  assert.deepEqual([shown.from, shown.to, shown.weeks], ['2026-08-03', '2026-12-27', 21]);
  assert.equal(shown.rows.at(-1)?.value, 1);
});

test('V.8 the running week if there is no other', () => {
  const { db, add } = emptyPhone();
  add('2026-12-29', [['bench', times(3)]], { routine: 'push' });
  const shown = full(sections(db).muscles);
  assert.deepEqual([shown.note, shown.from, shown.to, shown.weeks], ['This week so far', '2026-12-28', '2027-01-03', 1]);
  assert.deepEqual(shown.rows.at(-1)?.number, { value: '3', unit: 'sets', spoken: '3 sets' });
  const routine = full(sections(db, { filter: filter({ routineIds: ['push'] }) }).muscles);
  assert.deepEqual([routine.range, routine.number.value, routine.number.unit, routine.rows.at(-1)?.detail], [null, '3', 'sets', 'Chest']);
});

test('V.8 the range only without a routine or exercise filter', () => {
  const { db, add } = emptyPhone();
  add('2026-12-22', [['bench', times(4)]], { routine: 'push' });
  const ranges = (change: Parameters<typeof filter>[0], time: '3m' | '6m' = '3m') => {
    const s = sections(db, { filter: filter(change), time });
    return [full(s.muscles).range, full(s.muscle_time).range];
  };
  const range = { min: 10, max: 20 };
  assert.deepEqual(ranges({}), [range, range]);
  assert.deepEqual(ranges({ muscles: ['chest'] }), [range, range]);
  assert.deepEqual(ranges({}, '6m'), [range, null], 'it is for a week');
  assert.deepEqual(ranges({ routineIds: ['push'] }), [null, null]);
  assert.deepEqual(ranges({ exerciseIds: ['bench'] }), [null, null]);
  const two = full(sections(db, { filter: filter({ muscles: ['triceps', 'chest'] }) }).muscles);
  assert.deepEqual([two.rows.map((r) => [r.key, r.value]), two.number.value], [[['triceps', 2], ['chest', 4]], '0 of 2'], 'each as if it alone were chosen');
});

test('V.8 the same numbers as counted one by one', () => {
  const { db, workouts } = mixedPhone(170, 2.5, 9);
  for (const time of ['4w', '3m', '12m', 'all'] as const) {
    const buckets = bucketsOf(time, TODAY, workouts[0].date);
    for (const f of FILTERS) {
      const analysis = readAnalysis(db, input({ time, filter: f }));
      if (analysis.state !== 'ready') continue;
      const { muscles, muscle_time: one } = analysis.sections;
      const offered = f.muscles.length ? MUSCLES.filter((m) => f.muscles.includes(m)) : [...MUSCLES];
      assert.deepEqual(one.options, offered);
      if (muscles.state === 'ready') {
        assert.equal(muscles.rows.length, offered.length);
        for (const row of muscles.rows) {
          const { sets } = countPlain(workouts, { ...f, muscles: [row.key] }, muscles.from, muscles.to);
          assert.equal(row.value, Math.round((sets / muscles.weeks) * 10) / 10);
        }
      }
      const sum = (m: Muscle) => countPlain(workouts, { ...f, muscles: [m] }, buckets[0].from, buckets[buckets.length - 1].to).sets;
      assert.equal(sum(one.muscle), Math.max(...offered.map(sum)), 'the one with the most sets');
      if (one.state === 'empty') { assert.equal(sum(one.muscle), 0); continue; }
      one.points.forEach((p, i) => assert.equal(p.value, countPlain(workouts, { ...f, muscles: [one.muscle] }, buckets[i].from, buckets[i].to).sets));
    }
  }
});

test('V.8 one muscle over time', () => {
  const { db, add } = emptyPhone();
  add('2026-12-09', [['bench', times(5)]]);
  const first = full(sections(db).muscle_time);
  assert.deepEqual([first.muscle, first.number.value, first.number.unit, first.detail], ['chest', '1.7', 'sets a week', 'Chest, on average']);
  const month = full(sections(db, { time: '6m' }).muscle_time);
  assert.deepEqual([month.average, month.number.value, month.number.unit, month.detail], [null, '5', 'sets', 'Chest, in this time']);
  const picked = full(sections(db, { muscle: 'triceps' }).muscle_time);
  assert.deepEqual([picked.total, picked.points[9].spoken], [2.5, 'Week of 7 Dec 2026, 2.5 sets']);
  const none = sections(db, { muscle: 'back' }).muscle_time;
  assert.ok(none.state === 'empty');
  assert.deepEqual([none.text, none.options.length], ['No sets for Back in this time', 11]);
});

test('V.8 what changed', () => {
  const { db, add } = emptyPhone();
  const text = () => { const { changes } = sections(db); return changes.state === 'empty' ? changes.text : changes.rows.map((r) => `${r.name} ${r.text}: ${r.detail}`); };
  add('2026-11-09', [['squat', times(2)]]);
  assert.equal(text(), 'Shows after 8 full weeks', '7 weeks');
  add('2026-11-06', [['row', times(8)]]); // 8 full weeks back: from Monday, 2 November
  assert.deepEqual(text(), ['Back -2: 2 to 0 sets a week', 'Biceps -1: 1 to 0 sets a week', 'Forearms -1: 1 to 0 sets a week']);
  add(TODAY, [['row', times(40)]]);
  assert.equal((text() as string[]).length, 3, 'the running week does not count');
  add('2026-12-01', [['row', times(5)], ['bench', times(14)]]);
  assert.deepEqual(text(), ['Chest +3.5: new', 'Shoulders +1.8: new', 'Triceps +1.8: new'], 'less than one set a week is no change');
  add('2026-12-02', [['plank', Array.from({ length: 12 }, () => ({ seconds: 30 }))], ['row', times(3)]]);
  const { changes } = sections(db, { time: '4w' });
  assert.ok(changes.state === 'ready');
  assert.deepEqual(changes.rows.map((r) => r.key), ['chest', 'core', 'shoulders'], 'at most 3');
  assert.equal(changes.rows[0].spoken, 'Chest, 3.5 sets a week more, new');
  assert.deepEqual(changes.rows[0].see, filter({ from: '2026-11-30', to: '2026-12-27', muscles: ['chest'] }));
  assert.deepEqual(sections(db, { filter: filter({ muscles: ['quads', 'glutes'] }), time: '3m' }).changes,
    { subtitle: 'Last 4 full weeks against the 4 before', state: 'empty', text: 'About the same as before' });
});

test('V.8 what changed: none left now opens all 8 weeks', () => {
  const { db, add } = emptyPhone();
  add('2026-11-03', [['squat', times(6)]]);
  add('2026-12-22', [['squat', times(2)], ['curl', times(20)]]);
  const { changes } = sections(db);
  assert.ok(changes.state === 'ready');
  assert.deepEqual(changes.rows.map((r) => [r.key, r.change, r.see.from]), [['biceps', 5, '2026-11-30'], ['quads', -1, '2026-11-30']]);
  const gone = sections(db, { filter: filter({ exerciseIds: ['squat'] }) }).changes;
  assert.ok(gone.state === 'ready' && gone.rows[0].detail === '1.5 to 0.5 sets a week');
  add('2026-11-04', [['plank', Array.from({ length: 8 }, () => ({ seconds: 30 }))]]);
  const core = sections(db).changes;
  assert.ok(core.state === 'ready');
  const row = core.rows.find((r) => r.key === 'core')!;
  assert.deepEqual([row.text, row.detail, row.see.from, row.see.to], ['-2', '2 to 0 sets a week', '2026-11-02', '2026-12-27']);
  near(row.change, -2);
});
