import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useOpen } from '@/hooks/useOpen';
import { space, useTheme } from '@/theme';

type Props = {
  workoutId: string;
  /** No line above the first row. */
  first: boolean;
  label: string;
  testID: string;
  children: ReactNode;
};

/** A row that opens a workout. */
export function WorkoutRow({ workoutId, first, label, testID, children }: Props) {
  const theme = useTheme();
  const open = useOpen();
  return (
    <Pressable
      onPress={() => open({ pathname: '/workout/[id]', params: { id: workoutId } })}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.content}>{children}</View>
      <Ionicons name="chevron-forward" size={18} color={theme.textDim} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 64, paddingVertical: space.s },
  content: { flex: 1 },
  pressed: { opacity: 0.7 },
});
