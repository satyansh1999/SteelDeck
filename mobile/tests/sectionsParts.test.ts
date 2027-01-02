// The sections of 2.2, compared with a simple count over the rows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bucketsOf } from '../src/analytics/progressTime.ts';
import { SECTIONS } from '../src/analytics/sections/types.ts';
import { NO_ROUTINE, type WorkoutFilter } from '../src/analytics/workoutFilter.ts';
import { saveRow } from '../src/db/rows.ts';
import { formatLength } from '../src/format/length.ts';
import { readAnalysis } from '../src/repo/analysisRepo.ts';
import { foundTotals } from '../src/repo/historySearch.ts';
import { saveSettings } from '../src/settings.ts';
import { emptyPhone, filter, FILTERS, full, input, mixedPhone, plainShare, ready, TODAY, type Plain, type PlainWorkout } from './sectionsHelpers.ts';

const TIMES = ['4w', '3m', '6m', '12m', 'all'] as const;
const near = (a: number, b: number, text = '') => assert.ok(Math.abs(a - b) < 1e-6, `${text}: ${a} is not ${b}`);
const total = (list: number[]) => list.reduce((n, v) => n + v, 0);
const MIN = 60_000;

/** Workouts between two days that the filter finds, each with its sets that match. */
function found(workouts: PlainWorkout[], f: WorkoutFilter, from: string, to: string) {
  return workouts.filter((w) => w.date >= from && w.date <= to)
    .filter((w) => !f.routineIds.length || f.routineIds.includes(w.routine ?? NO_ROUTINE))
    .map((w) => ({ ...w, sets: w.sets.filter((s) => plainShare(f, s) > 0) }))
    .filter((w) => w.sets.length > 0 || f.muscles.length + f.exerciseIds.length === 0);
}
const GROUP: Record<string, string> = { chest: 'push', shoulders: 'push', triceps: 'push', back: 'pull', biceps: 'pull', forearms: 'pull', quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', core: 'core' };

/** No number on the screen or in a shape is broken. */
function healthy(value: unknown, where = ''): void {
  if (typeof value === 'number') assert.ok(Number.isFinite(value) && !Object.is(value, -0), `${where}: ${value}`);
  else if (typeof value === 'string') assert.doesNotMatch(value, /NaN|Infinity|undefined|null|(^|[ ,])-0( |$)/, where);
  else if (value && typeof value === 'object') for (const [key, v] of Object.entries(value)) healthy(v, `${where}.${key}`);
}

/** Lengths of all kinds: 0, less than 0, just 5 hours, a little more, days, and normal ones. */
function withLengths(phone: ReturnType<typeof mixedPhone>) {
  const lengths = new Map<string, number>();
  const odd = [0, -5 * MIN, 300 * MIN, 300 * MIN + 1, 3000 * MIN];
  phone.db.transaction(() => phone.workouts.forEach(({ id }, i) => {
    const ms = i % 9 === 4 ? odd[i % 5] : (25 + (i * 37) % 80) * MIN + i * 1000;
    const row = phone.db.get<{ started_at: number }>('SELECT started_at FROM workouts WHERE id = ?', [id])!;
    saveRow(phone.env, 'workouts', { id, ended_at: row.started_at + ms });
    lengths.set(id, ms);
  }));
  return lengths;
}

test('the same as counted one by one, for all times and filters', () => {
  const phone = mixedPhone(170, 2.5, 9);
  const { db, workouts } = phone;
  const lengths = withLengths(phone);
  let compared = 0;
  for (const time of TIMES) {
    const buckets = bucketsOf(time, TODAY, workouts[0].date);
    for (const f of FILTERS) {
      const analysis = readAnalysis(db, input({ time, filter: f }));
      if (analysis.state !== 'ready') continue;
      compared++;
      const s = analysis.sections;
      const name = `${time} ${JSON.stringify(f)}`;
      assert.deepEqual(Object.keys(s), SECTIONS.map((x) => x.key));
      healthy(s, name);
      const mine = found(workouts, f, analysis.from, analysis.to);
      const sets: [Plain, number][] = mine.flatMap((w) => w.sets.map((x): [Plain, number] => [x, plainShare(f, x)]));
      const count = (test: (x: Plain) => boolean) => total(sets.filter(([x]) => test(x)).map(([, share]) => share));

      const days = full(s.weekdays);
      assert.deepEqual(days.rows.map((r) => r.value), [1, 2, 3, 4, 5, 6, 0].map((day) => mine.filter((w) => new Date(`${w.date}T12:00:00`).getDay() === day).length), name);

      if (sets.length === 0) {
        for (const key of ['sets', 'top_exercises', 'balance'] as const) assert.deepEqual(s[key], { state: 'empty', text: 'No sets in this time' });
      } else {
        const over = full(s.sets);
        const each = buckets.map((b) => total(found(workouts, f, b.from, b.to).flatMap((w) => w.sets.map((x) => plainShare(f, x)))));
        assert.deepEqual(over.points.map((p) => p.value), each, name);
        assert.equal(over.total, total(each));
        if (each.length > 2) near(over.average!, total(each.slice(0, -1)) / (each.length - 1), name);

        const top = full(s.top_exercises);
        const names = [...new Set(sets.map(([x]) => x.exercise))]
          .map((e) => ({ key: e.id, name: e.name, value: count((x) => x.exercise === e) }))
          .sort((a, b) => b.value - a.value || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
        assert.deepEqual(top.rows.map(({ key, name: n, value }) => ({ key, name: n, value })), names, name);

        const balance = full(s.balance);
        assert.deepEqual(balance.rows.map((r) => r.value), ['push', 'pull', 'legs', 'core'].map((g) => count((x) => GROUP[x.exercise.main] === g)), name);
        assert.equal(total(balance.rows.map((r) => r.value)), over.total, 'the same sets as in Sets over time');
      }

      const ranges = [[1, 5], [6, 12], [13, 999]].map(([a, b]) => count((x) => x.exercise.tracking !== 'duration' && x.reps >= a && x.reps <= b));
      if (total(ranges) === 0) assert.equal(s.rep_ranges.state, 'empty');
      else assert.deepEqual(full(s.rep_ranges).rows.map((r) => r.value), ranges, name);

      for (const part of [s.rep_ranges, s.balance]) {
        if (part.state !== 'ready') continue;
        assert.equal(total(part.rows.map((r) => Number(/^(\d+)%$/.exec(r.text)![1]))), 100, name);
      }

      const good = (list: PlainWorkout[]) => list.map((w) => lengths.get(w.id)!).filter((ms) => ms > 0 && ms <= 300 * MIN);
      const mean = (list: number[]) => (list.length === 0 ? null : total(list) / list.length / MIN);
      if (good(mine).length === 0) { assert.equal(s.length.state, 'empty'); continue; }
      const length = full(s.length);
      length.points.forEach((p, i) => {
        const wanted = mean(good(found(workouts, f, buckets[i].from, buckets[i].to)));
        if (wanted === null) assert.equal(p.value, null, name);
        else near(p.value!, wanted, name);
      });
      const before = buckets.filter((b) => !b.running);
      const filled = before.filter((b) => good(found(workouts, f, b.from, b.to)).length > 0).length;
      const basis = filled >= 2 ? good(before.flatMap((b) => found(workouts, f, b.from, b.to))) : good(mine);
      assert.equal(length.average === null, filled < 2, name);
      assert.equal(length.workouts, basis.length, name);
      assert.equal(length.number.value, formatLengthOf(mean(basis)!), name);
    }
  }
  assert.ok(compared > 60, `${compared}`);
});
const formatLengthOf = (minutes: number) => formatLength(Math.round(minutes * 60));

test('"See workouts" finds exactly the number that was shown', () => {
  const phone = mixedPhone(170, 2.5, 9);
  withLengths(phone);
  const { db } = phone;
  let [lengths, hidden, groups] = [0, 0, 0];
  for (const time of TIMES) {
    for (const f of FILTERS) {
      const analysis = readAnalysis(db, input({ time, filter: f }));
      if (analysis.state !== 'ready') continue;
      const { sets, top_exercises: top, balance, length, weekdays, rep_ranges: ranges } = analysis.sections;
      const name = `${time} ${JSON.stringify(f)}`;
      if (sets.state === 'ready') {
        assert.equal(foundTotals(db, '', sets.see!).sets, sets.total, name);
        for (const p of sets.points) assert.equal(p.see ? foundTotals(db, '', p.see).sets : 0, p.value, name);
      }
      if (top.state === 'ready') assert.equal(foundTotals(db, '', top.see!).sets, top.rows[0].value, name);
      if (balance.state === 'ready') {
        assert.equal(balance.see, null);
        for (const row of balance.rows) if (row.see) { groups++; assert.equal(foundTotals(db, '', row.see).sets, row.value, name); }
      }
      for (const part of [weekdays, ranges]) if (part.state === 'ready') for (const row of [part, ...part.rows]) assert.equal(row.see, null);
      if (length.state === 'ready') {
        if (length.see) assert.equal(foundTotals(db, '', length.see).workouts, length.workouts, name);
        for (const p of length.points) {
          const shown = Number(/, (\d+) workout/.exec(p.detail)?.[1] ?? 0);
          assert.equal(shown > 0, p.value !== null);
          if (p.see) { lengths++; assert.equal(foundTotals(db, '', p.see).workouts, shown, name); } else if (p.value !== null) hidden++;
        }
      }
    }
  }
  assert.ok(lengths > 100 && hidden > 20 && groups > 50, `${lengths} ${hidden} ${groups}`);
});

const read = (phone: ReturnType<typeof emptyPhone>, change: Parameters<typeof input>[0] = {}) => ready(readAnalysis(phone.db, input(change)));
const sets = (n: number, reps = 8) => Array.from({ length: n }, (): [number, number] => [40, reps]);

test('rep ranges: borders, texts and equal ones', () => {
  const phone = emptyPhone();
  phone.add('2026-12-22', [['bench', [[60, 1], [60, 5], [60, 6], [60, 12], [60, 13], [60, 0]]], ['plank', [{ seconds: 60 }]], ['pullup', [{ reps: 9 }]]]);
  const ranges = full(read(phone).rep_ranges);
  assert.deepEqual(ranges.rows.map((r) => [r.key, r.name, r.about, r.value, r.text, r.detail, r.spoken]), [
    ['heavy', 'Heavy', '1 to 5 reps', 2, '33%', 'Heavy, 1 to 5 reps, 33%', 'Heavy, 1 to 5 reps, 2 sets, 33 percent'],
    ['medium', 'Medium', '6 to 12 reps', 3, '50%', 'Medium, 6 to 12 reps, 50%', 'Medium, 6 to 12 reps, 3 sets, 50 percent'],
    ['light', 'Light', '13 and more reps', 1, '17%', 'Light, 13 and more reps, 17%', 'Light, 13 and more reps, 1 set, 17 percent'],
  ]);
  assert.deepEqual([ranges.number, ranges.detail], [{ value: 'Medium', unit: '50%', spoken: 'Medium, 50 percent' }, '6 to 12 reps, 3 of 6 sets']);
  assert.equal(ranges.note, 'Sets without reps are not counted here.');
  // With a muscle that only helps, a set is half a set.
  const half = full(read(phone, { filter: filter({ muscles: ['triceps'] }) }).rep_ranges);
  assert.deepEqual([half.rows.map((r) => r.value), half.note], [[1, 1, 0.5], 'Sets without reps are not counted here.']);
  assert.deepEqual([half.number.value, half.number.unit, half.detail], ['Heavy and medium', undefined, '1 of 2.5 sets each']);
  phone.add('2026-12-23', [['bench', [[60, 3], [60, 15], [60, 15]]]]);
  const even = full(read(phone).rep_ranges);
  assert.deepEqual([even.number.spoken, even.detail, even.rows.map((r) => r.text)], ['3 ranges equally often', '3 of 9 sets each', ['34%', '33%', '33%']]);
});

test('training days: Monday first, and equal days', () => {
  const phone = emptyPhone();
  phone.add('2026-12-20', []); // a Sunday
  assert.deepEqual([full(read(phone).weekdays).number.value, full(read(phone).weekdays).detail], ['Sunday', '1 of 1 workout']);
  phone.add('2026-12-21', []);
  const two = full(read(phone).weekdays);
  assert.deepEqual([two.number, two.detail], [{ value: 'Monday and Sunday', spoken: 'Monday and Sunday' }, '1 of 2 workouts each']);
  assert.deepEqual([two.rows[0].spoken, two.rows[1].spoken, two.rows[6].text], ['Monday, 1 workout', 'Tuesday, 0 workouts', '1']);
  phone.add('2026-12-23', []);
  const three = full(read(phone).weekdays);
  assert.deepEqual([three.number.value, three.number.unit, three.detail], ['3 days', 'equally often', '1 of 3 workouts each']);
});

test('most trained: order, "Show all" and names that are alike', () => {
  const phone = emptyPhone();
  saveRow(phone.env, 'exercises', { id: 'a-curl', name: 'Curl', primary_muscle: 'biceps', secondary_muscles: '[]', equipment: 'other', tracking: 'weight_reps' });
  phone.add('2026-12-22', [['curl', sets(2)], ['a-curl', sets(2)], ['squat', sets(3)], ['bench', sets(2)], ['row', sets(1)]]);
  const five = full(read(phone).top_exercises);
  assert.deepEqual([five.rows.map((r) => r.key), five.more], [['squat', 'bench', 'a-curl', 'curl', 'row'], null], 'the archived squat counts');
  assert.deepEqual([five.number.spoken, five.detail, five.rows[4].text, five.rows[4].spoken], ['3 sets', 'Squat', '1 set', 'Barbell row, 1 set']);
  phone.add('2026-12-23', [['plank', [{ seconds: 30 }]]]);
  assert.equal(full(read(phone).top_exercises).more, 'Show all 6');
});

test('sets over time: large numbers and halves', () => {
  const phone = emptyPhone();
  phone.add('2026-12-08', [['bench', sets(1201)]]);
  phone.add('2026-12-15', [['bench', sets(2)]]);
  phone.add(TODAY, [['bench', sets(5)]]);
  const all = full(read(phone).sets);
  assert.deepEqual([all.number.value, all.number.spoken, all.average, all.detail], ['1,208', '1,208 sets', 401, '401 a week on average']);
  assert.equal(all.points.at(-1)?.spoken, 'This week so far, 5 sets');
  assert.equal(full(read(phone, { filter: filter({ muscles: ['triceps'] }) }).sets).points.at(-1)?.value, 2.5);
});

test('balance: main muscle only, and when "See workouts" would show another number', () => {
  const phone = emptyPhone();
  saveRow(phone.env, 'exercises', { id: 'dead', name: 'Deadlift', primary_muscle: 'back', secondary_muscles: '["hamstrings","glutes"]', equipment: 'barbell', tracking: 'weight_reps' });
  phone.add('2026-12-22', [['bench', sets(4)], ['dead', sets(3)], ['squat', sets(3)]]);
  const all = full(read(phone).balance);
  assert.deepEqual(all.rows.map((r) => [r.key, r.value, r.text]), [['push', 4, '40%'], ['pull', 3, '30%'], ['legs', 3, '30%'], ['core', 0, '0%']]);
  assert.deepEqual([all.number.spoken, all.detail, all.rows[0].detail], ['Push, 40 percent', '4 of 10 sets', 'Push, 40%']);
  // The list for the legs would count the deadlift with a half.
  assert.deepEqual(all.rows.map((r) => r.see?.muscles ?? null), [['chest', 'shoulders', 'triceps'], ['back', 'biceps', 'forearms'], null, null]);
  const glutes = full(read(phone, { filter: filter({ muscles: ['glutes'] }) }).balance);
  assert.deepEqual(glutes.rows.map((r) => [r.value, r.see]), [[0, null], [1.5, null], [1.5, null], [0, null]]);
  assert.deepEqual([glutes.number.value, glutes.detail], ['Pull and legs', '1.5 of 3 sets each']);
  const triceps = full(read(phone, { filter: filter({ muscles: ['triceps'] }) }).balance);
  assert.deepEqual([triceps.rows[0].value, triceps.rows[0].see?.muscles], [2, ['triceps']], 'not more than what the filter lets through');
});

test('workout length: what counts, gaps, the running week', () => {
  const phone = emptyPhone();
  const add = (date: string, minutes: number) => {
    const id = phone.add(date, []);
    const { t } = phone.db.get<{ t: number }>('SELECT started_at AS t FROM workouts WHERE id = ?', [id])!;
    saveRow(phone.env, 'workouts', { id, ended_at: t + minutes * MIN });
  };
  const length = () => read(phone).length;
  add('2026-12-07', 0);
  add('2026-12-08', -3);
  add('2026-12-09', 301);
  assert.deepEqual(length(), { state: 'empty', text: 'These workouts have no length to show' });
  add('2026-12-10', 300);
  const one = full(length());
  assert.deepEqual([one.number.value, one.number.spoken, one.detail, one.average, one.see], ['5 h', '5 hours', '1 workout', null, null]);
  assert.equal(one.note, '3 workouts left out: longer than 5 hours, or without a length');
  add('2026-12-22', 60);
  add('2026-12-23', 75);
  add(TODAY, 20);
  const more = full(length());
  assert.equal(more.average, 145, 'each workout counts the same; this week is not in it');
  assert.deepEqual([more.number.value, more.number.spoken, more.detail], ['2 h 25 min', '2 hours 25 minutes', 'average of 3 workouts, without this week']);
  const last = more.points.slice(-4);
  assert.deepEqual(last.map((p) => p.value), [300, null, 67.5, 20], 'a week without one is a gap');
  assert.deepEqual([last[2].number.value, last[2].detail, last[2].spoken], ['1 h 8 min', 'Week of 21 Dec 2026, 2 workouts', 'Week of 21 Dec 2026, 2 workouts, 1 hour 8 minutes on average']);
  assert.deepEqual([last[0].see, last[1].see], [null, null]);
  assert.deepEqual(last[2].see, filter({ from: '2026-12-21', to: '2026-12-27' }));
  assert.equal(last[3].detail, 'This week so far, 1 workout');
  saveSettings(phone.db, { unit: 'lb' });
  assert.deepEqual(length(), more, 'no weight in it');
});

test('workouts without a counted set', () => {
  const phone = emptyPhone();
  phone.add('2026-12-22', [['bench', [{ kg: 60, reps: 8, type: 'warmup' }]]]);
  const s = read(phone);
  assert.deepEqual([s.sets, s.top_exercises, s.balance].map((x) => x.state === 'empty' && x.text), Array(3).fill('No sets in this time'));
  assert.deepEqual(s.rep_ranges, { state: 'empty', text: 'No sets with reps in this time' });
  assert.equal(full(s.weekdays).number.value, 'Tuesday');
});
