// What the automatic backup needs of a folder. The real ones are in phoneFolder.ts, tests have their own.
import type { OwnFile, Problem } from './settings.ts';

export class BackupError extends Error {
  readonly problem: Problem;
  constructor(problem: Problem, message: string = problem) {
    super(message);
    this.problem = problem;
  }
}

/** size: in bytes, -1 if unknown. name: empty if unknown. */
export type FolderFile = Pick<OwnFile, 'id' | 'name' | 'size'>;

/** Nobody here asks what else is in the folder. */
export interface BackupFolder {
  /** Throws a BackupError 'folder' if it can't be used. Returns how to find it from now on. */
  check(): Promise<{ folder: string; name: string }>;
  /** Makes an empty file, never in place of another one. The system may change the name. */
  create(name: string): Promise<FolderFile>;
  /** As it is now. null if it is gone or has another name. */
  find(file: FolderFile): Promise<FolderFile | null>;
  write(file: FolderFile, text: string): Promise<void>;
  read(file: FolderFile): Promise<string>;
  remove(file: FolderFile): Promise<void>;
  /** Whether the phone has less space left than this. Only for systems whose `write` may not notice it. */
  isFull?(bytes: number): boolean;
}

/** Android has only the message of the system, SQLite as well. */
const STORAGE_FULL = /ENOSPC|EDQUOT|no space left|disk is full/i;

export function problemOf(error: unknown): Problem {
  if (error instanceof BackupError) return error.problem;
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  if (code === 'ERR_FOLDER_LOST') return 'folder';
  if (code === 'ERR_STORAGE_FULL' || STORAGE_FULL.test(String(message))) return 'storage';
  return 'failed';
}
