import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { CHANGE_MS, GLIDE, ROLL_MS } from '@/motion';
import { useTheme } from '@/theme';

const SIZE = 34;
const LINE = 42;
const UNIT = 18;
/** Both stand in the middle of a line. The baseline of a text is about a third of its size below that, so the small one must go down. */
const UNIT_DOWN = (SIZE - UNIT) * 0.34;
/** A very large system font would push the number out of its card. */
const MOST_SCALE = 1.2;

type Props = { value: number; unit: string; /** Read out as a whole. */ spoken: string; testID?: string };

/** A large number. When it changes, the changed digits roll: up for more, down for less. */
export function RollingNumber({ value, unit, spoken, testID }: Props) {
  const theme = useTheme();
  // Scaled here and not by the phone: Android makes large text grow less than small text, and then the two do not fit together.
  const scale = Math.min(useWindowDimensions().fontScale, MOST_SCALE);
  const unitLook = { fontSize: UNIT * scale, lineHeight: LINE * scale, transform: [{ translateY: UNIT_DOWN * scale }] };
  const [shown, setShown] = useState({ value, up: true });
  if (shown.value !== value) setShown({ value, up: value > shown.value });
  const text = Math.round(value).toLocaleString('en');
  return (
    <View testID={testID} accessible accessibilityLabel={spoken}>
      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {/* Counted from the right, so that the ones stay the ones when a digit is added in front. */}
        {[...text].map((char, i) => <Digit key={text.length - i} char={char} up={shown.up} scale={scale} />)}
        <Text allowFontScaling={false} style={[styles.unit, unitLook, { color: theme.textDim }]}>{` ${unit}`}</Text>
      </View>
    </View>
  );
}

function Digit({ char, up, scale }: { char: string; up: boolean; scale: number }) {
  const theme = useTheme();
  const line = LINE * scale;
  const [now, setNow] = useState<{ char: string; old: string | null }>({ char, old: null });
  if (now.char !== char) setNow({ char, old: now.char });
  const progress = useSharedValue(1);
  useEffect(() => {
    if (now.old === null) return;
    progress.value = 0;
    // The screen that was in front is still sliding away at first.
    progress.value = withDelay(CHANGE_MS, withTiming(1, { duration: ROLL_MS, easing: GLIDE }));
  }, [now, progress]);

  const side = up ? 1 : -1;
  const coming = useAnimatedStyle(() => ({ transform: [{ translateY: side * line * (1 - progress.value) }] }));
  const going = useAnimatedStyle(() => ({ transform: [{ translateY: -side * line * progress.value }] }));
  const look = [styles.digit, { color: theme.text, fontSize: SIZE * scale, lineHeight: line }];
  return (
    <View style={[styles.window, { height: line }]}>
      <Animated.Text allowFontScaling={false} style={[look, coming]}>{now.char}</Animated.Text>
      {now.old === null ? null : (
        <Animated.Text allowFontScaling={false} style={[look, styles.old, going]}>{now.old}</Animated.Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  window: { overflow: 'hidden' },
  digit: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  old: { position: 'absolute', top: 0, left: 0 },
  unit: { fontWeight: '600' },
});
