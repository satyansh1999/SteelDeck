// Mixed workouts for the tests of the analysis, and the same as plain rows, to count by hand.
import { MUSCLES, type Muscle, type Tracking } from '../src/data/muscles.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { NO_FILTER, NO_ROUTINE, type WorkoutFilter } from '../src/analytics/workoutFilter.ts';
import type { Analysis, AnalysisInput, Sections } from '../src/analytics/sections/types.ts';
import { makePhone } from './helpers.ts';

export const TODAY = '2027-01-02'; // a Saturday
export const input = (change: Partial<AnalysisInput> = {}): AnalysisInput =>
  ({ time: '3m', filter: NO_FILTER, today: TODAY, exerciseId: null, muscle: null, ...change });
export const filter = (change: Partial<WorkoutFilter>): WorkoutFilter => ({ ...NO_FILTER, ...change });

/** The sections, or a failing test. */
export function ready(analysis: Analysis): Sections {
  if (analysis.state !== 'ready') throw new Error(`state is ${analysis.state}`);
  return analysis.sections;
}
/** A section that is not empty, or a failing test. */
export function full<T extends { state: string }>(section: T): Extract<T, { state: 'ready' }> {
  if (section.state !== 'ready') throw new Error(JSON.stringify(section));
  return section as Extract<T, { state: 'ready' }>;
}

export const dayBefore = (date: string, days: number) => new Date(Date.parse(date) - days * 864e5).toISOString().slice(0, 10);

interface Exercise { id: string; name: string; main: Muscle; others: Muscle[]; tracking: Tracking }
export const EXERCISES: Exercise[] = [
  { id: 'bench', name: 'Bench press', main: 'chest', others: ['triceps', 'shoulders'], tracking: 'weight_reps' },
  { id: 'row', name: 'Barbell row', main: 'back', others: ['biceps', 'forearms'], tracking: 'weight_reps' },
  { id: 'squat', name: 'Squat', main: 'quads', others: ['glutes'], tracking: 'weight_reps' },
  { id: 'pushdown', name: 'Pushdown', main: 'triceps', others: [], tracking: 'weight_reps' },
  { id: 'pullup', name: 'Pull-up', main: 'back', others: ['biceps'], tracking: 'bodyweight_reps' },
  { id: 'dip', name: 'Assisted dip', main: 'triceps', others: ['chest'], tracking: 'bodyweight_reps' },
  { id: 'plank', name: 'Plank', main: 'core', others: [], tracking: 'duration' },
  { id: 'curl', name: 'curl', main: 'biceps', others: [], tracking: 'weight_reps' },
];

/** A counted set of a finished workout as it was written. */
export interface Plain { workout: string; date: string; routine: string | null; exercise: Exercise; kg: number; reps: number; seconds: number }
export interface PlainWorkout { id: string; date: string; routine: string | null; sets: Plain[] }

/** The same numbers in every run. */
function dice(seed: number) {
  let a = seed;
  return (n: number) => {
    a = (a * 1_103_515_245 + 12_345) % 2_147_483_648;
    return Math.floor((a / 2_147_483_648) * n);
  };
}

export function emptyPhone() {
  const phone = makePhone('a', Date.UTC(2020, 0, 1));
  for (const { id, name, main, others, tracking } of EXERCISES) {
    saveRow(phone.env, 'exercises', { id, name, primary_muscle: main, secondary_muscles: JSON.stringify(others), equipment: 'other', tracking, archived: id === 'squat' ? 1 : 0 });
  }
  for (const [position, id] of ['push', 'pull'].entries()) saveRow(phone.env, 'routines', { id, name: id, position });
  let n = 0;
  interface SetInput { kg?: number; reps?: number; seconds?: number; type?: 'warmup' | 'working' | 'drop'; open?: boolean }
  /** sets: for each exercise its sets, as [kg, reps] or with all details. */
  const add = (date: string, sets: [string, (SetInput | [number, number])[]][], options: { routine?: string; open?: boolean } = {}) => {
    phone.clock.t += 60_000;
    const id = `w${++n}`;
    const started_at = phone.clock.t;
    saveRow(phone.env, 'workouts', { id, name: 'Workout', local_date: date, started_at, ended_at: options.open ? null : started_at, routine_id: options.routine ?? null });
    sets.forEach(([exercise_id, list], position) => {
      const we = saveRow(phone.env, 'workout_exercises', { workout_id: id, exercise_id, position });
      list.forEach((set, at) => {
        const s: SetInput = Array.isArray(set) ? { kg: set[0], reps: set[1] } : set;
        saveRow(phone.env, 'workout_sets', {
          workout_exercise_id: we, position: at, weight_kg: s.kg ?? null, reps: s.reps ?? null, duration_s: s.seconds ?? null,
          set_type: s.type ?? 'working', completed_at: s.open ? null : started_at,
        });
      });
    });
    return id;
  };
  return { ...phone, add };
}

/** About `count` workouts up to TODAY, `gap` days apart on average, with sets that must not count in between. */
export function mixedPhone(count: number, gap: number, setsEach: number, seed = 7) {
  const phone = emptyPhone();
  const { db, env, add } = phone;
  const roll = dice(seed);
  const workouts: PlainWorkout[] = [];
  db.transaction(() => {
    for (let i = 0; i < count; i++) {
      const date = dayBefore(TODAY, Math.round((count - 1 - i) * gap));
      const routine = [null, 'push', 'pull'][roll(3)];
      const plain: Omit<Plain, 'workout'>[] = [];
      const sets: [string, { kg?: number; reps?: number; seconds?: number; type: 'warmup' | 'working' | 'drop'; open?: boolean }[]][] = [];
      // Every 15th workout has nothing that counts.
      for (let k = 0; k < (i % 15 === 7 ? 0 : setsEach / 3); k++) {
        const exercise = EXERCISES[roll(EXERCISES.length)];
        const list = Array.from({ length: 4 }, (_, at) => {
          const kg = exercise.tracking === 'duration' ? 0 : exercise.id === 'dip' ? -20 + roll(3) * 2.5 : exercise.id === 'pullup' ? roll(3) * 2.5 : 20 + roll(12) * 2.5 + Math.floor(i / 20) * 2.5;
          const reps = exercise.tracking === 'duration' ? 0 : 1 + roll(15);
          const seconds = exercise.tracking === 'duration' ? 20 + roll(90) : 0;
          const type = at === 0 ? 'warmup' as const : at === 3 && roll(3) === 0 ? 'drop' as const : 'working' as const;
          const open = at === 0 ? roll(2) === 0 : roll(25) === 0;
          if (type !== 'warmup' && !open) plain.push({ date, routine, exercise, kg, reps, seconds });
          return { kg, reps, seconds, type, open };
        });
        sets.push([exercise.id, list]);
      }
      const id = add(date, sets, { routine: routine ?? undefined });
      workouts.push({ id, date, routine, sets: plain.map((s) => ({ ...s, workout: id })) });
    }
    const gone = add(TODAY, [['bench', [[500, 5]]]]);
    deleteRow(env, 'workouts', gone);
    add(TODAY, [['bench', [[500, 5]]]], { open: true });
  });
  return { ...phone, workouts };
}

/** The share of a set, written down once more. */
export function plainShare(f: WorkoutFilter, { exercise }: Plain): number {
  if (f.exerciseIds.length && !f.exerciseIds.includes(exercise.id)) return 0;
  if (!f.muscles.length) return 1;
  return f.muscles.includes(exercise.main) ? 1 : exercise.others.some((m) => f.muscles.includes(m)) ? 0.5 : 0;
}

/** Workouts, sets and volume between two days, counted one by one. */
export function countPlain(workouts: PlainWorkout[], f: WorkoutFilter, from: string, to: string) {
  const sum = { workouts: 0, sets: 0, volumeKg: 0 };
  for (const w of workouts) {
    if (w.date < from || w.date > to) continue;
    if (f.routineIds.length && !f.routineIds.includes(w.routine ?? NO_ROUTINE)) continue;
    let some = f.muscles.length + f.exerciseIds.length === 0;
    for (const s of w.sets) {
      const share = plainShare(f, s);
      if (share > 0) some = true;
      sum.sets += share;
      sum.volumeKg += Math.max(0, s.kg) * s.reps * share;
    }
    if (some) sum.workouts++;
  }
  return sum;
}

export const FILTERS: WorkoutFilter[] = [
  NO_FILTER,
  filter({ muscles: ['chest'] }), filter({ muscles: ['triceps'] }), filter({ muscles: ['back', 'biceps'] }), filter({ muscles: ['glutes', 'core'] }),
  filter({ muscles: [...MUSCLES] }), filter({ routineIds: ['push'] }), filter({ routineIds: [NO_ROUTINE] }), filter({ routineIds: ['pull', NO_ROUTINE] }),
  filter({ exerciseIds: ['bench'] }), filter({ exerciseIds: ['pullup', 'plank', 'row', 'curl', 'dip', 'bench'] }), filter({ exerciseIds: ['squat'] }),
  filter({ muscles: ['triceps'], exerciseIds: ['bench', 'pushdown'] }), filter({ muscles: ['biceps'], routineIds: ['pull'] }),
  filter({ muscles: ['back'], exerciseIds: ['row'], routineIds: ['push', 'pull'] }), filter({ exerciseIds: ['dip'], routineIds: [NO_ROUTINE] }),
];
