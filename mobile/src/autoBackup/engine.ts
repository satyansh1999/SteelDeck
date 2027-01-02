// The automatic backup itself. The folder, the clock and the database are passed in, so that Node tests it.
import { backupSaved } from '../backup/backupStatus.ts';
import type { Env } from '../db/rows.ts';
import { localDateOf } from '../format/format.ts';
import { isDue } from './due.ts';
import { BackupError, problemOf, type BackupFolder, type FolderFile } from './folder.ts';
import {
  clearProblem, readFiles, readState, saveFiles, saveFolder, saveOn, saveProblem, saveSuccess, type OwnFile, type Problem,
} from './settings.ts';

type Deps = {
  env: () => Env;
  openFolder: (folder: string) => BackupFolder;
  /** What is in the file. It is read in one go, so an import is either in it or not. */
  content: (env: Env) => string;
  /** Something that is shown has changed. unstored: a problem that could not be stored, as the storage is full. */
  changed: (running: boolean, unstored: Problem | null) => void;
};

/** same: it is the folder that was used before, so its files are still known. */
export type PickedFolder = { folder: string; name: string; same: boolean };

/** "SteelDeck 2027-01-02 183000.json" */
export function fileName(at: number): string {
  const d = new Date(at);
  const time = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');
  return `SteelDeck ${localDateOf(at)} ${time}.json`;
}

/** If the user has renamed or changed it, it is no longer the app's to delete. */
function isUntouched(file: OwnFile, now: FolderFile | null): boolean {
  if (!now || file.name === '' || now.name !== file.name) return false;
  return !file.complete || file.size < 0 || now.size < 0 || now.size === file.size;
}

export function createAutoBackup({ env, openFolder, content, changed }: Deps) {
  const db = () => env().db;
  // Two runs at once would delete each other's files as left behind, so each waits for the one before.
  let last: Promise<void> = Promise.resolve();
  let running = false;
  const afterOthers = (work: () => Promise<void>): Promise<void> => {
    const next = last.then(work);
    last = next.catch(() => {});
    return next;
  };

  async function open(): Promise<BackupFolder> {
    const state = readState(db());
    if (state.folder === '') throw new BackupError('folder');
    const folder = openFolder(state.folder);
    const now = await folder.check();
    if (now.folder !== state.folder || now.name !== state.folderName) saveFolder(db(), now.folder, now.name);
    return folder;
  }

  /** What was left behind when the app was closed in the middle of a backup. */
  async function removeIncomplete(folder: BackupFolder, files: OwnFile[]): Promise<void> {
    for (const file of files.filter((f) => !f.complete)) {
      try {
        if (isUntouched(file, await folder.find(file))) await folder.remove(file);
      } catch {
        continue; // No reason to go without a new backup.
      }
      files.splice(files.indexOf(file), 1);
      saveFiles(db(), files);
    }
  }

  async function writeFile(folder: BackupFolder, files: OwnFile[]): Promise<number> {
    const at = env().now();
    const text = content(env());
    const file: OwnFile = { ...(await folder.create(fileName(at))), size: -1, complete: false };
    files.push(file);
    try {
      // Remembered before anything is in it: if the app is closed now, the next run deletes it.
      saveFiles(db(), files);
      await folder.write(file, text);
      const written = await folder.read(file).catch(() => null);
      // Android can write a part of the file to a full storage without an error.
      if (written !== text) throw new BackupError(folder.isFull?.(text.length) ? 'storage' : 'check');
    } catch (error) {
      try {
        await folder.remove(file);
        files.pop();
        saveFiles(db(), files);
      } catch { /* The next run tries it again. */ }
      throw error;
    }
    file.size = (await folder.find(file).catch(() => null))?.size ?? -1;
    file.complete = true;
    saveFiles(db(), files);
    return at;
  }

  /** Only after a new one is complete, so that there is always one. */
  async function removeOld(folder: BackupFolder, files: OwnFile[]): Promise<void> {
    for (const file of [...files]) {
      if (!isUntouched(file, await folder.find(file))) files.splice(files.indexOf(file), 1);
    }
    saveFiles(db(), files);
    while (files.length > readState(db()).keep) {
      await folder.remove(files[0]);
      files.shift();
      saveFiles(db(), files);
    }
  }

  async function makeBackup(): Promise<void> {
    if (!readState(db()).on) return;
    running = true;
    changed(true, null);
    let unstored: Problem | null = null;
    try {
      const folder = await open();
      const files = readFiles(db());
      await removeIncomplete(folder, files);
      const at = await writeFile(folder, files);
      saveSuccess(db(), at);
      backupSaved(db(), at);
      // The new backup is good, whatever happens to the old ones. The next run tries it again.
      await removeOld(folder, files).catch(() => {});
    } catch (error) {
      const problem = problemOf(error);
      try { saveProblem(db(), problem, env().now()); } catch { unstored = problem; }
    }
    running = false;
    changed(false, unstored);
  }

  /** So that the owner learns of a lost folder before a backup is missing. */
  async function lookAtFolder(): Promise<void> {
    const { problem } = readState(db());
    try {
      await open();
      // It is back, for example because the memory card was put in again.
      if (problem !== 'folder') return;
      clearProblem(db());
    } catch (error) {
      if (problemOf(error) !== 'folder' || problem === 'folder') return;
      saveProblem(db(), 'folder', env().now());
    }
    changed(false, null);
  }

  let now: Promise<void> | null = null;
  return {
    /** Turns it on, or changes the folder, and makes a backup there. The files in the old folder stay. */
    useFolder: (picked: PickedFolder): Promise<void> => afterOthers(async () => {
      saveFolder(db(), picked.folder, picked.name);
      if (!picked.same) saveFiles(db(), []);
      if (!readState(db()).on) saveOn(db(), true);
      changed(false, null);
      await makeBackup();
    }),

    /** The files stay, and are known again if the same folder is chosen later. */
    turnOff: (): void => {
      saveOn(db(), false);
      changed(running, null);
    },

    /** One backup, also if it is asked for twice or if one is being made already. */
    backUpNow: (): Promise<void> => {
      if (running) return last;
      now ??= afterOthers(makeBackup).finally(() => { now = null; });
      return now;
    },

    /** Call it as often as you like. Never throws: it must not disturb the start of the app. */
    runIfDue: async (): Promise<void> => {
      try {
        if (!readState(db()).on) return;
        await afterOthers(async () => {
          const { on, frequency, lastAt } = readState(db());
          if (!on) return;
          await (isDue(frequency, lastAt, env().now()) ? makeBackup() : lookAtFolder());
        });
      } catch { /* The database itself does not work. The app says so. */ }
    },
  };
}
