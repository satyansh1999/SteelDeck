import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Tap } from '@/components/ui';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { CHANGE_MS } from '@/motion';
import { radius, space, useTheme } from '@/theme';
import { closeUndo, undoDelete, undoText, useUndo } from '@/undo';

/** After a tap on the bar its place takes no touches for this long: a second quick tap would hit the page below. */
const SHIELD_MS = 700;

/**
 * Over all screens. For workouts above the place of the tab bar on all of them: after deleting from the
 * page of a workout, another screen is in front. Sets are only removed inside a workout, which has no tab
 * bar, and the bar closes when it is left: so it can sit lower and covers less of the sets.
 */
export function UndoBar() {
  const theme = useTheme();
  const tabBar = useTabBarHeight();
  const insets = useSafeAreaInsets();
  const count = useUndo((s) => s.ids.length);
  const kind = useUndo((s) => s.kind);
  const bottom = (kind === 'set' ? insets.bottom : tabBar) + space.s;
  /** Where the bar was when it was tapped. */
  const [shield, setShield] = useState<{ bottom: number; height: number } | null>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!shield) return;
    const timer = setTimeout(() => setShield(null), SHIELD_MS);
    return () => clearTimeout(timer);
  }, [shield]);
  const leave = (then: () => void) => {
    setShield({ bottom, height });
    then();
  };
  return (
    <>
      {shield ? <View onStartShouldSetResponder={() => true} style={[styles.place, shield]} /> : null}
      {count === 0 ? null : (
        <Animated.View
          testID="undo-bar"
          entering={FadeInDown.duration(CHANGE_MS)}
          exiting={FadeOutDown.duration(CHANGE_MS)}
          onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
          // The colors of text and background changed over, so that it stands out on both.
          style={[styles.place, styles.bar, { bottom, backgroundColor: theme.text }]}
        >
          <Text testID="undo-text" accessibilityLiveRegion="polite" style={[styles.text, { color: theme.background }]}>{undoText(count, kind)}</Text>
          <Tap testID="undo" onPress={() => leave(undoDelete)} accessibilityRole="button" accessibilityLabel="Undo" style={styles.button}>
            <AppText style={[styles.undo, { color: theme.background }]}>Undo</AppText>
          </Tap>
          <Tap testID="undo-close" onPress={() => leave(closeUndo)} accessibilityRole="button" accessibilityLabel="Close" style={styles.button}>
            <Ionicons name="close" size={20} color={theme.background} />
          </Tap>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: space.m, right: space.m },
  bar: {
    minHeight: 56, borderRadius: radius,
    flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, paddingRight: space.xs,
  },
  text: { flex: 1, fontSize: 16 },
  button: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  undo: { fontWeight: '700', textDecorationLine: 'underline' },
});
