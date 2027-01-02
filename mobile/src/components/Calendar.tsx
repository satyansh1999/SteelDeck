import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { shadeOf, type Shade } from '@/analytics/shade';
import { useDbQuery } from '@/appDb';
import { CalendarKey, ShadeCircle } from '@/components/CalendarKey';
import { formatDay, formatMonth } from '@/format/date';
import { localDateOf } from '@/format/format';
import { monthGrid } from '@/format/month';
import { listWorkouts } from '@/repo/historyRepo';
import { space, useTheme } from '@/theme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** More than anybody does in a month. */
const ALL = 1000;

type Props = {
  selected: string | null;
  onDay: (date: string) => void;
};

export function Calendar({ selected, onDay }: Props) {
  const theme = useTheme();
  const today = useToday();
  const [shown, setShown] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });

  const weeks = monthGrid(shown.year, shown.month);
  const days = weeks.flat().filter((day) => day !== null);
  const from = days[0];
  const to = days[days.length - 1];
  const workouts = useDbQuery((db) => listWorkouts(db, { limit: ALL, from, to }), [from, to]);
  const perDay = new Map<string, { workouts: number; sets: number }>();
  for (const { localDate, sets } of workouts) {
    const day = perDay.get(localDate) ?? { workouts: 0, sets: 0 };
    perDay.set(localDate, { workouts: day.workouts + 1, sets: day.sets + sets });
  }
  const most = Math.max(0, ...[...perDay.values()].map((day) => day.sets));

  // The updater form, so that quick taps all count.
  const move = (months: number) => setShown(({ year, month }) => {
    const first = new Date(year, month - 1 + months, 1);
    return { year: first.getFullYear(), month: first.getMonth() + 1 };
  });

  return (
    <View style={styles.calendar}>
      <View style={styles.header}>
        <Arrow icon="chevron-back" label="Previous month" testID="month-prev" onPress={() => move(-1)} />
        <View style={styles.titles} accessibilityLiveRegion="polite">
          <Text testID="month-title" accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            {formatMonth(shown.year, shown.month)}
          </Text>
          <Text testID="month-count" style={[styles.small, { color: theme.textDim }]}>{countText(workouts.length)}</Text>
        </View>
        <Arrow icon="chevron-forward" label="Next month" testID="month-next" onPress={() => move(1)} />
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((name) => (
          <Text key={name} maxFontSizeMultiplier={1.2} style={[styles.weekday, styles.small, { color: theme.textDim }]}>{name}</Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((date, column) => (date === null ? <View key={column} style={styles.cell} /> : (
            <Day
              key={column}
              date={date}
              workouts={perDay.get(date)?.workouts ?? 0}
              sets={perDay.get(date)?.sets ?? 0}
              shade={shadeOf(perDay.has(date), perDay.get(date)?.sets ?? 0, most)}
              today={date === today}
              selected={date === selected}
              onPress={() => onDay(date)}
            />
          )))}
        </View>
      ))}
      {perDay.size > 1 ? <CalendarKey /> : null}
    </View>
  );
}

type DayProps = { date: string; workouts: number; sets: number; shade: Shade; today: boolean; selected: boolean; onPress: () => void };

/** From the inside out: a filled circle = workout, darker with more sets, a ring = today, a box = selected. All three can be seen together. */
function Day({ date, workouts, sets, shade, today, selected, onPress }: DayProps) {
  const theme = useTheme();
  const trained = workouts > 0;
  return (
    <Pressable
      testID={`day-${date}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${formatDay(date)}, ${countText(workouts)}`}
      accessibilityHint={[today && 'Today', trained && `${sets} ${sets === 1 ? 'set' : 'sets'}`].filter(Boolean).join(', ') || undefined}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.cell, selected && { borderColor: theme.text, backgroundColor: theme.card }, pressed && styles.pressed]}
    >
      <View style={[styles.ring, today && { borderColor: theme.accent }]}>
        <View style={styles.circle}>
          <ShadeCircle shade={shade} size={30} />
          <Text
            maxFontSizeMultiplier={1.3}
            style={[styles.number, (today || trained) && styles.bold, { color: shade === 3 ? theme.onAccent : theme.text }]}
          >
            {Number(date.slice(8))}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

type ArrowProps = { icon: 'chevron-back' | 'chevron-forward'; label: string; testID: string; onPress: () => void };

function Arrow({ icon, label, testID, onPress }: ArrowProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={theme.accent} />
    </Pressable>
  );
}

function countText(workouts: number): string {
  return `${workouts} ${workouts === 1 ? 'workout' : 'workouts'}`;
}

/** The date of today. Changes by itself if the app stays open past midnight. */
function useToday(): string {
  const [today, setToday] = useState(() => localDateOf(Date.now()));
  useEffect(() => {
    // The same text again draws nothing. Timers stand still in the background, so also look on return.
    const check = () => setToday(localDateOf(Date.now()));
    const timer = setInterval(check, 30_000);
    const state = AppState.addEventListener('change', check);
    return () => {
      clearInterval(timer);
      state.remove();
    };
  }, []);
  return today;
}

const styles = StyleSheet.create({
  calendar: { gap: space.xs },
  header: { flexDirection: 'row', alignItems: 'center' },
  titles: { flex: 1, alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '600', textAlign: 'center' },
  small: { fontSize: 13 },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  // The border is always there, so that nothing moves when a day is selected.
  cell: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 8, borderColor: 'transparent' },
  ring: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  circle: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 15, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '600' },
  pressed: { opacity: 0.5 },
});
