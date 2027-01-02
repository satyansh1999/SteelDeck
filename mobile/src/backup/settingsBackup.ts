// The settings in a backup. A restore treats them like everything else: what was chosen on this phone
// stays, and what was not comes from the file, each choice by itself. They are never worth more than the
// workouts: one that is broken loses only itself, and none of them lets a backup or a restore fail.
import { readTime } from '../analytics/progressTime.ts';
import { knownLayout, LAYOUT_SETTING } from '../analytics/sections/layout.ts';
import { FREQUENCIES, FREQUENCY_KEY, KEEP_KEY, MAX_KEEP } from '../autoBackup/settings.ts';
import { checkSets } from '../components/settings/settingsTexts.ts';
import { MUSCLES } from '../data/muscles.ts';
import type { Db } from '../db/db.ts';
import { getSetting, setSetting, type Env } from '../db/rows.ts';
import { readSettings, stepIndex } from '../settings.ts';
import { modeOf, themeKeyOf } from '../themes.ts';
import { successorOf } from './merging.ts';

/** The text as it is stored, or null if this version can't use it. */
type Check = (text: string, env: Env) => string | null;

const wholeUpTo = (max: number): Check => (text) => {
  const value = /^\d+$/.test(text) ? Number(text) : 0;
  return value >= 1 && value <= max ? String(value) : null;
};
const oneOf = (values: readonly string[]): Check => (text) => (values.includes(text) ? text : null);
/** For a reader that turns what it does not know into the default. */
const readBy = (read: (text: string) => string): Check => (text) => (read(text) === text ? text : null);

/** What is in a backup. Everything the app stores is here or in LEFT_OUT: tests/settingsBackup.test.ts looks for it. */
const CHECKS: Record<string, Check> = {
  theme_mode: readBy(modeOf),
  color_theme: readBy(themeKeyOf),
  unit: oneOf(['kg', 'lb']),
  step_kg: (text) => (stepIndex(Number(text), 'kg') >= 0 || stepIndex(Number(text), 'lb') >= 0 ? String(Number(text)) : null),
  weekly_goal: wholeUpTo(7),
  sets_min: wholeUpTo(Number.MAX_SAFE_INTEGER),
  sets_max: wholeUpTo(Number.MAX_SAFE_INTEGER),
  progress_time: readBy(readTime),
  // After a merge it is the one that stayed.
  progress_exercise: (text, env) => {
    const id = successorOf(env, 'exercises', text);
    return env.db.get('SELECT 1 FROM exercises WHERE id = ? AND deleted_at IS NULL', [id]) ? id : null;
  },
  progress_muscle: oneOf(MUSCLES),
  [LAYOUT_SETTING]: knownLayout,
  [FREQUENCY_KEY]: oneOf(FREQUENCIES),
  [KEEP_KEY]: wholeUpTo(MAX_KEEP),
};
export const BACKED_UP: readonly string[] = Object.keys(CHECKS);

/**
 * What belongs to this phone only. The automatic backup is one of them: a restore must never turn it on,
 * and its folder and files are not on another phone.
 */
export const LEFT_OUT: readonly string[] = ['device_id', 'last_backup_at', 'expiry_notice'];
export const isLeftOut = (key: string): boolean =>
  LEFT_OUT.includes(key) || (key.startsWith('auto_backup_') && !BACKED_UP.includes(key));

/** Two keys that are one choice: alone they could contradict what the phone has. */
const TOGETHER: readonly (readonly string[])[] = [['unit', 'step_kg'], ['sets_min', 'sets_max']];
const CHOICES = [...TOGETHER, ...BACKED_UP.filter((key) => !TOGETHER.flat().includes(key)).map((key) => [key])];

function checked(env: Env, key: string, value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try { return CHECKS[key](value, env); } catch { return null; }
}

/** What the user has chosen on this phone. A default is not in it, so that it never becomes a choice. */
export function chosenSettings(env: Env): Record<string, string> {
  const chosen: Record<string, string> = {};
  for (const key of BACKED_UP) {
    const value = checked(env, key, getSetting(env.db, key));
    if (value !== null) chosen[key] = value;
  }
  return chosen;
}

/** Leaves out what makes no sense next to the other half of its choice, or next to its default. */
function dropContradictions(db: Db, values: Map<string, string>): void {
  const step = values.get('step_kg');
  // 5 lb is no step for kg. The other way round older versions did store it.
  if (step && values.get('unit') !== 'lb' && stepIndex(Number(step), 'kg') < 0) values.delete('step_kg');
  const { setsMin, setsMax } = readSettings(db);
  if (!('min' in checkSets(values.get('sets_min') ?? String(setsMin), values.get('sets_max') ?? String(setsMax)))) {
    values.delete('sets_min');
    values.delete('sets_max');
  }
}

/**
 * Takes over what is not chosen on this phone. Returns how many settings that were. Call it inside the
 * transaction of the restore, after its rows. settings: from the file, so it can be anything.
 */
export function restoreSettings(env: Env, settings: unknown): number {
  if (typeof settings !== 'object' || settings === null) return 0;
  const own = chosenSettings(env);
  const values = new Map<string, string>();
  for (const choice of CHOICES) {
    if (choice.some((key) => Object.hasOwn(own, key))) continue;
    for (const key of choice) {
      const value = Object.hasOwn(settings, key) ? checked(env, key, (settings as Record<string, unknown>)[key]) : null;
      if (value !== null) values.set(key, value);
    }
  }
  dropContradictions(env.db, values);
  for (const [key, value] of values) setSetting(env.db, key, value);
  return values.size;
}
