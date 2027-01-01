import type { Db } from './db/db.ts';
import { setSetting } from './db/rows.ts';
import { toKg, type Unit } from './format/format.ts';

export interface Settings { unit: 'kg' | 'lb'; restDefault: number; weeklyGoal: number; stepKg: number; setsMin: number; setsMax: number }

const KEYS: Record<keyof Settings, string> = {
  unit: 'unit', restDefault: 'rest_default', weeklyGoal: 'weekly_goal',
  stepKg: 'step_kg', setsMin: 'sets_min', setsMax: 'sets_max',
};

/** One query for all of them, because every weight on screen asks for the unit. */
export function readSettings(db: Db): Settings {
  const keys = Object.values(KEYS);
  const rows = db.all<{ key: string; value: string }>(
    `SELECT key, value FROM settings WHERE key IN (${keys.map(() => '?').join(', ')})`, keys);
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const number = (key: keyof Settings, fallback: number): number => {
    const text = stored.get(KEYS[key])?.trim();
    const value = text ? Number(text) : NaN;
    // Each of them is an amount, so 0 or less is as broken as a word.
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    unit: stored.get(KEYS.unit) === 'lb' ? 'lb' : 'kg',
    restDefault: number('restDefault', 120),
    weeklyGoal: number('weeklyGoal', 3),
    stepKg: number('stepKg', 2.5),
    setsMin: number('setsMin', 10),
    setsMax: number('setsMax', 20),
  };
}

export function saveSettings(db: Db, change: Partial<Settings>): void {
  for (const key of Object.keys(KEYS) as (keyof Settings)[]) {
    const value = change[key];
    if (value !== undefined) setSetting(db, KEYS[key], String(value));
  }
}

/** The weight steps to choose from, in the unit itself. */
export const STEPS: Record<Unit, readonly number[]> = { kg: [1.25, 2.5, 5], lb: [2.5, 5, 10] };

/** Which of STEPS[unit] is stored. -1 if it is none of them. */
export function stepIndex(stepKg: number, unit: Unit): number {
  return STEPS[unit].findIndex((step) => Math.abs(toKg(step, unit) - stepKg) < 0.001);
}

/**
 * What to save for another unit. 2.5 kg would be 5.51 lb, which no plate has, so the step becomes
 * the one in the same place of the other list. Going back gives the old one again.
 */
export function changeUnit(now: Settings, unit: Unit): Partial<Settings> {
  const index = stepIndex(now.stepKg, now.unit);
  return index < 0 ? { unit } : { unit, stepKg: toKg(STEPS[unit][index], unit) };
}
