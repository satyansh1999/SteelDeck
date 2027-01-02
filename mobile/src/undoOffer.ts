import type { Db } from './db/db.ts';
import { canRestoreSet } from './repo/removedSets.ts';
import { canRestoreDiscarded } from './repo/trashRepo.ts';

/** What "Undo" would bring back. Only one kind at a time. */
export interface Offer {
  /** workout: finished and deleted. discarded: it was still running, so there is at most one. */
  kind: 'workout' | 'discarded' | 'set';
  /** Empty: nothing is on offer, and the bar is not there. */
  ids: string[];
  /** Only for sets: they were removed while their workout was open. */
  open: boolean;
}

export const NO_OFFER: Offer = { kind: 'workout', ids: [], open: false };

/** One more of the same kind adds up, but only one workout can run. Another kind takes the place of what was there. */
export function withOneMore(offer: Offer, kind: Offer['kind'], id: string, open = false): Offer {
  const same = kind !== 'discarded' && offer.kind === kind && offer.open === open;
  return { kind, open, ids: [...(same ? offer.ids.filter((other) => other !== id) : []), id] };
}

/** Without what can't come back any more. The same object, if nothing has changed. */
export function stillPossible(db: Db, offer: Offer): Offer {
  const { kind, open } = offer;
  if (kind === 'workout') return offer;
  const ids = offer.ids.filter((id) => (kind === 'set' ? canRestoreSet(db, id, open) : canRestoreDiscarded(db, id)));
  return ids.length === offer.ids.length ? offer : { ...offer, ids };
}

export function undoText(count: number, kind: Offer['kind'] = 'workout'): string {
  if (kind === 'set') return count === 1 ? 'Set removed' : `${count} sets removed`;
  if (kind === 'discarded') return 'Workout discarded';
  return count === 1 ? 'Workout deleted' : `${count} workouts deleted`;
}
