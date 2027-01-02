import { useNavigation, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppText, Card } from '@/components/ui';
import { formatDay } from '@/format/date';
import { formatVolume } from '@/format/volume';
import { useUnit } from '@/hooks/useUnit';
import type { WorkoutSummary } from '@/repo/historyRepo';
import { useTheme } from '@/theme';

/** A finished workout in the history and below the calendar. A tap opens it. */
export function HistoryCard({ workout }: { workout: WorkoutSummary }) {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const unit = useUnit();

  const minutes = Math.max(0, Math.round(workout.durationS / 60));
  const totals = `${minutes} min · ${workout.sets} ${workout.sets === 1 ? 'set' : 'sets'} · ${formatVolume(workout.volumeKg, unit)}`;

  const open = () => {
    // The second tap of a double tap comes when the workout is already in front.
    if (navigation.isFocused()) router.push({ pathname: '/workout/[id]', params: { id: workout.id } });
  };

  return (
    <View testID={`history-${workout.id}`}>
      <Card onPress={open}>
        <AppText style={styles.name}>{workout.name}</AppText>
        <AppText variant="small" dim>{formatDay(workout.localDate)}</AppText>
        <AppText variant="small">{totals}</AppText>
        {workout.exercises.length > 0 ? (
          <Text numberOfLines={1} style={[styles.exercises, { color: theme.textDim }]}>{workout.exercises.join(', ')}</Text>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '600' },
  exercises: { fontSize: 13 },
});
