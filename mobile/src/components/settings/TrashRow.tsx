import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { AppText, Tap } from '@/components/ui';
import { useOpen } from '@/hooks/useOpen';
import { deletedWorkouts } from '@/repo/trashRepo';
import { cardRadius, space, useTheme } from '@/theme';

/** The way to the deleted workouts. */
export function TrashRow() {
  const theme = useTheme();
  const open = useOpen();
  const count = useDbQuery((db) => deletedWorkouts(db, Date.now()).length);
  const text = count === 1 ? '1 workout' : `${count} workouts`;
  return (
    <Tap
      testID="trash-row"
      onPress={() => open('/recently-deleted')}
      scale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`Recently deleted, ${text}`}
      style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }]}
    >
      <View style={styles.texts}>
        <AppText>Recently deleted</AppText>
        <AppText variant="small" dim>{text}</AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.textDim} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.l, paddingVertical: space.s, borderRadius: cardRadius, borderWidth: 1 },
  texts: { flex: 1 },
});
