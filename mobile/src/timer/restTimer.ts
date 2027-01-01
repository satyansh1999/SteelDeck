// Only the end of the rest is stored, so nothing has to run in the background.
import type { Db } from '../db/db.ts';
import { getSetting, setSetting } from '../db/rows.ts';

const KEY = 'rest';

export interface Rest { endsAt: number; totalS: number }

function parseRest(text: string): Rest | null {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return null;
    const { endsAt, totalS } = value as Partial<Record<keyof Rest, unknown>>;
    return typeof endsAt === 'number' && typeof totalS === 'number' ? { endsAt, totalS } : null;
  } catch {
    return null;
  }
}

/** The running rest. Null when there is none or it is already over. */
export function readRest(db: Db, now: number): Rest | null {
  const rest = parseRest(getSetting(db, KEY) ?? '');
  return rest && rest.endsAt > now ? rest : null;
}

export function startRest(db: Db, now: number, seconds: number): Rest {
  const rest: Rest = { endsAt: now + seconds * 1000, totalS: seconds };
  setSetting(db, KEY, JSON.stringify(rest));
  return rest;
}

/** Makes the running rest longer, or shorter with a negative number. Never starts one. */
export function addRest(db: Db, now: number, seconds: number): Rest | null {
  const old = readRest(db, now);
  if (!old) return null;
  const rest: Rest = { endsAt: old.endsAt + seconds * 1000, totalS: Math.max(1, old.totalS + seconds) };
  if (rest.endsAt <= now) {
    stopRest(db);
    return null;
  }
  setSetting(db, KEY, JSON.stringify(rest));
  return rest;
}

export function stopRest(db: Db): void {
  setSetting(db, KEY, '');
}

/** Whole seconds that are left, rounded up, never below 0. */
export function remainingS(rest: Rest, now: number): number {
  return Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
}

/** The exercise's own value wins. 0 means no rest. */
export function restSecondsFor(exerciseRest: number | null, defaultRest: number): number {
  return exerciseRest ?? defaultRest;
}
