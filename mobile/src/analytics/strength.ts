// Pure maths about sets. No database, no React.
export interface DoneSet {
  weightKg: number;
  reps: number;
  durationS: number;
  localDate: string; // YYYY-MM-DD
  workoutId: string;
  completedAt: number;
}

/** Estimates are poor for high reps, so sets above this do not count for 1RM. */
export const MAX_REPS_FOR_E1RM = 12;

/** Estimated one-rep max (Epley). null when it cannot be estimated. */
export function e1rm(weightKg: number, reps: number): number | null {
  if (!(weightKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS_FOR_E1RM) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

/** Weight times reps. Help from a machine (negative weight) counts as 0. */
export function volume(sets: Pick<DoneSet, 'weightKg' | 'reps'>[]): number {
  return sets.reduce((sum, s) => sum + Math.max(0, s.weightKg) * s.reps, 0);
}

export interface SessionPoint { workoutId: string; localDate: string; topWeightKg: number; bestE1rm: number | null; volumeKg: number; bestReps: number; totalReps: number; bestDurationS: number; sets: number }

/** One point per workout, oldest first. This is the data of every exercise chart. */
export function sessionPoints(sets: DoneSet[]): SessionPoint[] {
  const byWorkout = new Map<string, DoneSet[]>();
  for (const s of [...sets].sort((a, b) => a.completedAt - b.completedAt)) {
    const list = byWorkout.get(s.workoutId);
    if (list) list.push(s); else byWorkout.set(s.workoutId, [s]);
  }
  return [...byWorkout.values()].map((list) => {
    const estimates = list.map((s) => e1rm(s.weightKg, s.reps)).filter((x): x is number => x !== null);
    return {
      workoutId: list[0].workoutId,
      localDate: list[0].localDate,
      topWeightKg: Math.max(...list.map((s) => s.weightKg)),
      bestE1rm: estimates.length ? Math.max(...estimates) : null,
      volumeKg: volume(list),
      bestReps: Math.max(...list.map((s) => s.reps)),
      totalReps: list.reduce((n, s) => n + s.reps, 0),
      bestDurationS: Math.max(...list.map((s) => s.durationS)),
      sets: list.length,
    };
  });
}

export type RecordKind = 'weight' | 'e1rm' | 'reps_at_weight';

/**
 * Which records does this set break, given all earlier sets of the exercise?
 * The first set ever is a starting point, not a record.
 */
export function recordsBroken(set: Pick<DoneSet, 'weightKg' | 'reps'>, earlier: Pick<DoneSet, 'weightKg' | 'reps'>[]): RecordKind[] {
  if (earlier.length === 0 || set.reps < 1) return [];
  const kinds: RecordKind[] = [];
  if (set.weightKg > Math.max(...earlier.map((s) => s.weightKg))) kinds.push('weight');
  const mine = e1rm(set.weightKg, set.reps);
  const best = Math.max(0, ...earlier.map((s) => e1rm(s.weightKg, s.reps) ?? 0));
  if (mine !== null && best > 0 && mine > best + 0.01) kinds.push('e1rm');
  const same = earlier.filter((s) => s.weightKg === set.weightKg);
  if (same.length > 0 && set.reps > Math.max(...same.map((s) => s.reps))) kinds.push('reps_at_weight');
  return kinds;
}

/** Stalled: at least 4 sessions in the last 42 days and no new best e1RM among them. */
export function isStalled(points: SessionPoint[], today: string): boolean {
  const from = addDays(today, -42);
  const recent = points.filter((p) => p.localDate > from && p.bestE1rm !== null);
  const before = points.filter((p) => p.localDate <= from && p.bestE1rm !== null);
  if (recent.length < 4 || before.length === 0) return false;
  return Math.max(...recent.map((p) => p.bestE1rm!)) <= Math.max(...before.map((p) => p.bestE1rm!)) + 0.01;
}

export interface Suggestion { weightKg: number; reps: number; reason: 'add_weight' | 'add_rep' | 'repeat' }

/**
 * Double progression: when every working set reached repMax, add weight and
 * start again at repMin; else aim for one more rep on the weakest set.
 */
export function suggestNext(lastWorkingSets: Pick<DoneSet, 'weightKg' | 'reps'>[], repMin: number, repMax: number, stepKg: number): Suggestion | null {
  if (lastWorkingSets.length === 0) return null;
  const weightKg = Math.max(...lastWorkingSets.map((s) => s.weightKg));
  const atTop = lastWorkingSets.filter((s) => s.weightKg === weightKg);
  const lowest = Math.min(...atTop.map((s) => s.reps));
  if (atTop.length === lastWorkingSets.length && lowest >= repMax) return { weightKg: weightKg + stepKg, reps: repMin, reason: 'add_weight' };
  if (lowest < repMin) return { weightKg, reps: repMin, reason: 'repeat' };
  return { weightKg, reps: Math.min(lowest + 1, repMax), reason: 'add_rep' };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week of the date. */
export function weekStart(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((day + 6) % 7));
}
