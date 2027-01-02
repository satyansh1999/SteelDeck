import type { Db } from '../db/db.ts';
import type { Equipment, Muscle, Tracking } from './muscles.ts';
import { nameKey } from './nameKey.ts';

type Seed = [id: string, name: string, muscle: Muscle, secondary: Muscle[], equipment: Equipment, tracking?: Tracking];

// The ids are fixed: both phones must have the same ones. Never change or reuse an id.
// A new name for one of them also belongs into RENAMED.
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
  ['ex-wrist-curl', 'Dumbbell wrist curl', 'forearms', [], 'dumbbell'],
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
  // New in 2.2. No "Assisted pull-up": help from a machine is a negative weight of "Pull-up".
  ['ex-decline-bench-press', 'Decline bench press', 'chest', ['triceps', 'shoulders'], 'barbell'],
  ['ex-db-decline-press', 'Decline dumbbell press', 'chest', ['triceps', 'shoulders'], 'dumbbell'],
  ['ex-incline-press-machine', 'Incline chest press machine', 'chest', ['triceps', 'shoulders'], 'machine'],
  ['ex-smith-bench-press', 'Smith machine bench press', 'chest', ['triceps', 'shoulders'], 'machine'],
  ['ex-smith-incline-press', 'Smith machine incline press', 'chest', ['triceps', 'shoulders'], 'machine'],
  ['ex-db-fly', 'Dumbbell fly', 'chest', ['shoulders'], 'dumbbell'],
  ['ex-db-incline-fly', 'Incline dumbbell fly', 'chest', ['shoulders'], 'dumbbell'],
  ['ex-low-cable-fly', 'Low-to-high cable fly', 'chest', ['shoulders'], 'cable'],
  ['ex-high-cable-fly', 'High-to-low cable fly', 'chest', ['shoulders'], 'cable'],
  ['ex-db-pullover', 'Dumbbell pullover', 'chest', ['back', 'triceps'], 'dumbbell'],
  ['ex-incline-push-up', 'Incline push-up', 'chest', ['triceps', 'shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-decline-push-up', 'Decline push-up', 'chest', ['triceps', 'shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-trap-bar-deadlift', 'Trap bar deadlift', 'back', ['quads', 'glutes', 'hamstrings', 'forearms'], 'barbell'],
  ['ex-rack-pull', 'Rack pull', 'back', ['glutes', 'hamstrings', 'forearms'], 'barbell'],
  ['ex-pendlay-row', 'Pendlay row', 'back', ['biceps', 'forearms'], 'barbell'],
  ['ex-chest-supported-row', 'Chest-supported dumbbell row', 'back', ['biceps', 'shoulders'], 'dumbbell'],
  ['ex-row-machine', 'Seated row machine', 'back', ['biceps'], 'machine'],
  ['ex-one-arm-cable-row', 'One-arm cable row', 'back', ['biceps'], 'cable'],
  ['ex-inverted-row', 'Inverted row', 'back', ['biceps', 'forearms'], 'bodyweight', 'bodyweight_reps'],
  ['ex-neutral-grip-pull-up', 'Neutral-grip pull-up', 'back', ['biceps', 'forearms'], 'bodyweight', 'bodyweight_reps'],
  ['ex-close-grip-pulldown', 'Close-grip lat pulldown', 'back', ['biceps'], 'cable'],
  ['ex-reverse-grip-pulldown', 'Reverse-grip lat pulldown', 'back', ['biceps'], 'cable'],
  ['ex-one-arm-pulldown', 'One-arm lat pulldown', 'back', ['biceps'], 'cable'],
  ['ex-straight-arm-pulldown', 'Straight-arm pulldown', 'back', ['triceps'], 'cable'],
  ['ex-barbell-shrug', 'Barbell shrug', 'back', ['forearms'], 'barbell'],
  ['ex-push-press', 'Push press', 'shoulders', ['triceps', 'quads'], 'barbell'],
  ['ex-arnold-press', 'Arnold press', 'shoulders', ['triceps'], 'dumbbell'],
  ['ex-shoulder-press-machine', 'Shoulder press machine', 'shoulders', ['triceps'], 'machine'],
  ['ex-smith-shoulder-press', 'Smith machine shoulder press', 'shoulders', ['triceps'], 'machine'],
  ['ex-kb-press', 'Kettlebell press', 'shoulders', ['triceps', 'core'], 'kettlebell'],
  ['ex-db-front-raise', 'Dumbbell front raise', 'shoulders', ['chest'], 'dumbbell'],
  ['ex-cable-front-raise', 'Cable front raise', 'shoulders', ['chest'], 'cable'],
  ['ex-lateral-raise-machine', 'Lateral raise machine', 'shoulders', [], 'machine'],
  ['ex-db-rear-delt-fly', 'Dumbbell rear delt fly', 'shoulders', ['back'], 'dumbbell'],
  ['ex-cable-rear-delt-fly', 'Cable rear delt fly', 'shoulders', ['back'], 'cable'],
  ['ex-upright-row', 'Upright row', 'shoulders', ['back', 'biceps'], 'barbell'],
  ['ex-cable-external-rotation', 'Cable external rotation', 'shoulders', [], 'cable'],
  ['ex-pike-push-up', 'Pike push-up', 'shoulders', ['triceps', 'chest'], 'bodyweight', 'bodyweight_reps'],
  ['ex-handstand-push-up', 'Handstand push-up', 'shoulders', ['triceps', 'core'], 'bodyweight', 'bodyweight_reps'],
  ['ex-ez-bar-curl', 'EZ-bar curl', 'biceps', ['forearms'], 'barbell'],
  ['ex-barbell-preacher-curl', 'Barbell preacher curl', 'biceps', ['forearms'], 'barbell'],
  ['ex-db-preacher-curl', 'Dumbbell preacher curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-db-incline-curl', 'Incline dumbbell curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-concentration-curl', 'Concentration curl', 'biceps', [], 'dumbbell'],
  ['ex-spider-curl', 'Spider curl', 'biceps', [], 'dumbbell'],
  ['ex-zottman-curl', 'Zottman curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-rope-hammer-curl', 'Rope hammer curl', 'biceps', ['forearms'], 'cable'],
  ['ex-one-arm-cable-curl', 'One-arm cable curl', 'biceps', ['forearms'], 'cable'],
  ['ex-rope-pushdown', 'Rope pushdown', 'triceps', [], 'cable'],
  ['ex-reverse-grip-pushdown', 'Reverse-grip pushdown', 'triceps', [], 'cable'],
  ['ex-one-arm-pushdown', 'One-arm pushdown', 'triceps', [], 'cable'],
  ['ex-cable-triceps-kickback', 'Cable triceps kickback', 'triceps', [], 'cable'],
  ['ex-db-overhead-extension', 'Dumbbell overhead triceps extension', 'triceps', [], 'dumbbell'],
  ['ex-barbell-overhead-extension', 'Barbell overhead triceps extension', 'triceps', [], 'barbell'],
  ['ex-db-skull-crusher', 'Dumbbell skull crusher', 'triceps', [], 'dumbbell'],
  ['ex-db-triceps-kickback', 'Dumbbell triceps kickback', 'triceps', [], 'dumbbell'],
  ['ex-triceps-extension-machine', 'Triceps extension machine', 'triceps', [], 'machine'],
  ['ex-dip-machine', 'Triceps dip machine', 'triceps', ['chest', 'shoulders'], 'machine'],
  ['ex-bench-dip', 'Bench dip', 'triceps', ['chest', 'shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-diamond-push-up', 'Diamond push-up', 'triceps', ['chest', 'shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-barbell-wrist-curl', 'Barbell wrist curl', 'forearms', [], 'barbell'],
  ['ex-cable-wrist-curl', 'Cable wrist curl', 'forearms', [], 'cable'],
  ['ex-rope-wrist-curl', 'Rope wrist curl', 'forearms', [], 'cable'],
  ['ex-behind-back-wrist-curl', 'Behind-the-back wrist curl', 'forearms', [], 'barbell'],
  ['ex-reverse-wrist-curl', 'Reverse wrist curl', 'forearms', [], 'dumbbell'],
  ['ex-barbell-reverse-wrist-curl', 'Barbell reverse wrist curl', 'forearms', [], 'barbell'],
  ['ex-cable-reverse-wrist-curl', 'Cable reverse wrist curl', 'forearms', [], 'cable'],
  ['ex-reverse-curl', 'Reverse curl', 'forearms', ['biceps'], 'barbell'],
  ['ex-wrist-roller', 'Wrist roller', 'forearms', [], 'other'],
  // By time: a walk has no reps.
  ['ex-farmers-walk', "Farmer's walk", 'forearms', ['back', 'core'], 'dumbbell', 'duration'],
  ['ex-dead-hang', 'Dead hang', 'forearms', ['back'], 'bodyweight', 'duration'],
  ['ex-box-squat', 'Box squat', 'quads', ['glutes', 'hamstrings'], 'barbell'],
  ['ex-smith-squat', 'Smith machine squat', 'quads', ['glutes', 'hamstrings'], 'machine'],
  ['ex-belt-squat', 'Belt squat', 'quads', ['glutes'], 'machine'],
  ['ex-single-leg-press', 'Single-leg press', 'quads', ['glutes'], 'machine'],
  ['ex-split-squat', 'Split squat', 'quads', ['glutes'], 'dumbbell'],
  ['ex-barbell-lunge', 'Barbell lunge', 'quads', ['glutes', 'hamstrings'], 'barbell'],
  ['ex-walking-lunge', 'Walking lunge', 'quads', ['glutes', 'hamstrings'], 'dumbbell'],
  ['ex-reverse-lunge', 'Reverse lunge', 'quads', ['glutes', 'hamstrings'], 'dumbbell'],
  ['ex-side-lunge', 'Side lunge', 'quads', ['glutes'], 'dumbbell'],
  ['ex-step-up', 'Step-up', 'quads', ['glutes', 'hamstrings'], 'dumbbell'],
  ['ex-bodyweight-squat', 'Bodyweight squat', 'quads', ['glutes'], 'bodyweight', 'bodyweight_reps'],
  ['ex-pistol-squat', 'Pistol squat', 'quads', ['glutes', 'core'], 'bodyweight', 'bodyweight_reps'],
  ['ex-wall-sit', 'Wall sit', 'quads', ['glutes'], 'bodyweight', 'duration'],
  ['ex-db-romanian-deadlift', 'Dumbbell Romanian deadlift', 'hamstrings', ['glutes', 'back'], 'dumbbell'],
  ['ex-single-leg-rdl', 'Single-leg Romanian deadlift', 'hamstrings', ['glutes', 'core'], 'dumbbell'],
  ['ex-stiff-leg-deadlift', 'Stiff-leg deadlift', 'hamstrings', ['glutes', 'back'], 'barbell'],
  ['ex-good-morning', 'Good morning', 'hamstrings', ['glutes', 'back'], 'barbell'],
  ['ex-standing-leg-curl', 'Standing leg curl', 'hamstrings', [], 'machine'],
  ['ex-nordic-curl', 'Nordic curl', 'hamstrings', ['glutes'], 'bodyweight', 'bodyweight_reps'],
  ['ex-hip-adduction', 'Hip adduction', 'glutes', [], 'machine'],
  ['ex-cable-hip-abduction', 'Cable hip abduction', 'glutes', [], 'cable'],
  ['ex-cable-hip-adduction', 'Cable hip adduction', 'glutes', [], 'cable'],
  ['ex-sumo-deadlift', 'Sumo deadlift', 'glutes', ['quads', 'hamstrings', 'back', 'forearms'], 'barbell'],
  ['ex-cable-pull-through', 'Cable pull-through', 'glutes', ['hamstrings'], 'cable'],
  ['ex-hip-thrust-machine', 'Hip thrust machine', 'glutes', ['hamstrings'], 'machine'],
  ['ex-glute-bridge', 'Glute bridge', 'glutes', ['hamstrings'], 'bodyweight', 'bodyweight_reps'],
  ['ex-single-leg-glute-bridge', 'Single-leg glute bridge', 'glutes', ['hamstrings', 'core'], 'bodyweight', 'bodyweight_reps'],
  ['ex-barbell-glute-bridge', 'Barbell glute bridge', 'glutes', ['hamstrings'], 'barbell'],
  ['ex-cable-glute-kickback', 'Cable glute kickback', 'glutes', ['hamstrings'], 'cable'],
  ['ex-glute-kickback-machine', 'Glute kickback machine', 'glutes', ['hamstrings'], 'machine'],
  ['ex-db-calf-raise', 'Dumbbell calf raise', 'calves', [], 'dumbbell'],
  ['ex-barbell-calf-raise', 'Barbell calf raise', 'calves', [], 'barbell'],
  ['ex-smith-calf-raise', 'Smith machine calf raise', 'calves', [], 'machine'],
  ['ex-leg-press-calf-raise', 'Leg press calf raise', 'calves', [], 'machine'],
  ['ex-bodyweight-calf-raise', 'Bodyweight calf raise', 'calves', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-single-leg-calf-raise', 'Single-leg calf raise', 'calves', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-tibialis-raise', 'Tibialis raise', 'calves', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-crunch', 'Crunch', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-crunch-machine', 'Crunch machine', 'core', [], 'machine'],
  ['ex-bicycle-crunch', 'Bicycle crunch', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-reverse-crunch', 'Reverse crunch', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-sit-up', 'Sit-up', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-russian-twist', 'Russian twist', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-lying-leg-raise', 'Lying leg raise', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-hanging-knee-raise', 'Hanging knee raise', 'core', ['forearms'], 'bodyweight', 'bodyweight_reps'],
  ['ex-toes-to-bar', 'Toes-to-bar', 'core', ['back', 'forearms'], 'bodyweight', 'bodyweight_reps'],
  ['ex-mountain-climber', 'Mountain climber', 'core', ['shoulders'], 'bodyweight', 'bodyweight_reps'],
  ['ex-dead-bug', 'Dead bug', 'core', [], 'bodyweight', 'bodyweight_reps'],
  ['ex-bird-dog', 'Bird dog', 'core', ['back', 'glutes'], 'bodyweight', 'bodyweight_reps'],
  ['ex-hollow-hold', 'Hollow hold', 'core', [], 'bodyweight', 'duration'],
  ['ex-pallof-press', 'Pallof press', 'core', ['shoulders'], 'cable'],
  ['ex-cable-woodchop', 'Cable woodchop', 'core', ['shoulders'], 'cable'],
  ['ex-db-side-bend', 'Dumbbell side bend', 'core', [], 'dumbbell'],
  ['ex-turkish-get-up', 'Turkish get-up', 'core', ['shoulders', 'glutes'], 'kettlebell'],
];

const FIRST_OF_2_2 = 'ex-decline-bench-press';
/** Names of 2.1 that got more exact, as nameKey. */
const RENAMED: Record<string, string> = { 'ex-wrist-curl': 'wrist curl' };
interface Known { id: string; name: string; tracking: Tracking; updated_at: number; deleted_at: number | null }
/** With each name as nameKey. */
const readKnown = (db: Db): Known[] =>
  db.all<Known & Record<string, never>>('SELECT id, name, tracking, updated_at, deleted_at FROM exercises')
    .map((e) => ({ ...e, name: nameKey(e.name) }));

/**
 * The user has one of this name that is measured in another way. Its history can't be joined, so there
 * would be two alike in the list. With the same way both are merged (backup/duplicates.ts).
 */
function isTaken(known: Known[], [id, name, , , , tracking = 'weight_reps']: Seed): boolean {
  const key = nameKey(name);
  return known.some((e) => e.name === key && e.id !== id && e.deleted_at === null && e.tracking !== tracking);
}

/**
 * Adds missing starter exercises. Call it after migrate, at every start.
 * updated_at = 0 and dirty = 0: they are not uploaded, and any edit wins over them.
 */
export function seedExercises(db: Db): void {
  const known = readKnown(db);
  const byId = new Map(known.map((e) => [e.id, e]));
  const missing = SEED_EXERCISES.filter((seed) => !byId.has(seed[0]) && !isTaken(known, seed));
  const renamed = SEED_EXERCISES.filter((seed) => {
    const old = byId.get(seed[0]);
    return old?.updated_at === 0 && old.name === RENAMED[seed[0]] && !isTaken(known, seed);
  });
  if (missing.length + renamed.length === 0) return;

  db.transaction(() => {
    for (const [id, name, muscle, secondary, equipment, tracking = 'weight_reps'] of missing) {
      db.run(`INSERT INTO exercises (id, name, primary_muscle, secondary_muscles, equipment, tracking, is_custom, created_at, updated_at, updated_by, dirty)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, '', 0) ON CONFLICT(id) DO NOTHING`,
        [id, name, muscle, JSON.stringify(secondary), equipment, tracking]);
    }
    for (const [id, name] of renamed) db.run('UPDATE exercises SET name = ? WHERE id = ? AND updated_at = 0', [name, id]);
  });
}

/**
 * The same after an import, when the exercise that has the name came in later: both phones must end with
 * the same. Only what nobody has edited or used, so nothing of the user is removed.
 */
export function removeTakenStarters(db: Db): void {
  const known = readKnown(db);
  const untouched = new Set(known.filter((e) => e.updated_at === 0).map((e) => e.id));
  for (const seed of SEED_EXERCISES.slice(SEED_EXERCISES.findIndex(([id]) => id === FIRST_OF_2_2))) {
    if (!untouched.has(seed[0]) || !isTaken(known, seed)) continue;
    db.run(`DELETE FROM exercises WHERE id = ? AND updated_at = 0
      AND id NOT IN (SELECT exercise_id FROM routine_exercises UNION SELECT exercise_id FROM workout_exercises)`, [seed[0]]);
  }
}
