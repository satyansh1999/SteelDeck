// What the settings say, and the check of what was typed. No React in here, so that Node can test it.
import type { Unit } from '../../format/format.ts';
import type { Mode } from '../../theme.ts';

export const MODE_NAMES: Record<Mode, string> = { system: 'System default', light: 'Light', dark: 'Dark' };
export const UNIT_NAMES: Record<Unit, string> = { kg: 'Kilograms (kg)', lb: 'Pounds (lb)' };

export function goalText(workouts: number): string {
  return workouts === 1 ? '1 workout a week' : `${workouts} workouts a week`;
}

export function setsText(min: number, max: number): string {
  return `${min} to ${max}`;
}

export function deletedText(workouts: number): string {
  return workouts === 1 ? '1 workout' : `${workouts} workouts`;
}

const counted = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** "12 entries and 4 settings were restored, 2 duplicates merged" */
export function restoredText(rows: number, merged = 0, settings = 0): string {
  const parts = [
    ...(rows > 0 ? [counted(rows, 'entry', 'entries')] : []),
    ...(settings > 0 ? [counted(settings, 'setting', 'settings')] : []),
  ];
  const restored = parts.length === 0
    ? 'Everything was already there'
    : `${parts.join(' and ')} ${rows + settings === 1 ? 'was' : 'were'} restored`;
  return merged > 0 ? `${restored}, ${counted(merged, 'duplicate', 'duplicates')} merged` : restored;
}

export function restoreError(error: unknown): string {
  switch (error instanceof Error ? error.message : '') {
    case 'NOT_A_BACKUP': return 'This is not a backup of this app';
    case 'BACKUP_TOO_NEW': return 'This backup is from a newer version. Update the app first';
    case 'FILE_TOO_LARGE': return 'This file is too large to be restored';
    default: return 'The file could not be restored. Nothing was changed';
  }
}

export interface SetsErrors { min?: string; max?: string }
const NOT_A_NUMBER = 'Enter a whole number from 1';

function parseCount(text: string): number | null {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return value >= 1 && Number.isSafeInteger(value) ? value : null;
}

/** The two typed numbers, or what is wrong with them. */
export function checkSets(minText: string, maxText: string): { min: number; max: number } | { errors: SetsErrors } {
  const min = parseCount(minText);
  const max = parseCount(maxText);
  if (min === null || max === null) {
    return { errors: { min: min === null ? NOT_A_NUMBER : undefined, max: max === null ? NOT_A_NUMBER : undefined } };
  }
  if (min > max) return { errors: { min: "The first number can't be larger than the second" } };
  return { min, max };
}
