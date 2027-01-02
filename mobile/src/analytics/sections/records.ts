import { formatDay } from '../../format/date.ts';
import { fromKg, type Unit } from '../../format/format.ts';
import { setText } from '../bestSet.ts';
import { e1rm } from '../strength.ts';
import type { AnalysisSet, AnalysisWorkout, Context } from './data.ts';
import { countNumber, measureNumber } from './texts.ts';
import { RECORDS_AT_FIRST, type EmptySection, type RecordRow, type RecordsSection } from './types.ts';

/** What the earlier sets of an exercise reached. */
interface Best { firstWorkout: string; weightKg: number; estimate: number; repsAt: Map<number, number> }

/** The same rules as recordsBroken and shownRecords, without looking at every earlier set again. */
function isRecord({ exercise, weightKg, reps }: AnalysisSet, best: Best): boolean {
  if (reps < 1) return false;
  if (weightKg > best.weightKg) return true;
  const sameWeight = best.repsAt.get(weightKg);
  if (sameWeight !== undefined && reps > sameWeight) return true;
  // The body is not in the number, so its estimate says nothing.
  if (exercise.tracking === 'bodyweight_reps') return false;
  const mine = e1rm(weightKg, reps);
  return mine !== null && best.estimate > 0 && mine > best.estimate + 0.01;
}

/** The set that a row shows: the highest estimate, without estimates the last one. */
function better(now: AnalysisSet, before: AnalysisSet | undefined): boolean {
  if (!before || now.exercise.tracking === 'bodyweight_reps') return true;
  const [mine, other] = [e1rm(now.weightKg, now.reps), e1rm(before.weightKg, before.reps)];
  return other === null || (mine !== null && mine > other);
}

export interface RecordOf { workout: AnalysisWorkout; set: AnalysisSet }

/** One for each exercise and workout with a record, newest workout first. `workouts` are all, oldest first. */
export function recordsOf(workouts: AnalysisWorkout[]): RecordOf[] {
  const bests = new Map<string, Best>();
  const byWorkout: RecordOf[][] = [];
  for (const workout of workouts) {
    const shown = new Map<string, AnalysisSet>();
    for (const set of workout.sets) {
      const { exerciseId: id, tracking } = set.exercise;
      if (tracking === 'duration') continue;
      const best = bests.get(id) ?? { firstWorkout: workout.id, weightKg: -Infinity, estimate: 0, repsAt: new Map<number, number>() };
      bests.set(id, best);
      // The first workout is only a start.
      if (best.firstWorkout !== workout.id && isRecord(set, best) && better(set, shown.get(id))) shown.set(id, set);
      best.weightKg = Math.max(best.weightKg, set.weightKg);
      best.estimate = Math.max(best.estimate, e1rm(set.weightKg, set.reps) ?? 0);
      best.repsAt.set(set.weightKg, Math.max(best.repsAt.get(set.weightKg) ?? 0, set.reps));
    }
    if (shown.size > 0) byWorkout.push([...shown.values()].map((set) => ({ workout, set })));
  }
  return byWorkout.reverse().flat();
}

function spokenSet({ exercise, weightKg, reps }: AnalysisSet, unit: Unit): string {
  const many = countNumber(reps, 'rep').spoken;
  if (weightKg === 0) return many;
  const measure = exercise.tracking === 'bodyweight_reps' ? 'added_weight' : 'one_rep_max';
  return `${measureNumber(measure, fromKg(weightKg, unit), unit).spoken}, ${many}`;
}

export function recordsSection(ctx: Context): RecordsSection | EmptySection {
  const found = new Set(ctx.found);
  const rows = recordsOf(ctx.data.workouts)
    .filter(({ workout, set }) => found.has(workout) && ctx.shareOf(set.exercise) > 0)
    .map(({ workout, set }): RecordRow => {
      const { exerciseId, name, tracking } = set.exercise;
      const day = formatDay(workout.localDate);
      return {
        key: `${workout.id}-${exerciseId}`, exerciseId, workoutId: workout.id, name, day,
        text: setText(set, tracking, ctx.unit), spoken: `${name}, ${spokenSet(set, ctx.unit)}, ${day}`,
      };
    });
  if (rows.length === 0) return { state: 'empty', text: 'No new record in this time' };
  return { state: 'ready', number: countNumber(rows.length, 'record'), rows, more: rows.length > RECORDS_AT_FIRST ? `Show all ${rows.length}` : null };
}
