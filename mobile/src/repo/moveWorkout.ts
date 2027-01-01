import { saveRow, type Env } from '../db/rows.ts';
import { parseDay } from '../format/date.ts';
import { getWorkout } from './workoutRepo.ts';

const DAY_MS = 86_400_000;

/**
 * Moves a workout to another day, YYYY-MM-DD. Throws BAD_DATE or FUTURE_DATE.
 * The same day changes nothing.
 *
 * The start moves by calendar days, not by 24 hours, so 18:00 stays 18:00 when the clocks
 * change in between. (A time that the clocks skip on the new day becomes one hour later.) The end keeps its
 * distance to the start: the duration is what was measured, and the end is never before the start.
 * The times of the ticks move along: charts and records put the workouts in order by them.
 */
export function moveWorkout(env: Env, id: string, newDate: string, today: string): void {
  const workout = getWorkout(env.db, id);
  if (!workout) throw new Error('WORKOUT_NOT_FOUND');
  const to = parseDay(newDate);
  if (!to) throw new Error('BAD_DATE');
  if (newDate === workout.localDate) return;
  // Texts like these sort like the days.
  if (newDate > today) throw new Error('FUTURE_DATE');

  const from = parseDay(workout.localDate) ?? new Date(workout.startedAt);
  // Rounded, because a day can have 23 or 25 hours.
  const days = Math.round((to.getTime() - from.getTime()) / DAY_MS);
  const start = new Date(workout.startedAt);
  start.setDate(start.getDate() + days);
  const startedAt = start.getTime();
  saveRow(env, 'workouts', {
    id,
    local_date: newDate,
    started_at: startedAt,
    ended_at: workout.endedAt === null ? null : startedAt + (workout.endedAt - workout.startedAt),
  });
  const moved = startedAt - workout.startedAt;
  for (const set of workout.exercises.flatMap((e) => e.sets)) {
    if (set.completedAt !== null) saveRow(env, 'workout_sets', { id: set.id, completed_at: set.completedAt + moved });
  }
}
