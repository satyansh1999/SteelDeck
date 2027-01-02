import { AccessibilityInfo, Keyboard, Platform } from 'react-native';
import { create } from 'zustand';
import { announce } from './announce.ts';
import { env, onWrite, write } from './appDb.ts';
import type { Env } from './db/rows.ts';
import { removeSet, restoredText, restoreSets } from './repo/removedSets.ts';
import { deleteWorkout, restoreDiscarded, restoreWorkout } from './repo/trashRepo.ts';
import { NO_OFFER, stillPossible, undoText, withOneMore, type Offer } from './undoOffer.ts';

export { undoText };

const SHOWN_MS = 8000;
/** A set that came back is drawn long before that. */
const CLAIM_MS = 1000;

export const useUndo = create<Offer>(() => NO_OFFER);

let timer: ReturnType<typeof setTimeout> | undefined;
/** Goes up with each showing and each closing, so that a late answer of Android is not used. */
let round = 0;

export function closeUndo(): void {
  clearTimeout(timer);
  round += 1;
  useUndo.setState(NO_OFFER);
}

/** For a workout that is left or moved to another date. Deleted workouts stay on offer. */
export function closeSetUndo(): void {
  if (useUndo.getState().kind === 'set') closeUndo();
}

/** Shows the bar again in full length. People who use a screen reader can ask Android for more time. */
async function showFor(offer: Offer): Promise<void> {
  clearTimeout(timer);
  const mine = ++round;
  useUndo.setState(offer);
  announce(undoText(offer.ids.length, offer.kind));
  const ms = Platform.OS === 'android' ? await AccessibilityInfo.getRecommendedTimeoutMillis(SHOWN_MS) : SHOWN_MS;
  // Meanwhile it may have been closed, or something else deleted.
  if (round !== mine) return;
  timer = setTimeout(closeUndo, ms);
}

// The workout was finished or discarded, the exercise removed, or another workout started: what can't come
// back is not offered.
onWrite(() => {
  const offer = useUndo.getState();
  const left = stillPossible(env.db, offer);
  if (left === offer) return;
  if (left.ids.length === 0) closeUndo();
  else useUndo.setState(left);
});

/** Deletes a finished workout and offers to undo it, together with others that are still on offer. */
export function deleteWithUndo(id: string): void {
  write((env) => deleteWorkout(env, id));
  Keyboard.dismiss(); // it would cover the bar
  void showFor(withOneMore(useUndo.getState(), 'workout', id));
}

/** Discards the workout that is running and offers to undo it. */
export function discardWithUndo(id: string): void {
  write((env) => deleteWorkout(env, id));
  Keyboard.dismiss();
  void showFor(withOneMore(useUndo.getState(), 'discarded', id));
}

/**
 * Removes a set and offers to undo it, together with others that are still on offer. `saveTyped`
 * runs in the same write before, so that Undo also brings back what was only typed. False: the set
 * was gone already.
 */
export function removeSetWithUndo(id: string, open: boolean, saveTyped: (env: Env) => void): boolean {
  // Before the row goes: Android would give the focus of its field to another one. And the keyboard would cover the bar.
  Keyboard.dismiss();
  const removed = write((env) => {
    saveTyped(env);
    return removeSet(env, id, open);
  });
  if (removed) void showFor(withOneMore(useUndo.getState(), 'set', id, open));
  return removed;
}

let back: { id: string; at: number } | null = null;

/** The set that "Undo" has just brought back, if it is one of these. Only the first who asks gets it. */
export function claimRestored(ids: readonly string[]): string | null {
  if (!back || !ids.includes(back.id)) return null;
  const { id, at } = back;
  back = null;
  return Date.now() - at < CLAIM_MS ? id : null;
}

export function undoDelete(): void {
  const { ids, kind, open } = useUndo.getState();
  closeUndo();
  if (kind === 'workout') {
    write((env) => ids.forEach((id) => restoreWorkout(env, id)));
    return;
  }
  if (kind === 'discarded') {
    const running = write((env) => ids.some((id) => restoreDiscarded(env, id)));
    if (running) AccessibilityInfo.announceForAccessibility('The workout is running again');
    return;
  }
  const restored = write((env) => {
    const done = restoreSets(env, ids, open);
    if (done.length > 0) back = { id: done[0], at: Date.now() };
    return done;
  });
  if (restored.length > 0) AccessibilityInfo.announceForAccessibility(restoredText(env.db, restored));
}
