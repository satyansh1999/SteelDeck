import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { shownRecords } from '@/analytics/records';
import { recordText } from '@/analytics/summaryText';
import { useDbQuery } from '@/appDb';
import { relevantSets } from '@/components/workout/records';
import { spoken } from '@/components/workout/spoken';
import type { Unit } from '@/format/format';
import { doneSets } from '@/repo/statsRepo';
import type { Workout } from '@/repo/workoutRepo';
import { radius, space, useTheme } from '@/theme';

/** One sentence about the records of a finished workout. Nothing without one. */
export function RecordLine({ workout, unit }: { workout: Workout; unit: Unit }) {
  const theme = useTheme();
  const text = useDbQuery((db) => recordText(workout.exercises
    // An exercise can stand twice in a workout.
    .filter((e, i, all) => all.findIndex((other) => other.exerciseId === e.exerciseId) === i)
    .map(({ exerciseId, name, tracking }) => ({
      name,
      tracking,
      events: shownRecords(relevantSets(doneSets(db, exerciseId)), tracking).filter((event) => event.workoutId === workout.id),
    })), unit), [workout, unit]);
  if (!text) return null;
  return (
    <View style={[styles.box, { backgroundColor: theme.emberSoft }]}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Ionicons name="trophy" size={20} color={theme.ember} />
      </View>
      <Text testID="summary-record" accessibilityLabel={spoken(text)} style={[styles.text, { color: theme.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m, padding: space.m, borderRadius: radius },
  text: { flex: 1, fontSize: 16, fontWeight: '600' },
});
