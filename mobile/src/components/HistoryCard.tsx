import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SwipeToDelete } from '@/components/SwipeToDelete';
import { AppText, Tap } from '@/components/ui';
import { formatDay } from '@/format/date';
import { formatVolume } from '@/format/volume';
import { useOpen } from '@/hooks/useOpen';
import { useUnit } from '@/hooks/useUnit';
import type { WorkoutSummary } from '@/repo/historyRepo';
import { cardRadius, space, useTheme } from '@/theme';
import { deleteWithUndo } from '@/undo';

const ACTIONS = [{ name: 'delete', label: 'Delete workout' }];

/** A finished workout in the history and below the calendar. A tap opens it, a swipe to the left deletes it. */
export const HistoryCard = memo(function HistoryCard({ workout }: { workout: WorkoutSummary }) {
  const theme = useTheme();
  const unit = useUnit();
  const open = useOpen();
  const { id, name, localDate, sets, exercises } = workout;

  const minutes = Math.max(0, Math.round(workout.durationS / 60));
  const totals = `${minutes} min · ${sets} ${sets === 1 ? 'set' : 'sets'} · ${formatVolume(workout.volumeKg, unit)}`;
  const names = exercises.join(', ');
  const date = formatDay(localDate);
  const remove = () => deleteWithUndo(id);

  return (
    <SwipeToDelete onDelete={remove}>
      <Tap
        testID={`history-${id}`}
        onPress={() => open({ pathname: '/workout/[id]', params: { id } })}
        scale={0.98}
        accessibilityRole="button"
        accessibilityLabel={[name, date, totals, names].filter(Boolean).join(', ')}
        accessibilityActions={ACTIONS}
        onAccessibilityAction={remove}
        style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <View style={styles.date}>
          <AppText variant="small" dim>{date.slice(0, 3)}</AppText>
          <AppText style={styles.day}>{Number(localDate.slice(8))}</AppText>
        </View>
        <View style={styles.texts}>
          <AppText style={styles.name}>{name}</AppText>
          <AppText variant="small">{totals}</AppText>
          {names ? <Text numberOfLines={1} style={[styles.exercises, { color: theme.textDim }]}>{names}</Text> : null}
        </View>
      </Tap>
    </SwipeToDelete>
  );
});

const styles = StyleSheet.create({
  card: {
    minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: space.m,
    paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: cardRadius, borderWidth: 1,
  },
  date: { minWidth: 36, alignItems: 'center' },
  day: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  texts: { flex: 1, gap: 2 },
  name: { fontWeight: '600' },
  exercises: { fontSize: 13 },
});
