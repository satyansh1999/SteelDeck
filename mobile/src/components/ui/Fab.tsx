import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { StyleSheet, Text, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import type { IconName } from '@/components/ui/HeaderButton';
import { Tap } from '@/components/ui/Tap';
import { CHANGE_MS, FAB_MS, GLIDE } from '@/motion';
import { cardRadius, space, useTheme } from '@/theme';
import { useUndo } from '@/undo';

/** Free space at the end of a list below the button. */
export const FAB_SPACE = 88;
/** The Undo bar and the space above it. */
const UNDO_BAR = 64;
/** A finger that only shakes does not count as scrolling. */
const ENOUGH = 8;

export interface FabScroll {
  away: SharedValue<boolean>;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

/** Give onScroll to the list, with scrollEventThrottle 16: the button goes while it scrolls down and comes back on the way up. */
export function useFabScroll(): FabScroll {
  const away = useSharedValue(false);
  // Where the movement in the present direction began.
  const from = useRef(0);
  useFocusEffect(useCallback(() => { away.value = false; }, [away]));
  const onScroll = useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = nativeEvent.contentOffset.y;
    const end = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height;
    if (y <= 0 || y >= end - 1) {
      away.value = false;
      from.current = y;
      return;
    }
    from.current = away.value ? Math.max(from.current, y) : Math.min(from.current, y);
    if (Math.abs(y - from.current) < ENOUGH) return;
    away.value = y > from.current;
    from.current = y;
  }, [away]);
  return { away, onScroll };
}

type Props = { icon: IconName; label: string; onPress: () => void; scroll?: FabScroll; testID?: string };

/** The one thing that is made on a screen, above its content at the bottom right. Give it to `fab` of Screen. */
export function Fab({ icon, label, onPress, scroll, testID }: Props) {
  const theme = useTheme();
  const still = useReducedMotion();
  const lifted = useUndo((s) => s.ids.length > 0);
  const away = scroll?.away;
  const look = useAnimatedStyle(() => {
    const gone = away?.value === true;
    const size = withTiming(gone ? 0 : 1, { duration: FAB_MS });
    return {
      // Without a change of size it must not take touches while it can't be seen.
      display: still && gone ? 'none' : 'flex',
      opacity: size,
      transform: [
        { translateY: withTiming(lifted ? -UNDO_BAR : 0, { duration: CHANGE_MS, easing: GLIDE }) },
        { scale: still ? 1 : size },
      ],
    };
  });
  return (
    <Animated.View style={[styles.place, look]}>
      <Tap
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.button, { backgroundColor: theme.accent, shadowColor: theme.text }]}
      >
        <Ionicons name={icon} size={24} color={theme.onAccent} />
        <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.label, { color: theme.onAccent }]}>{label}</Text>
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', right: space.l, bottom: space.l, maxWidth: 328 },
  button: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingLeft: space.l, paddingRight: 20, borderRadius: cardRadius,
    elevation: 3, shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  label: { flexShrink: 1, fontSize: 16, fontWeight: '600' },
});
