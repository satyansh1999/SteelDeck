// What the automatic backup stores in the settings. No React and no Expo in here: Node tests it, and the
// settings in a backup file use it too.
import type { Db } from '../db/db.ts';
import { getSetting, setSetting } from '../db/rows.ts';

/** The words are stored: never change them. */
export const FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];
export const DEFAULT_FREQUENCY: Frequency = 'weekly';
/** How many of its files are kept. */
export const DEFAULT_KEEP = 5;
export const MAX_KEEP = 100;

/** These two are also in a backup file, and stored only when the user chooses them. */
export const FREQUENCY_KEY = 'auto_backup_frequency';
export const KEEP_KEY = 'auto_backup_keep';

const ON = 'auto_backup_on';
const FOLDER = 'auto_backup_folder';
const FOLDER_NAME = 'auto_backup_folder_name';
const LAST_AT = 'auto_backup_last_at';
const PROBLEM = 'auto_backup_problem';
const PROBLEM_AT = 'auto_backup_problem_at';
const FILES = 'auto_backup_files';

/** Why the last backup failed. folder: it is gone or may not be used any more. The words are stored. */
const PROBLEMS = ['folder', 'storage', 'check', 'failed'] as const;
export type Problem = (typeof PROBLEMS)[number];

export interface AutoBackupState {
  on: boolean;
  /** Android: the address of the folder. iPhone: a bookmark, see modules/backup-folder. */
  folder: string;
  /** Empty if the system does not tell it. */
  folderName: string;
  frequency: Frequency;
  keep: number;
  /** The last one that was complete. */
  lastAt: number | null;
  /** Until the next success. */
  problem: Problem | null;
  problemAt: number | null;
}

const time = (text: string | null): number | null => {
  const value = Number(text ?? '');
  return Number.isFinite(value) && value > 0 ? value : null;
};

export function readState(db: Db): AutoBackupState {
  const get = (key: string) => getSetting(db, key);
  const keep = Number(get(KEEP_KEY) ?? '');
  return {
    on: get(ON) === '1',
    folder: get(FOLDER) ?? '',
    folderName: get(FOLDER_NAME) ?? '',
    frequency: FREQUENCIES.find((f) => f === get(FREQUENCY_KEY)) ?? DEFAULT_FREQUENCY,
    keep: Number.isInteger(keep) && keep >= 1 && keep <= MAX_KEEP ? keep : DEFAULT_KEEP,
    lastAt: time(get(LAST_AT)),
    problem: PROBLEMS.find((p) => p === get(PROBLEM)) ?? null,
    problemAt: time(get(PROBLEM_AT)),
  };
}

export function saveFrequency(db: Db, frequency: Frequency): void {
  setSetting(db, FREQUENCY_KEY, frequency);
}

/** Counts from the next backup on, which deletes the files that are too many. */
export function saveKeep(db: Db, keep: number): void {
  setSetting(db, KEEP_KEY, String(Math.max(1, Math.min(MAX_KEEP, Math.round(keep)))));
}

export function saveFolder(db: Db, folder: string, name: string): void {
  setSetting(db, FOLDER, folder);
  setSetting(db, FOLDER_NAME, name);
}

export function clearProblem(db: Db): void {
  setSetting(db, PROBLEM, '');
  setSetting(db, PROBLEM_AT, '');
}

export function saveProblem(db: Db, problem: Problem, at: number): void {
  setSetting(db, PROBLEM, problem);
  setSetting(db, PROBLEM_AT, String(at));
}

/** Off: the folder, the files and what is known about them stay. */
export function saveOn(db: Db, on: boolean): void {
  setSetting(db, ON, on ? '1' : '');
  clearProblem(db);
}

export function saveSuccess(db: Db, at: number): void {
  setSetting(db, LAST_AT, String(at));
  clearProblem(db);
}

/** A file that the app has made. Only these may be deleted. */
export interface OwnFile {
  /** How the folder finds it again. */
  id: string;
  /** Empty if the system does not tell it: then the file is never deleted. */
  name: string;
  /** In bytes, -1 if unknown. */
  size: number;
  /** False from the moment it is there until it was checked. */
  complete: boolean;
}

function isOwnFile(value: unknown): value is OwnFile {
  const f = value as OwnFile | null;
  return typeof f === 'object' && f !== null && typeof f.id === 'string' && typeof f.name === 'string'
    && typeof f.size === 'number' && typeof f.complete === 'boolean';
}

/** In the order in which they were made, which stays right when the clock is changed. */
export function readFiles(db: Db): OwnFile[] {
  try {
    const list: unknown = JSON.parse(getSetting(db, FILES) || '[]');
    return Array.isArray(list) ? list.filter(isOwnFile) : [];
  } catch {
    return []; // then no file is deleted
  }
}

export function saveFiles(db: Db, files: readonly OwnFile[]): void {
  setSetting(db, FILES, JSON.stringify(files));
}
