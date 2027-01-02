import { MUSCLES, type Muscle, type Tracking } from '../data/muscles.ts';
import { formatDuration, formatWeight, fromKg, toKg, type Unit } from '../format/format.ts';
import { addDays, weekStart, type SessionPoint } from './strength.ts';

export function goalText(count: number, goal: number): string {
  return count >= goal ? 'Goal reached' : `${goal - count} more to reach your goal`;
}

/** For when no exercise has 3 points. `most`: the most points that any exercise has in the 90 days. */
export function strengthHint(most: number): string {
  if (most === 1) return 'Two more workouts with the same exercise and you see a line here.';
  if (most === 2) return 'One more workout with the same exercise and you see a line here.';
  return 'Do an exercise three times in 90 days and you see a line here.';
}

/** An estimated 1RM as shown: at most one decimal, in the unit. */
export function shownE1rm(kg: number, unit: Unit): number {
  return Math.round((unit === 'kg' ? kg : kg / toKg(1, 'lb')) * 10) / 10;
}

const MIN_POINTS = 3;
const repsText = (n: number) => `${n} ${Math.abs(n) === 1 ? 'rep' : 'reps'}`;

/** `diff` is the change of the numbers as shown; `text` writes its size. */
function change(diff: number, text: (size: number) => string): { change: string; less: boolean } {
  const clean = Math.round(diff * 100) / 100;
  if (clean === 0) return { change: 'No change', less: false };
  return { change: `${clean > 0 ? '+' : '-'}${text(Math.abs(clean))}`, less: clean < 0 };
}

/**
 * Latest value and change since the first point; `points` are those of the 90 days, oldest first.
 * null with fewer than 3 points. Workouts without an estimated 1RM are no points of a weight exercise.
 */
export function strengthRow(points: SessionPoint[], tracking: Tracking, unit: Unit): { value: string; change: string; less: boolean } | null {
  if (tracking === 'weight_reps') {
    const shown = points.flatMap((p) => (p.bestE1rm === null ? [] : [shownE1rm(p.bestE1rm, unit)]));
    if (shown.length < MIN_POINTS) return null;
    const latest = shown[shown.length - 1];
    return { value: `${latest} ${unit}`, ...change(latest - shown[0], (size) => `${size} ${unit} estimated`) };
  }
  if (points.length < MIN_POINTS) return null;
  const first = points[0];
  const last = points[points.length - 1];
  if (tracking === 'duration') {
    return { value: formatDuration(last.bestDurationS), ...change(last.bestDurationS - first.bestDurationS, formatDuration) };
  }
  if (points.some((p) => p.topWeightKg !== first.topWeightKg)) {
    const diff = fromKg(last.topWeightKg, unit) - fromKg(first.topWeightKg, unit);
    return { value: `${last.topWeightKg > 0 ? '+' : ''}${formatWeight(last.topWeightKg, unit)}`, ...change(diff, (size) => `${size} ${unit}`) };
  }
  return { value: repsText(last.bestReps), ...change(last.bestReps - first.bestReps, repsText) };
}

/** All muscles, the fewest sets first, equal ones in the order of MUSCLES. `sets` is one week of weeklyMuscleSets. */
export function muscleRows(sets: Map<string, number>): { muscle: Muscle; sets: number }[] {
  return MUSCLES.map((muscle) => ({ muscle, sets: sets.get(muscle) ?? 0 })).sort((a, b) => a.sets - b.sets);
}

export function muscleText(sets: number, min: number, max: number): string {
  if (sets < min) return `${sets} of ${min}`;
  return sets > max ? `${sets} high` : String(sets);
}

/** Whether all 4 weeks before this one can be compared: the first finished workout is in the first of them or earlier. */
export function hasUsualWeek(firstDate: string | null, today: string): boolean {
  return firstDate !== null && weekStart(firstDate) <= addDays(weekStart(today), -28);
}
