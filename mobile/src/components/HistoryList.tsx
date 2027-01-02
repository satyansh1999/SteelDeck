import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type FlatList } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useDbQuery } from '@/appDb';
import { HistoryCard } from '@/components/HistoryCard';
import { AppText, EmptyState, Field } from '@/components/ui';
import { formatMonth, parseDay } from '@/format/date';
import type { WorkoutSummary } from '@/repo/historyRepo';
import { findWorkouts, monthTotals } from '@/repo/historySearch';
import { CHANGE_MS } from '@/motion';
import { space } from '@/theme';

const PAGE = 30;

type Row = { workout: WorkoutSummary; /** "2027-01" above the first workout of each month. */ month: string | null };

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

function MonthHeading({ month, workouts, sets }: { month: string; workouts: number; sets: number }) {
  const day = parseDay(`${month}-01`);
  return (
    <View testID={`month-${month}`} style={styles.heading}>
      <AppText variant="heading">{day ? formatMonth(day.getFullYear(), day.getMonth() + 1) : month}</AppText>
      <AppText variant="small" dim>{`${count(workouts, 'workout')} · ${count(sets, 'set')}`}</AppText>
    </View>
  );
}

export function HistoryList() {
  const [search, setSearch] = useState('');
  // One growing list instead of pages: it stays right when a workout is deleted or moved.
  const [limit, setLimit] = useState(PAGE);
  const workouts = useDbQuery((db) => findWorkouts(db, search, limit), [search, limit]);
  const totals = useDbQuery((db) => monthTotals(db, search), [search]);
  const rows = useMemo(() => withMonths(workouts), [workouts]);
  const list = useRef<FlatList<Row>>(null);

  // New results are read from the top.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [search]);

  const change = (text: string) => {
    setSearch(text);
    setLimit(PAGE);
  };
  const loadMore = () => {
    // Fewer than asked for: these are all.
    if (workouts.length >= limit) setLimit(limit + PAGE);
  };
  const searching = search.trim() !== '';
  const nothing = !searching && workouts.length === 0;

  return (
    <View style={styles.screen}>
      {nothing ? null : <Field label="Search" value={search} onChangeText={change} placeholder="Workout, exercise or note" clearable />}
      <Animated.FlatList
        ref={list}
        style={styles.fill}
        contentContainerStyle={styles.list}
        data={rows}
        keyExtractor={(row) => row.workout.id}
        // The gap of a deleted workout closes smoothly.
        itemLayoutAnimation={LinearTransition.duration(CHANGE_MS)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={1}
        ListEmptyComponent={searching ? (
          <EmptyState title="No workout found" text="Try another word." action={{ label: 'Clear search', onPress: () => change('') }} />
        ) : (
          <EmptyState title="No workouts yet" text="Your finished workouts appear here." />
        )}
        renderItem={({ item }) => (
          <View style={styles.row}>
            {item.month ? <MonthHeading month={item.month} {...(totals.get(item.month) ?? { workouts: 0, sets: 0 })} /> : null}
            <HistoryCard workout={item.workout} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: space.s },
  fill: { flex: 1 },
  list: { gap: space.m, paddingBottom: space.s },
  row: { gap: space.m },
  heading: { marginTop: space.s },
});
