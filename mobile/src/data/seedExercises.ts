import type { Db } from '../db/db.ts';
import type { Equipment, Muscle, Tracking } from './muscles.ts';

type Seed = [id: string, name: string, muscle: Muscle, secondary: Muscle[], equipment: Equipment, tracking?: Tracking];

// The ids are fixed: both phones must have the same ones. Never change or reuse an id.
export const SEED_EXERCISES: Seed[] = [
  ['ex-bench-press', 'Bench press', 'chest', ['triceps', 'shoulders'], 'barbell'],
  ['ex-incline-bench-press', 'Incline bench press', 'chest', ['triceps', 'shoulders'], 'barbell'],
  ['ex-db-bench-press', 'Dumbbell bench press', 'chest', ['triceps', 'shoulders'], 'dumbbell'],
  ['ex-db-incline-press', 'Incline dumbbell press', 'chest', ['triceps', 'shoulders'], 'dumbbell'],
  ['ex-chest-press-machine', 'Chest press machine', 'chest', ['triceps', 'shoulders'], 'machine'],
  ['ex-cable-fly', 'Cable fly', 'chest', [], 'cable'],
  ['ex-pec-deck', 'Pec deck', 'chest', [], 'machine'],
  ['ex-push-up', 'Push-up', 'chest', ['triceps', 'shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-dip', 'Dip', 'chest', ['triceps', 'shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-deadlift', 'Deadlift', 'back', ['hamstrings', 'glutes', 'forearms'], 'barbell'],
  ['ex-pull-up', 'Pull-up', 'back', ['biceps', 'forearms'], 'bodyweight', 'bodyweight_reps'],
  ['ex-chin-up', 'Chin-up', 'back', ['biceps', 'forearms'], 'bodyweight', 'bodyweight_reps'],
  ['ex-lat-pulldown', 'Lat pulldown', 'back', ['biceps'], 'cable'],
  ['ex-barbell-row', 'Barbell row', 'back', ['biceps', 'forearms'], 'barbell'],
  ['ex-db-row', 'One-arm dumbbell row', 'back', ['biceps', 'forearms'], 'dumbbell'],
  ['ex-seated-cable-row', 'Seated cable row', 'back', ['biceps'], 'cable'],
  ['ex-t-bar-row', 'T-bar row', 'back', ['biceps'], 'machine'],
  ['ex-back-extension', 'Back extension', 'back', ['glutes', 'hamstrings'], 'bodyweight', 'bodyweight_reps'],
  ['ex-overhead-press', 'Overhead press', 'shoulders', ['triceps'], 'barbell'],
  ['ex-db-shoulder-press', 'Dumbbell shoulder press', 'shoulders', ['triceps'], 'dumbbell'],
  ['ex-lateral-raise', 'Lateral raise', 'shoulders', [], 'dumbbell'],
  ['ex-cable-lateral-raise', 'Cable lateral raise', 'shoulders', [], 'cable'],
  ['ex-rear-delt-fly', 'Rear delt fly', 'shoulders', ['back'], 'machine'],
  ['ex-face-pull', 'Face pull', 'shoulders', ['back'], 'cable'],
  ['ex-shrug', 'Shrug', 'back', ['forearms'], 'dumbbell'],
  ['ex-barbell-curl', 'Barbell curl', 'biceps', ['forearms'], 'barbell'],
  ['ex-db-curl', 'Dumbbell curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-hammer-curl', 'Hammer curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-preacher-curl', 'Preacher curl', 'biceps', [], 'machine'],
  ['ex-cable-curl', 'Cable curl', 'biceps', [], 'cable'],
  ['ex-triceps-pushdown', 'Triceps pushdown', 'triceps', [], 'cable'],
  ['ex-overhead-triceps-extension', 'Overhead triceps extension', 'triceps', [], 'cable'],
  ['ex-skull-crusher', 'Skull crusher', 'triceps', [], 'barbell'],
  ['ex-close-grip-bench', 'Close-grip bench press', 'triceps', ['chest', 'shoulders'], 'barbell'],
  ['ex-wrist-curl', 'Wrist curl', 'forearms', [], 'dumbbell'],
  ['ex-squat', 'Squat', 'quads', ['glutes', 'hamstrings'], 'barbell'],
  ['ex-front-squat', 'Front squat', 'quads', ['glutes', 'core'], 'barbell'],
  ['ex-leg-press', 'Leg press', 'quads', ['glutes'], 'machine'],
  ['ex-hack-squat', 'Hack squat', 'quads', ['glutes'], 'machine'],
  ['ex-leg-extension', 'Leg extension', 'quads', [], 'machine'],
  ['ex-goblet-squat', 'Goblet squat', 'quads', ['glutes', 'core'], 'dumbbell'],
  ['ex-bulgarian-split-squat', 'Bulgarian split squat', 'quads', ['glutes'], 'dumbbell'],
  ['ex-lunge', 'Lunge', 'quads', ['glutes', 'hamstrings'], 'dumbbell'],
  ['ex-romanian-deadlift', 'Romanian deadlift', 'hamstrings', ['glutes', 'back'], 'barbell'],
  ['ex-lying-leg-curl', 'Lying leg curl', 'hamstrings', [], 'machine'],
  ['ex-seated-leg-curl', 'Seated leg curl', 'hamstrings', [], 'machine'],
  ['ex-hip-thrust', 'Hip thrust', 'glutes', ['hamstrings'], 'barbell'],
  ['ex-kettlebell-swing', 'Kettlebell swing', 'glutes', ['hamstrings', 'back'], 'kettlebell'],
  ['ex-hip-abduction', 'Hip abduction', 'glutes', [], 'machine'],
  ['ex-standing-calf-raise', 'Standing calf raise', 'calves', [], 'machine'],
  ['ex-seated-calf-raise', 'Seated calf raise', 'calves', [], 'machine'],
  ['ex-plank', 'Plank', 'core', [], 'bodyweight', 'duration'],
  ['ex-side-plank', 'Side plank', 'core', [], 'bodyweight', 'duration'],
  ['ex-hanging-leg-raise', 'Hanging leg raise', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-cable-crunch', 'Cable crunch', 'core', [], 'cable'],
  ['ex-ab-wheel', 'Ab wheel', 'core', [], 'other', 'bodyweight_reps'],
];

/**
 * Adds missing starter exercises. Call it after migrate, at every start.
 * updated_at = 0 and dirty = 0: they are not uploaded, and any edit wins over them.
 */
export function seedExercises(db: Db): void {
  db.transaction(() => {
    for (const [id, name, muscle, secondary, equipment, tracking = 'weight_reps'] of SEED_EXERCISES) {
      db.run(
        `INSERT INTO exercises (id, name, primary_muscle, secondary_muscles, equipment, tracking, is_custom, created_at, updated_at, updated_by, dirty)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, '', 0) ON CONFLICT(id) DO NOTHING`,
        [id, name, muscle, JSON.stringify(secondary), equipment, tracking],
      );
    }
  });
}
