import { AccessibilityInfo, Keyboard, Platform } from 'react-native';
import { create } from 'zustand';
import { announce } from './announce.ts';
import { write } from './appDb.ts';
import { deleteWorkout, restoreWorkout } from './repo/trashRepo.ts';

const SHOWN_MS = 8000;

/** The workouts that "Undo" would bring back. Empty: the bar is not there. */
export const useUndo = create<{ ids: string[] }>(() => ({ ids: [] }));

let timer: ReturnType<typeof setTimeout> | undefined;

export function undoText(count: number): string {
  return count === 1 ? 'Workout deleted' : `${count} workouts deleted`;
}

export function closeUndo(): void {
  clearTimeout(timer);
  useUndo.setState({ ids: [] });
}

/** Shows the bar again in full length. People who use a screen reader can ask Android for more time. */
async function showFor(ids: string[]): Promise<void> {
  clearTimeout(timer);
  useUndo.setState({ ids });
  announce(undoText(ids.length));
  const ms = Platform.OS === 'android' ? await AccessibilityInfo.getRecommendedTimeoutMillis(SHOWN_MS) : SHOWN_MS;
  // Meanwhile it may have been closed, or another workout deleted.
  if (useUndo.getState().ids !== ids) return;
  timer = setTimeout(closeUndo, ms);
}

/** Deletes a finished workout and offers to undo it, together with others that are still on offer. */
export function deleteWithUndo(id: string): void {
  write((env) => deleteWorkout(env, id));
  Keyboard.dismiss(); // it would cover the bar
  void showFor([...useUndo.getState().ids.filter((other) => other !== id), id]);
}

export function undoDelete(): void {
  const { ids } = useUndo.getState();
  closeUndo();
  write((env) => ids.forEach((id) => restoreWorkout(env, id)));
}
