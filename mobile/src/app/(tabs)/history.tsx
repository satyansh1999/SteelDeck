import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { Calendar } from '@/components/Calendar';
import { HistoryCard } from '@/components/HistoryCard';
import { HistoryList } from '@/components/HistoryList';
import { AppText, Chip, Screen } from '@/components/ui';
import { formatDay } from '@/format/date';
import { listWorkouts } from '@/repo/historyRepo';
import { space } from '@/theme';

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
