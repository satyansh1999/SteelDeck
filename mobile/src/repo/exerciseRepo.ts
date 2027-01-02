import type { Db, Row } from '../db/db.ts';
import { saveRow, type Env } from '../db/rows.ts';
import type { Equipment, Muscle, Tracking } from '../data/muscles.ts';
import { nameKey } from '../data/nameKey.ts';

export interface Exercise {
  id: string; name: string; primaryMuscle: Muscle; secondaryMuscles: Muscle[];
  equipment: Equipment; tracking: Tracking; isCustom: boolean; archived: boolean; notes: string | null;
}

function toExercise(r: Row): Exercise {
  return {
    id: r.id as string, name: r.name as string, primaryMuscle: r.primary_muscle as Muscle,
    secondaryMuscles: JSON.parse(r.secondary_muscles as string), equipment: r.equipment as Equipment,
    tracking: r.tracking as Tracking, isCustom: r.is_custom === 1, archived: r.archived === 1, notes: r.notes as string | null,
  };
}

/** Every word is in the name, the equipment or the main muscle, in any order. "pullup" finds "Pull-up". */
export function matchesSearch(exercise: Pick<Exercise, 'name' | 'equipment' | 'primaryMuscle'>, search: string): boolean {
  const { name, equipment, primaryMuscle } = exercise;
  const text = nameKey(`${name} ${name.replace(/-/g, '')} ${equipment} ${primaryMuscle}`);
  return nameKey(search).split(' ').every((word) => text.includes(word));
}

export function listExercises(db: Db, filter: { search?: string; muscle?: Muscle; includeArchived?: boolean } = {}): Exercise[] {
  const where = ['deleted_at IS NULL'];
  const params: string[] = [];
  if (!filter.includeArchived) where.push('archived = 0');
  if (filter.muscle) { where.push('primary_muscle = ?'); params.push(filter.muscle); }
  const search = filter.search?.trim();
  return db.all(`SELECT * FROM exercises WHERE ${where.join(' AND ')} ORDER BY name COLLATE NOCASE`, params)
    .map(toExercise).filter((e) => !search || matchesSearch(e, search));
}

export function getExercise(db: Db, id: string): Exercise | null {
  const r = db.get('SELECT * FROM exercises WHERE id = ?', [id]);
  return r ? toExercise(r) : null;
}

export type ExerciseInput = Pick<Exercise, 'name' | 'primaryMuscle' | 'secondaryMuscles' | 'equipment' | 'tracking'> & { id?: string; notes?: string | null };

export function saveExercise(env: Env, input: ExerciseInput): string {
  const name = input.name.trim();
  if (!name) throw new Error('NAME_REQUIRED');
  const same = listExercises(env.db, { includeArchived: true }).find((e) => nameKey(e.name) === nameKey(name));
  if (same && same.id !== input.id) throw new Error('NAME_EXISTS');
  if (input.id && getExercise(env.db, input.id)?.tracking !== input.tracking &&
      env.db.get('SELECT 1 AS x FROM workout_exercises WHERE exercise_id = ? AND deleted_at IS NULL', [input.id])) {
    throw new Error('TRACKING_IN_USE');
  }
  return saveRow(env, 'exercises', {
    ...(input.id ? { id: input.id } : { is_custom: 1 }), name, primary_muscle: input.primaryMuscle,
    secondary_muscles: JSON.stringify(input.secondaryMuscles.filter((m) => m !== input.primaryMuscle)),
    equipment: input.equipment, tracking: input.tracking, notes: input.notes ?? null,
  });
}

export function setArchived(env: Env, id: string, archived: boolean): void {
  saveRow(env, 'exercises', { id, archived: archived ? 1 : 0 });
}
