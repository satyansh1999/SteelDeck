import { router, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type FlatList } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { NO_FILTER, type WorkoutFilter } from '@/analytics/workoutFilter';
import { hasFilter } from '@/components/filter/filterTime';
import { ResultLine } from '@/components/filter/ResultLine';
import { WorkoutFilters } from '@/components/filter/WorkoutFilters';
import { HistoryCard } from '@/components/HistoryCard';
import { AppText, EmptyState, Field } from '@/components/ui';
import { formatMonth, parseDay } from '@/format/date';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { CHANGE_MS } from '@/motion';
import type { WorkoutSummary } from '@/repo/historyRepo';
import { findWorkouts, monthTotals } from '@/repo/historySearch';
import { space } from '@/theme';

const PAGE = 30;

type Row = { workout: WorkoutSummary; /** "2027-01" above the first workout of each month. */ month: string | null };
type Props = {
  filter: WorkoutFilter;
  onFilter: (filter: WorkoutFilter) => void;
  /** Kept by the page, because the calendar takes the place of this list for a while. */
  search: string;
  onSearch: (text: string) => void;
};

function withMonths(workouts: WorkoutSummary[]): Row[] {
  let last = '';
  return workouts.map((workout) => {
    const month = workout.localDate.slice(0, 7);
    const isNew = month !== last;
    last = month;
    return { workout, month: isNew ? month : null };
  });
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function MonthHeading({ month, workouts, sets, first }: { month: string; workouts: number; sets: number; first: boolean }) {
  const day = parseDay(`${month}-01`);
  return (
    <View testID={`month-${month}`} style={first ? null : styles.heading}>
      <AppText variant="section">{day ? formatMonth(day.getFullYear(), day.getMonth() + 1) : month}</AppText>
      <AppText variant="small" dim>{`${count(workouts, 'workout')} · ${count(sets, 'set')}`}</AppText>
    </View>
  );
}

/** The finished workouts with search and filters, for the tab History and for /workouts. Fills a Screen without `scroll`. */
export function HistoryList({ filter, onFilter, search, onSearch }: Props) {
  // One growing list instead of pages: it stays right when a workout is deleted or moved.
  const [limit, setLimit] = useState(PAGE);
  const workouts = useFocusedQuery((db) => findWorkouts(db, search, filter, limit), [search, filter, limit]);
  const totals = useFocusedQuery((db) => monthTotals(db, search, filter), [search, filter]);
  const rows = useMemo(() => withMonths(workouts), [workouts]);
  const list = useRef<FlatList<Row>>(null);
  useScrollToTop(list);

  // New results are read from the top.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [search, filter]);

  const changeSearch = (text: string) => {
    onSearch(text);
    setLimit(PAGE);
  };
  const changeFilter = (next: WorkoutFilter) => {
    onFilter(next);
    setLimit(PAGE);
  };
  const clearAll = () => {
    changeSearch('');
    changeFilter(NO_FILTER);
  };
  const loadMore = () => {
    // Fewer than asked for: these are all.
    if (workouts.length >= limit) setLimit(limit + PAGE);
  };
  const limited = search.trim() !== '' || hasFilter(filter);

  // An element and not a component: a new component with every letter would close the keyboard.
  const head = !limited && workouts.length === 0 ? undefined : (
    <View style={styles.head}>
      <Field label="Search" hideLabel value={search} onChangeText={changeSearch} placeholder="Workout, exercise or note" clearable testID="history-search" />
      <View style={styles.bar}>
        <WorkoutFilters filter={filter} onChange={changeFilter} onClearAll={clearAll} withTime />
      </View>
      <ResultLine search={search} filter={filter} shown={limited} />
    </View>
  );

  return (
    <Animated.FlatList
      ref={list}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={rows}
      keyExtractor={(row) => row.workout.id}
      // The gap of a deleted workout closes smoothly.
      itemLayoutAnimation={LinearTransition.duration(CHANGE_MS)}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onEndReached={loadMore}
      onEndReachedThreshold={1}
      ListHeaderComponent={head}
      ListEmptyComponent={limited ? (
        <EmptyState icon="search-outline" title="No workout found" text="Try other words or filters." action={{ label: 'Clear all', onPress: clearAll }} />
      ) : (
        <EmptyState
          testID="empty-history"
          icon="time-outline"
          title="No workouts yet"
          text="Your finished workouts appear here."
          action={{ label: 'Go to Workout', onPress: () => router.navigate('/') }}
        />
      )}
      renderItem={({ item, index }) => (
        <View style={styles.row}>
          {item.month ? <MonthHeading month={item.month} first={index === 0} {...(totals.get(item.month) ?? { workouts: 0, sets: 0 })} /> : null}
          <HistoryCard workout={item.workout} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  // Over the padding of the page, so that the chips and a swiped card go to the edge of the screen.
  list: { flex: 1, margin: -space.l },
  content: { flexGrow: 1, gap: space.m, padding: space.l },
  // The gap of the list is a little too much between the chips and the first month.
  head: { marginBottom: -space.xs },
  bar: { marginTop: space.s },
  row: { gap: space.s },
  heading: { marginTop: space.m },
});
