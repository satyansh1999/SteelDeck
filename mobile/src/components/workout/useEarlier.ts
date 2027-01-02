import { useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import type { DoneSet } from '@/analytics/strength';
import { env } from '@/appDb';
import { relevantSets } from '@/components/workout/records';
import type { Tracking } from '@/data/muscles';
import { targetSets } from '@/repo/overviewRepo';
import { doneSets } from '@/repo/statsRepo';

/** Goes up each time the screen gets the focus back. */
export function useVisit(): number {
  const focused = useIsFocused();
  const [visit, setVisit] = useState({ count: 0, focused });
  if (visit.focused !== focused) setVisit({ count: focused ? visit.count + 1 : visit.count, focused });
  return visit.count;
}

type Input = {
  exerciseId: string;
  tracking: Tracking;
  workoutId: string;
  /** Start of the workout. It moves with "Change date". */
  startedAt: number;
  /** false for an old workout that is being corrected. */
  open: boolean;
  visit: number;
};

export interface Earlier {
  /** What the sets of this workout have to beat. */
  records: DoneSet[];
  /** The working sets of last time, for the target. Empty in an old workout. */
  lastWorking: DoneSet[];
}

/**
 * The workouts before this one. Not with useDbQuery: that would read years of sets again for every
 * card after every tick. While the screen is in front, only this workout can change, so it is
 * enough to read them once per visit.
 */
export function useEarlier({ exerciseId, tracking, workoutId, startedAt, open, visit }: Input): Earlier {
  return useMemo(() => {
    if (tracking === 'duration') return { records: [], lastWorking: [] };
    // Nothing is newer than the open workout. In an old one a later workout is not a rival.
    const before = doneSets(env.db, exerciseId)
      .filter((s) => s.workoutId !== workoutId && (open || s.completedAt <= startedAt));
    const working = open && tracking === 'weight_reps' ? targetSets(env.db, exerciseId, workoutId) : [];
    const last = working.at(-1)?.workoutId;
    return { records: relevantSets(before), lastWorking: working.filter((s) => s.workoutId === last) };
  }, [exerciseId, tracking, workoutId, startedAt, open, visit]);
}
