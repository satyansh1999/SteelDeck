// What the system runs in the background. Loaded by index.ts, because no screen is there then.
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { initDatabase } from '../appDb.ts';
import { autoBackup } from './autoBackup.ts';
import { TASK } from './background.ts';

TaskManager.defineTask(TASK, async () => {
  try {
    initDatabase();
    await autoBackup.runIfDue();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
