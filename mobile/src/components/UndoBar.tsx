import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Tap } from '@/components/ui';
import { CHANGE_MS } from '@/motion';
import { radius, space, useTheme } from '@/theme';
import { closeUndo, undoDelete, undoText, useUndo } from '@/undo';

/** Height of the tab bar without the part for the system. The bar stands above it on every screen. */
const TAB_BAR = 56;

/** Over all screens: after deleting from the page of a workout, another screen is in front. */
export function UndoBar() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const count = useUndo((s) => s.ids.length);
  if (count === 0) return null;
  return (
    <Animated.View
      testID="undo-bar"
      entering={FadeInDown.duration(CHANGE_MS)}
      exiting={FadeOutDown.duration(CHANGE_MS)}
      // The colors of text and background changed over, so that it stands out on both.
      style={[styles.bar, { bottom: insets.bottom + TAB_BAR + space.s, backgroundColor: theme.text }]}
    >
      <Text testID="undo-text" accessibilityLiveRegion="polite" style={[styles.text, { color: theme.background }]}>{undoText(count)}</Text>
      <Tap testID="undo" onPress={undoDelete} accessibilityRole="button" accessibilityLabel="Undo" style={styles.button}>
        <AppText style={[styles.undo, { color: theme.background }]}>Undo</AppText>
      </Tap>
      <Tap testID="undo-close" onPress={closeUndo} accessibilityRole="button" accessibilityLabel="Close" style={styles.button}>
        <Ionicons name="close" size={20} color={theme.background} />
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: space.m, right: space.m, minHeight: 56, borderRadius: radius,
    flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, paddingRight: space.xs,
  },
  text: { flex: 1, fontSize: 16 },
  button: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  undo: { fontWeight: '700', textDecorationLine: 'underline' },
});
