/** How dark a day of the calendar is: 0 nothing done, 3 among the days with the most sets of the month. */
export type Shade = 0 | 1 | 2 | 3;

/** `trained`: a workout without a counted set is still a workout. */
export function shadeOf(trained: boolean, sets: number, most: number): Shade {
  if (!trained) return 0;
  if (most <= 0 || sets * 3 > most * 2) return 3;
  return sets * 3 > most ? 2 : 1;
}
