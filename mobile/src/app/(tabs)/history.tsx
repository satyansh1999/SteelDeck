import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { Calendar } from '@/components/Calendar';
import { HistoryCard } from '@/components/HistoryCard';
import { AppText, Chip, EmptyState, Screen } from '@/components/ui';
import { formatDay, formatMonth, parseDay } from '@/format/date';
import { listWorkouts, type WorkoutSummary } from '@/repo/historyRepo';
import { space } from '@/theme';

const PAGE = 30;

export default function HistoryScreen() {
  const [view, setView] = useState<'list' | 'calendar'>('list');
  return (
    <Screen>
      <View style={styles.screen}>
        <View style={styles.chips}>
          <Chip label="List" selected={view === 'list'} onPress={() => setView('list')} testID="chip-list" />
          <Chip label="Calendar" selected={view === 'calendar'} onPress={() => setView('calendar')} testID="chip-calendar" />
        </View>
        {view === 'list' ? <HistoryList /> : <HistoryCalendar />}
      </View>
    </Screen>
  );
}

/** "January 2027" above the first workout of each month, null above the others. */
function withHeadings(workouts: WorkoutSummary[]): { workout: WorkoutSummary; heading: string | null }[] {
  let last: string | null = null;
  return workouts.map((workout) => {
    const day = parseDay(workout.localDate);
    const month = day ? formatMonth(day.getFullYear(), day.getMonth() + 1) : null;
    const heading = month === last ? null : month;
    last = month;
    return { workout, heading };
  });
}

function HistoryList() {
  // One growing list instead of pages: it stays right when a workout is deleted or moved.
  const [limit, setLimit] = useState(PAGE);
  const workouts = useDbQuery((db) => listWorkouts(db, { limit }), [limit]);
  const rows = useMemo(() => withHeadings(workouts), [workouts]);

  const loadMore = () => {
    // Fewer than asked for: these are all.
    if (workouts.length >= limit) setLimit(limit + PAGE);
  };

  return (
    <FlatList
      style={styles.fill}
      contentContainerStyle={styles.list}
      data={rows}
      keyExtractor={(row) => row.workout.id}
      onEndReached={loadMore}
      onEndReachedThreshold={1}
      ListEmptyComponent={<EmptyState title="No workouts yet" text="Your finished workouts appear here." />}
      renderItem={({ item }) => (
        <View style={styles.row}>
          {item.heading ? <AppText variant="heading" style={styles.heading}>{item.heading}</AppText> : null}
          <HistoryCard workout={item.workout} />
        </View>
      )}
    />
  );
}

function HistoryCalendar() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.list}>
      <Calendar selected={selected} onDay={setSelected} />
      {selected === null
        ? <AppText dim style={styles.hint}>Tap a day to see its workouts.</AppText>
        : <DayWorkouts date={selected} />}
    </ScrollView>
  );
}

function DayWorkouts({ date }: { date: string }) {
  const workouts = useDbQuery((db) => listWorkouts(db, { limit: 100, from: date, to: date }), [date]);
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <AppText variant="heading" style={styles.heading}>{formatDay(date)}</AppText>
      {workouts.length === 0 ? <AppText dim>No workouts on this day</AppText> : null}
      {workouts.map((workout) => <HistoryCard key={workout.id} workout={workout} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: space.m },
  chips: { flexDirection: 'row', gap: space.m },
  fill: { flex: 1 },
  list: { gap: space.m, paddingBottom: space.s },
  row: { gap: space.m },
  heading: { marginTop: space.s },
  hint: { textAlign: 'center' },
});
