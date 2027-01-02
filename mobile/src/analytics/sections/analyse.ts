import { timeText } from '../progressTime.ts';
import { contextOf, type AnalysisData } from './data.ts';
import { changesSection, musclesSection } from './muscles.ts';
import { lengthSection } from './length.ts';
import { muscleTimeSection, setsSection, volumeSection, workoutsSection } from './overTime.ts';
import { balanceSection, repRangesSection, weekdaysSection } from './parts.ts';
import { recordsSection } from './records.ts';
import { strengthSection } from './strength.ts';
import { tallyOf } from './tally.ts';
import { topExercisesSection } from './topExercises.ts';
import type { Analysis, AnalysisInput, AnalysisSettings } from './types.ts';

/** All sections from the same workouts, one time and one filter, so that they always agree. */
export function analyse(data: AnalysisData, input: AnalysisInput, settings: AnalysisSettings): Analysis {
  const ctx = contextOf(data, input, settings);
  if (!ctx) return { state: 'no_workouts' };
  const { muscles, routineIds, exerciseIds } = input.filter;
  // Without a filter it is the time that has nothing, and each section says so.
  if (ctx.found.length === 0 && muscles.length + routineIds.length + exerciseIds.length > 0) return { state: 'nothing_found' };
  const tally = tallyOf(ctx);
  return {
    state: 'ready', kind: ctx.kind, from: ctx.from, to: ctx.to, timeText: timeText(input.time, input.today, ctx.first),
    sections: {
      workouts: workoutsSection(ctx),
      volume: volumeSection(ctx),
      strength: strengthSection(ctx),
      records: recordsSection(ctx),
      muscles: musclesSection(ctx),
      muscle_time: muscleTimeSection(ctx),
      changes: changesSection(ctx),
      rep_ranges: repRangesSection(tally),
      top_exercises: topExercisesSection(ctx, tally),
      weekdays: weekdaysSection(ctx),
      sets: setsSection(ctx, tally),
      length: lengthSection(ctx),
      balance: balanceSection(ctx, tally),
    },
  };
}
