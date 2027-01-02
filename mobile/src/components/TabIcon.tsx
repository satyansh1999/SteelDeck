import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import type { IconName } from '@/components/ui';
import { PRESS_MS } from '@/motion';
import { useTheme } from '@/theme';

type Props = {
  icon: IconName;
  /** The tab bar draws each icon twice, one above the other, and shows one of them. */
  filled: boolean;
  /** Something is going on in this tab. */
  dot?: boolean;
};

export const PILL = { width: 56, height: 28 };

/** The icon of a tab. The chosen one is filled and stands in a pill, so that it is told by its shape too. */
export function TabIcon({ icon, filled, dot = false }: Props) {
  const theme = useTheme();
  const focused = useIsFocused();
  const pill = useAnimatedStyle(() => ({ opacity: withTiming(focused ? 1 : 0, { duration: PRESS_MS }) }));
  return (
    <View style={styles.box}>
      {filled ? <Animated.View style={[styles.pill, { backgroundColor: theme.accentSoft }, pill]} /> : null}
      <View>
        <Ionicons name={icon} size={24} color={filled ? theme.text : theme.textDim} />
        {dot ? <View style={[styles.dot, { backgroundColor: theme.accent, borderColor: theme.background }]} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { ...PILL, alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', top: 0, left: 0, ...PILL, borderRadius: 14 },
  // 8 wide without its ring.
  dot: { position: 'absolute', top: -3, right: -5, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
});
