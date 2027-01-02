import type { SessionPoint } from './strength.ts';

export interface ExerciseCompare { now: SessionPoint; before: SessionPoint | null; volumeDiffKg: number; e1rmDiffKg: number | null }

/** points of one exercise, oldest first. null when the workout is not among them. */
export function compareWithBefore(points: SessionPoint[], workoutId: string): ExerciseCompare | null {
  const i = points.findIndex((p) => p.workoutId === workoutId);
  if (i < 0) return null;
  const now = points[i];
  if (i === 0) return { now, before: null, volumeDiffKg: 0, e1rmDiffKg: null };
  const before = points[i - 1];
  return {
    now,
    before,
    volumeDiffKg: now.volumeKg - before.volumeKg,
    e1rmDiffKg: now.bestE1rm === null || before.bestE1rm === null ? null : now.bestE1rm - before.bestE1rm,
  };
}
