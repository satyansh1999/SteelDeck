import type { Workout } from '../../repo/workoutRepo.ts';

/** What is lost, below "Discard workout?". */
export function discardText({ exercises }: Pick<Workout, 'exercises'>): string {
  const ticked = exercises.flatMap((e) => e.sets).filter((s) => s.completedAt !== null).length;
  if (ticked === 0) return 'No set is ticked yet. This workout will be removed.';
  return `This workout and its ${ticked === 1 ? '1 ticked set' : `${ticked} ticked sets`} will be removed.`;
}
