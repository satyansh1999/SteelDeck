import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type AccessibilityActionInfo } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { columns } from '@/components/workout/SetColumns';
import { CHANGE_MS, SPRING } from '@/motion';
import { useTheme } from '@/theme';

type Props = {
  done: boolean;
  /** This set broke a record. */
  record: boolean;
  /** Changes the tick. Returns whether the set is ticked now. */
  onPress: () => boolean;
  onLongPress: () => void;
  actions: AccessibilityActionInfo[];
  onAction: () => void;
  testID: string;
};

/** The box at the end of a row. It pops when it is ticked by hand; everything else changes at once. */
export function SetTick({ done, record, onPress, onLongPress, actions, onAction, testID }: Props): ReactNode {
  const theme = useTheme();
  const size = useSharedValue(1);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  const press = () => {
    if (!onPress()) return;
    size.value = 0.8;
    size.value = withTiming(1, { duration: CHANGE_MS, easing: SPRING });
  };
  return (
    <Pressable
      onPress={press}
      onLongPress={onLongPress}
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={record ? 'Set done, new record' : 'Set done'}
      accessibilityHint="Hold to enter the RPE"
      accessibilityActions={actions}
      onAccessibilityAction={onAction}
      style={({ pressed }) => [columns.tick, styles.cell, pressed && styles.pressed]}
    >
      <Animated.View
        style={[styles.box, done ? { backgroundColor: theme.success, borderColor: theme.success } : { borderColor: theme.textDim }, look]}
      >
        {done ? <Ionicons name="checkmark" size={22} color={theme.onAccent} /> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  box: { width: 32, height: 32, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
