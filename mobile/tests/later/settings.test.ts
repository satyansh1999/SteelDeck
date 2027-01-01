import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setSetting } from '../src/db/rows.ts';
import { readSettings, saveSettings } from '../src/settings.ts';
import { makePhone } from './helpers.ts';

const DEFAULTS = { unit: 'kg', restDefault: 120, weeklyGoal: 3, stepKg: 2.5, setsMin: 10, setsMax: 20 };
test('defaults', () => assert.deepEqual(readSettings(makePhone('a').db), DEFAULTS));
test('save one, then all', () => {
  const { db } = makePhone('a');
  saveSettings(db, { weeklyGoal: 4 });
  assert.deepEqual(readSettings(db), { ...DEFAULTS, weeklyGoal: 4 });
  const all = { unit: 'lb' as const, restDefault: 90, weeklyGoal: 5, stepKg: 1.25, setsMin: 8, setsMax: 16 };
  saveSettings(db, all);
  assert.deepEqual(readSettings(db), all);
});
test('broken values give the default', () => {
  const { db } = makePhone('a');
  setSetting(db, 'weekly_goal', 'x'); setSetting(db, 'step_kg', ''); setSetting(db, 'unit', 'stone');
  assert.deepEqual(readSettings(db), DEFAULTS);
});
