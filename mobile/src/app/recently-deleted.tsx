import { StyleSheet, View } from 'react-native';
import { daysBetween } from '@/analytics/nextUp';
import { useDbQuery, write } from '@/appDb';
import { AppText, Button, EmptyState, Screen } from '@/components/ui';
import { formatDay } from '@/format/date';
import { localDateOf } from '@/format/format';
import { useToday } from '@/hooks/useToday';
import { deletedWorkouts, restoreWorkout, TRASH_DAYS } from '@/repo/trashRepo';
import { cardRadius, space, useTheme } from '@/theme';

function deletedText(deletedAt: number, today: string): string {
  const days = daysBetween(localDateOf(deletedAt), today);
  if (days <= 0) return 'Deleted today';
  return days === 1 ? 'Deleted yesterday' : `Deleted ${days} days ago`;
}

/** Workouts of the last 30 days that can be brought back. */
export default function RecentlyDeletedScreen() {
  const theme = useTheme();
  const today = useToday();
  const workouts = useDbQuery((db) => deletedWorkouts(db, Date.now()));
  return (
    <Screen scroll>
      {workouts.length === 0 ? (
        <EmptyState title="Nothing here" text={`Workouts that you delete stay here for ${TRASH_DAYS} days.`} />
      ) : (
        <AppText dim>{`Workouts stay here for ${TRASH_DAYS} days. A restored workout comes back with all its sets.`}</AppText>
      )}
      {workouts.map(({ id, name, localDate, deletedAt }) => (
        <View key={id} testID={`deleted-${id}`} style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.texts}>
            <AppText style={styles.name}>{name}</AppText>
            <AppText variant="small" dim>{formatDay(localDate)}</AppText>
            <AppText variant="small" dim>{deletedText(deletedAt, today)}</AppText>
          </View>
          <Button
            kind="soft"
            label="Restore"
            accessibilityLabel={`Restore ${name}, ${formatDay(localDate)}`}
            testID={`restore-${id}`}
            onPress={() => write((env) => restoreWorkout(env, id))}
          />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, borderRadius: cardRadius, borderWidth: 1 },
  texts: { flex: 1, gap: 2 },
  name: { fontWeight: '600' },
});
