import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PROGRESS_TIMES, readTime, type ProgressTime } from '@/analytics/progressTime';
import type { Analysis } from '@/analytics/sections/types';
import { NO_FILTER, type WorkoutFilter } from '@/analytics/workoutFilter';
import { write } from '@/appDb';
import { TimeChips } from '@/components/filter/TimeChips';
import { WorkoutFilters } from '@/components/filter/WorkoutFilters';
import { ChangesCard, MusclesCard } from '@/components/progress/MuscleCards';
import { MuscleTimeCard } from '@/components/progress/MuscleTimeCard';
import { VolumeCard, WorkoutsCard } from '@/components/progress/OverTimeCards';
import { RecordsCard } from '@/components/progress/RecordsCard';
import { filterText } from '@/components/progress/shared';
import { StrengthCard } from '@/components/progress/StrengthCard';
import { AppText, EmptyState, Screen } from '@/components/ui';
import type { Db } from '@/db/db';
import { getSetting, setSetting } from '@/db/rows';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { useToday } from '@/hooks/useToday';
import { readAnalysis } from '@/repo/analysisRepo';
import { filterOptions } from '@/repo/filterRepo';
import { space } from '@/theme';

/** Kept after closing the app. The filter is not: a forgotten one would look like lost workouts. */
const KEYS = { time: 'progress_time', exercise: 'progress_exercise', muscle: 'progress_muscle' } as const;
const remember = (key: keyof typeof KEYS, value: string) => write(({ db }) => setSetting(db, KEYS[key], value));

const TIMES = PROGRESS_TIMES.map(({ value, label }) => ({ key: value, label }));

/** Everything from one time and one filter, so that all sections agree. */
function readTab(db: Db, filter: WorkoutFilter, today: string) {
  const time = readTime(getSetting(db, KEYS.time));
  const input = { time, filter, today, exerciseId: getSetting(db, KEYS.exercise), muscle: getSetting(db, KEYS.muscle) };
  return { time, analysis: readAnalysis(db, input), filterText: filterText(filter, filterOptions(db)) };
}

export default function ProgressScreen() {
  const today = useToday();
  const [filter, setFilter] = useState(NO_FILTER);
  const data = useFocusedQuery((db) => readTab(db, filter, today), [filter, today]);
  const setTime = useCallback((time: ProgressTime) => remember('time', time), []);
  // Writes of other screens draw this one again, but not what is in it.
  return useMemo(() => {
    const { analysis, time } = data;
    if (analysis.state === 'no_workouts') {
      return (
        <Screen scroll>
          <EmptyState
            testID="empty-progress"
            icon="stats-chart-outline"
            title="No workouts yet"
            text="Finish a workout and you see here how you are doing."
            action={{ label: 'Go to Workout', onPress: () => router.navigate('/') }}
          />
        </Screen>
      );
    }
    return (
      <Screen scroll>
        <View>
          <TimeChips options={TIMES} value={time} onChange={setTime} testID="progress-time" />
          <WorkoutFilters filter={filter} onChange={setFilter} />
        </View>
        {analysis.state === 'ready'
          ? <Cards analysis={analysis} time={time} filterText={data.filterText} />
          : <NothingFound onClear={() => setFilter(NO_FILTER)} />}
      </Screen>
    );
  }, [data, filter, setTime]);
}

type CardsProps = { analysis: Extract<Analysis, { state: 'ready' }>; time: ProgressTime; filterText: string };

function Cards({ analysis: { sections, kind, timeText }, time, filterText: text }: CardsProps) {
  const onExercise = useCallback((id: string) => remember('exercise', id), []);
  const onMuscle = useCallback((muscle: string) => remember('muscle', muscle), []);
  const common = { filterText: text, timeText };
  // "All" can be less than all. The chip can't say that.
  const cut = time === 'all' && timeText !== TIMES.find((t) => t.key === time)?.label;
  return (
    <View style={styles.cards}>
      {cut ? <AppText variant="small" dim>{timeText}</AppText> : null}
      <WorkoutsCard section={sections.workouts} kind={kind} {...common} />
      <VolumeCard section={sections.volume} kind={kind} {...common} />
      <StrengthCard section={sections.strength} kind={kind} onExercise={onExercise} {...common} />
      <RecordsCard section={sections.records} {...common} />
      <MusclesCard section={sections.muscles} {...common} />
      <MuscleTimeCard section={sections.muscle_time} kind={kind} onMuscle={onMuscle} {...common} />
      <ChangesCard section={sections.changes} filterText={text} />
    </View>
  );
}

function NothingFound({ onClear }: { onClear: () => void }) {
  return (
    <View accessibilityLiveRegion="polite">
      <EmptyState
        icon="search-outline"
        title="Nothing found"
        text="No set matches these filters."
        action={{ label: 'Clear all', onPress: onClear, kind: 'plain' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space.m },
});
