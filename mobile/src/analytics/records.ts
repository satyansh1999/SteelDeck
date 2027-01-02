import type { Tracking } from '../data/muscles.ts';
import { recordsBroken, type DoneSet, type RecordKind } from './strength.ts';

export interface RecordEvent { localDate: string; workoutId: string; weightKg: number; reps: number; kinds: RecordKind[] }

/** One event per set that broke a record. `sets` are oldest first. */
export function recordTimeline(sets: DoneSet[]): RecordEvent[] {
  return sets.flatMap((set, i) => {
    const kinds = recordsBroken(set, sets.slice(0, i));
    const { localDate, workoutId, weightKg, reps } = set;
    return kinds.length ? [{ localDate, workoutId, weightKg, reps, kinds }] : [];
  });
}

export interface RepMax { reps: number; weightKg: number; localDate: string }

/** The best weight for at least 1 to 12 reps, with the first day it was lifted. `sets` are oldest first. */
export function repMaxTable(sets: DoneSet[]): RepMax[] {
  const table: RepMax[] = [];
  for (let reps = 1; reps <= 12; reps++) {
    let best: DoneSet | undefined;
    for (const s of sets) if (s.reps >= reps && (!best || s.weightKg > best.weightKg)) best = s;
    if (best) table.push({ reps, weightKg: best.weightKg, localDate: best.localDate });
  }
  return table;
}

/** How many sets had 1 to 5, 6 to 12, and 13 or more reps. */
export function repRanges(sets: DoneSet[]): { low: number; middle: number; high: number } {
  const ranges = { low: 0, middle: 0, high: 0 };
  for (const { reps } of sets) {
    if (reps >= 13) ranges.high++;
    else if (reps >= 6) ranges.middle++;
    else if (reps >= 1) ranges.low++;
  }
  return ranges;
}

/**
 * The records that a screen may show: none from the first workout, which is only a start, no
 * estimate for bodyweight (the body is not in the number), and none for time.
 */
export function shownRecords(sets: DoneSet[], tracking: Tracking): RecordEvent[] {
  if (tracking === 'duration' || sets.length === 0) return [];
  return recordTimeline(sets).flatMap((event) => {
    if (event.workoutId === sets[0].workoutId) return [];
    const kinds = tracking === 'bodyweight_reps' ? event.kinds.filter((k) => k !== 'e1rm') : event.kinds;
    return kinds.length ? [{ ...event, kinds }] : [];
  });
}
