import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { PRESS_MS } from '@/motion';
import { useTheme } from '@/theme';

/** Behind a chosen row. First child of the row; a little wider than its texts. */
export function RowGround({ shown }: { shown: boolean }) {
  const theme = useTheme();
  if (!shown) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(PRESS_MS)}
      exiting={FadeOut.duration(PRESS_MS)}
      pointerEvents="none"
      style={[styles.ground, { backgroundColor: theme.accentSoft }]}
    />
  );
}

const styles = StyleSheet.create({
  ground: { position: 'absolute', left: -8, right: -8, top: 0, bottom: 0, borderRadius: 8 },
});
