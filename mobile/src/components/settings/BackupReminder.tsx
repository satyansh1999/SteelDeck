import { Pressable, StyleSheet } from 'react-native';
import { useDbQuery } from '@/appDb';
import { backupStatus } from '@/backup/backupStatus';
import { AppText } from '@/components/ui';
import { space } from '@/theme';

/** One quiet line, only when enough workouts are in no backup. */
export function BackupReminder({ onPress }: { onPress: () => void }) {
  const { remind, workoutsSince } = useDbQuery(backupStatus);
  if (!remind) return null;
  const text = `${workoutsSince} workouts are not in a backup yet`;
  return (
    <Pressable
      testID="backup-reminder"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityHint="Opens the settings"
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <AppText variant="small" dim style={styles.text}>{text}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: 48, justifyContent: 'center', paddingVertical: space.s },
  pressed: { opacity: 0.7 },
  text: { textAlign: 'center' },
});
