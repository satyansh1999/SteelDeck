import { useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { NO_FILTER, type WorkoutFilter } from '@/analytics/workoutFilter';
import { useDbQuery } from '@/appDb';
import { Calendar } from '@/components/Calendar';
import { moveTime } from '@/components/filter/filterTime';
import { HistoryCard } from '@/components/HistoryCard';
import { HistoryList } from '@/components/HistoryList';
import { AppText, HeaderButton, Screen, SettingsGear } from '@/components/ui';
import { formatDay } from '@/format/date';
import { useToday } from '@/hooks/useToday';
import { listWorkouts } from '@/repo/historyRepo';
import { space } from '@/theme';

/** A tab is never closed, so its search and filter stay until the app is closed. */
export default function HistoryScreen() {
  const navigation = useNavigation();
  const today = useToday();
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState({ filter: NO_FILTER, day: today });
  if (chosen.day !== today) setChosen({ filter: moveTime(chosen.filter, chosen.day, today), day: today });
  const setFilter = (filter: WorkoutFilter) => setChosen({ filter, day: today });

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.buttons}>
          {view === 'list'
            ? <HeaderButton icon="calendar-outline" label="Show calendar" onPress={() => setView('calendar')} testID="chip-calendar" />
            : <HeaderButton icon="list-outline" label="Show list" onPress={() => setView('list')} testID="chip-list" />}
          <SettingsGear />
        </View>
      ),
    });
  }, [navigation, view]);

  return (
    <Screen>
      {view === 'list'
        ? <HistoryList filter={chosen.filter} onFilter={setFilter} search={search} onSearch={setSearch} />
        : <HistoryCalendar />}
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
      <AppText variant="section" style={styles.heading}>{formatDay(date)}</AppText>
      {workouts.length === 0 ? <AppText dim>No workouts on this day</AppText> : null}
      {workouts.map((workout) => <HistoryCard key={workout.id} workout={workout} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row' },
  // Over the padding of the page, as the list.
  fill: { flex: 1, margin: -space.l },
  list: { gap: space.m, padding: space.l },
  row: { gap: space.m },
  heading: { marginTop: space.s },
  hint: { textAlign: 'center' },
});
