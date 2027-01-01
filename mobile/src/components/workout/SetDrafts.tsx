import { useEffect, useRef, useState } from 'react';
import { write } from '@/appDb';
import { useTypedText } from '@/components/workout/TypedText';
import type { Tracking } from '@/data/muscles';
import { fromKg, parseNumber, toKg, type Unit } from '@/format/format';
import { updateSet, type SetPatch, type WorkoutSet } from '@/repo/workoutRepo';

export type SetField = 'weight' | 'reps' | 'seconds';
/** Only text that was typed and is not saved yet. A field without a draft shows the database. */
type Drafts = Partial<Record<SetField, string>>;

/** null: the field was cleared. undefined: not a valid number, keep the old value. */
function readWeight(text: string, signed: boolean): number | null | undefined {
  const t = signed ? text.trim().replace(/^\+/, '') : text.trim();
  if (t === '') return null;
  const value = parseNumber(t);
  return value === null || (value < 0 && !signed) ? undefined : value;
}

function readCount(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  const value = parseNumber(text);
  return value === null || value < 0 || !Number.isInteger(value) ? undefined : value;
}

/** What really changed. An unchanged number is left out, so that pounds never drift. */
function toPatch(drafts: Drafts, set: WorkoutSet, tracking: Tracking, unit: Unit, mustStayFilled: boolean): SetPatch {
  const patch: SetPatch = {};
  if (drafts.weight !== undefined) {
    const value = readWeight(drafts.weight, tracking === 'bodyweight_reps');
    const old = set.weightKg === null ? null : fromKg(set.weightKg, unit);
    if (value !== undefined && value !== old) patch.weightKg = value === null ? null : toKg(value, unit);
  }
  for (const [field, key] of [['reps', 'reps'], ['seconds', 'durationS']] as const) {
    const text = drafts[field];
    if (text === undefined) continue;
    const value = readCount(text);
    if (value === undefined || value === set[key] || (mustStayFilled && !value)) continue;
    patch[key] = value;
  }
  return patch;
}

/** The texts of the fields of one set, and how they get into the database. */
export function useSetDrafts(set: WorkoutSet, tracking: Tracking, unit: Unit) {
  // The ref is always the newest: a blur and a press can come before the next render.
  const current = useRef<Drafts>({});
  const [drafts, setDrafts] = useState<Drafts>({});

  const replace = (next: Drafts) => {
    current.current = next;
    setDrafts(next);
  };
  const change = (field: SetField, text: string) => replace({ ...current.current, [field]: text });
  const clear = () => replace({});
  /** A ticked set can't lose its reps. */
  const patch = (mustStayFilled = set.completedAt !== null) => toPatch(current.current, set, tracking, unit, mustStayFilled);

  const save = (field: SetField) => {
    const { [field]: text, ...others } = current.current;
    if (text === undefined) return;
    const changes = toPatch({ [field]: text }, set, tracking, unit, set.completedAt !== null);
    if (Object.keys(changes).length > 0) write((env) => updateSet(env, set.id, changes));
    replace(others);
  };

  // Leaving the screen while typing gives no blur on Android.
  const saveRest = useRef(() => {});
  useEffect(() => {
    saveRest.current = () => {
      const changes = patch();
      current.current = {};
      if (Object.keys(changes).length > 0) write((env) => updateSet(env, set.id, changes));
    };
  });
  useEffect(() => () => saveRest.current(), []);
  useTypedText(() => {
    saveRest.current();
    clear();
  });

  const stored: Record<SetField, number | null> = {
    weight: set.weightKg === null ? null : fromKg(set.weightKg, unit),
    reps: set.reps,
    seconds: set.durationS,
  };
  const text = (field: SetField) => drafts[field] ?? (stored[field] === null ? '' : String(stored[field]));

  return { text, change, clear, patch, save };
}
