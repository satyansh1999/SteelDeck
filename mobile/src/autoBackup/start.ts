import { AppState } from 'react-native';
import { localDateOf } from '../format/format.ts';
import { autoBackup } from './autoBackup.ts';
import { syncBackgroundTask } from './background.ts';

/** The first screen comes first: reading all workouts for the file stops everything else for a moment. */
const AFTER_START_MS = 1500;

/**
 * Call once, when the app starts and the database is open. Returns a function that stops it. Never throws.
 * Looks at the start, and when the app comes back on another day: a phone can keep an app for weeks.
 */
export function startAutoBackup(): () => void {
  let day = localDateOf(Date.now());
  const timer = setTimeout(() => {
    void syncBackgroundTask();
    void autoBackup.runIfDue();
  }, AFTER_START_MS);
  const subscription = AppState.addEventListener('change', (state) => {
    const today = localDateOf(Date.now());
    if (state !== 'active' || today === day) return;
    day = today;
    void autoBackup.runIfDue();
  });
  return () => {
    clearTimeout(timer);
    subscription.remove();
  };
}
