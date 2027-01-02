import { router, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { PROGRESS_TIMES, readTime, type ProgressTime } from '@/analytics/progressTime';
import type { ProgressLayout } from '@/analytics/sections/layout';
import type { Analysis } from '@/analytics/sections/types';
import { NO_FILTER, type WorkoutFilter } from '@/analytics/workoutFilter';
import { write } from '@/appDb';
import { useProgressLayout } from '@/components/customise/progressLayout';
import { TimeChips } from '@/components/filter/TimeChips';
import { WorkoutFilters } from '@/components/filter/WorkoutFilters';
import { SectionCard } from '@/components/progress/SectionCard';
import { filterText } from '@/components/progress/shared';
import { AppText, Button, EmptyState, HeaderButton, Screen, SettingsGear } from '@/components/ui';
import type { Db } from '@/db/db';
import { getSetting, setSetting } from '@/db/rows';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { useOpen } from '@/hooks/useOpen';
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

const CUSTOMISE = 'Customise Progress';

/** Opens the page to choose the sections from. Always the same function: useOpen gives a new one for each drawing. */
function useCustomise(): () => void {
  const open = useOpen();
  const latest = useRef(open);
  useLayoutEffect(() => { latest.current = open; });
  return useCallback(() => latest.current('/customise-progress'), []);
}

export default function ProgressScreen() {
  const today = useToday();
  const navigation = useNavigation();
  const customise = useCustomise();
  const [filter, setFilter] = useState(NO_FILTER);
  const data = useFocusedQuery((db) => readTab(db, filter, today), [filter, today]);
  // Does not wait for the focus as the data does: on the way back the cards already have their new order.
  const layout = useProgressLayout();
  const setTime = useCallback((time: ProgressTime) => remember('time', time), []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.buttons}>
          <HeaderButton icon="options-outline" label={CUSTOMISE} onPress={customise} testID="progress-customise" />
          <SettingsGear />
        </View>
      ),
    });
  }, [navigation, customise]);

  // Another order: what was in view is somewhere else now, so it starts at the top.
  const scroller = useRef<ScrollViewInstance>(null);
  const drawn = useRef(layout);
  useLayoutEffect(() => {
    if (drawn.current !== layout) scroller.current?.scrollTo({ y: 0, animated: false });
    drawn.current = layout;
  }, [layout]);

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
    if (layout.length === 0) {
      return (
        <Screen scroll>
          <EmptyState
            testID="progress-all-hidden"
            icon="options-outline"
            title="No sections shown"
            text="Choose what you want to see here."
            action={{ label: CUSTOMISE, onPress: customise }}
          />
        </Screen>
      );
    }
    return (
      <Screen scroll scrollRef={scroller}>
        <View>
          <TimeChips options={TIMES} value={time} onChange={setTime} testID="progress-time" />
          <WorkoutFilters filter={filter} onChange={setFilter} />
        </View>
        {analysis.state === 'ready'
          ? <Cards analysis={analysis} layout={layout} time={time} filterText={data.filterText} onCustomise={customise} />
          : <NothingFound onClear={() => setFilter(NO_FILTER)} />}
      </Screen>
    );
  }, [data, filter, layout, setTime, customise]);
}

/** Cards that fill the screen. The others are drawn a frame later, so that the tab opens quickly. */
const AT_ONCE = 3;
/** Cards whose bars rise when the tab is drawn for the first time after the start of the app. */
const RISING = 2;
let neverDrawn = true;

type CardsProps = {
  analysis: Extract<Analysis, { state: 'ready' }>;
  layout: ProgressLayout;
  time: ProgressTime;
  filterText: string;
  onCustomise: () => void;
};

function Cards({ analysis, layout, time, filterText: text, onCustomise }: CardsProps) {
  const onExercise = useCallback((id: string) => remember('exercise', id), []);
  const onMuscle = useCallback((muscle: string) => remember('muscle', muscle), []);
  const [all, setAll] = useState(false);
  // Only with the layout of that first drawing: a card that is shown later does not rise.
  const [risesWith] = useState(neverDrawn ? layout : null);
  useEffect(() => {
    neverDrawn = false;
    const frame = requestAnimationFrame(() => setAll(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const { timeText } = analysis;
  // "All" can be less than all. The chip can't say that.
  const cut = time === 'all' && timeText !== TIMES.find((t) => t.key === time)?.label;
  return (
    <View style={styles.cards}>
      {cut ? <AppText variant="small" dim>{timeText}</AppText> : null}
      {(all ? layout : layout.slice(0, AT_ONCE)).map((id, i) => (
        <SectionCard
          key={id}
          id={id}
          analysis={analysis}
          filterText={text}
          onExercise={onExercise}
          onMuscle={onMuscle}
          rise={risesWith === layout && i < RISING}
        />
      ))}
      {all ? <Button kind="plain" label={CUSTOMISE} onPress={onCustomise} testID="progress-customise-end" /> : null}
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
  buttons: { flexDirection: 'row' },
  cards: { gap: space.m },
});
