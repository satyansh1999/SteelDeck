import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WorkoutFilter } from '../src/analytics/workoutFilter.ts';
import { readAnalysis } from '../src/repo/analysisRepo.ts';
import { foundTotals } from '../src/repo/historySearch.ts';
import { countPlain, FILTERS, input, mixedPhone } from './sectionsHelpers.ts';

const near = (a: number, b: number, text: string) => assert.ok(Math.abs(a - b) < 0.011, `${text}: ${a} is not ${b}`);

test('V.9 "See workouts" finds exactly the number that was shown', () => {
  const { db, workouts } = mixedPhone(170, 2.5, 9);
  let opened = 0;
  const totals = (see: WorkoutFilter) => { opened++; return foundTotals(db, '', see); };
  for (const time of ['4w', '3m', '6m', 'all'] as const) {
    for (const filter of FILTERS) {
      const analysis = readAnalysis(db, input({ time, filter }));
      if (analysis.state !== 'ready') continue;
      const s = analysis.sections;
      const name = `${time} ${JSON.stringify(filter)}`;
      if (s.workouts.state === 'ready') {
        assert.equal(totals(s.workouts.see!).workouts, s.workouts.total, name);
        for (const p of s.workouts.points) assert.equal(p.see ? totals(p.see).workouts : 0, p.value, name);
      }
      if (s.volume.state === 'ready') {
        near(totals(s.volume.see!).volumeKg, s.volume.total, name);
        for (const p of s.volume.points) near(p.see ? totals(p.see).volumeKg : 0, p.value!, name);
      }
      if (s.strength.state === 'ready') {
        for (const row of s.strength.rows) {
          // The number is a weight, so it is the workouts with the exercise that must be there.
          for (const { see } of [row, ...row.points]) {
            if (!see) continue;
            assert.deepEqual(see.exerciseIds, [row.key]);
            const { workouts: found } = totals(see);
            assert.ok(found > 0, name);
            assert.equal(found, countPlain(workouts, { ...filter, exerciseIds: [row.key] }, see.from!, see.to!).workouts, name);
          }
        }
      }
      if (s.muscles.state === 'ready') {
        for (const row of s.muscles.rows) {
          const sets = row.see ? totals(row.see).sets : 0;
          assert.equal(Math.round((sets / s.muscles.weeks) * 10) / 10, row.value, name);
        }
      }
      if (s.muscle_time.state === 'ready') {
        assert.equal(totals(s.muscle_time.see!).sets, s.muscle_time.total, name);
        for (const p of s.muscle_time.points) assert.equal(p.see ? totals(p.see).sets : 0, p.value, name);
      }
      if (s.changes.state === 'ready') {
        for (const { see, detail, key } of s.changes.rows) {
          const now = Number(/to ([\d.]+) sets/.exec(detail)?.[1]);
          // "new" says no number; without a set now all 8 weeks are opened.
          if (Number.isNaN(now)) assert.ok(totals(see).sets > 0);
          else if (now > 0) assert.equal(Math.round((totals(see).sets / 4) * 10) / 10, now, `${name} ${key}`);
          else assert.ok(totals(see).sets >= 4);
        }
      }
    }
  }
  assert.ok(opened > 1000, `${opened}`);
});

test('P16 500 workouts and 9,000 sets in less than 200 ms', () => {
  const { db, workouts } = mixedPhone(500, 2, 21);
  const n = workouts.reduce((sum, w) => sum + w.sets.length, 0);
  assert.ok(n >= 9000, `${n} sets that count`);
  readAnalysis(db, input({ time: '4w' }));
  for (const time of ['3m', 'all'] as const) {
    for (const filter of [FILTERS[0], FILTERS[3]]) {
      // The fastest of five: the others also measure what else the computer does.
      const ms = Math.min(...Array.from({ length: 5 }, () => {
        const start = performance.now();
        readAnalysis(db, input({ time, filter }));
        return performance.now() - start;
      }));
      assert.ok(ms < 200, `${time}: ${ms} ms`);
    }
  }
});
