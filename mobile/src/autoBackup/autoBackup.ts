// The one automatic backup of the app, on the real database and the real folder.
import { create } from 'zustand';
import { dataChanged, env } from '../appDb.ts';
import { exportBackup } from '../backup/backup.ts';
import { createAutoBackup } from './engine.ts';
import { openFolder } from './phoneFolder.ts';
import type { Problem } from './settings.ts';

type Live = { running: boolean; unstored: Problem | null };
/** What the database does not know: whether one is being made, also by itself, and a problem that could not be stored. */
export const useBackupLive = create<Live>(() => ({ running: false, unstored: null }));

export const autoBackup = createAutoBackup({
  env: () => env,
  openFolder,
  content: exportBackup,
  changed: (running, unstored) => {
    // First, so that nobody sees the end of a backup without its result. At its start nothing is new.
    if (!running) dataChanged();
    useBackupLive.setState({ running, unstored });
  },
});
