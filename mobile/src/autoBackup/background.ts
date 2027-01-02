// Asks the system to start the backup now and then while the app is closed. Android uses WorkManager,
// the iPhone BGTaskScheduler. Both decide themselves when, and Expo lets it run only with a network and
// without a low battery, although a backup needs no network. The simulator of the iPhone never runs it.
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { env } from '../appDb.ts';
import { readState } from './settings.ts';

export const TASK = 'auto-backup';
/** Often enough for a daily backup although the system delays it. Most runs find nothing to do. */
const MINUTES = 6 * 60;

/** Registered as long as the automatic backup is on. Never throws: the backup at the start still works then. */
export async function syncBackgroundTask(): Promise<void> {
  try {
    if (await BackgroundTask.getStatusAsync() !== BackgroundTask.BackgroundTaskStatus.Available) return;
    const { on } = readState(env.db);
    if (on === await TaskManager.isTaskRegisteredAsync(TASK)) return;
    await (on ? BackgroundTask.registerTaskAsync(TASK, { minimumInterval: MINUTES }) : BackgroundTask.unregisterTaskAsync(TASK));
  } catch { /* See above. */ }
}
