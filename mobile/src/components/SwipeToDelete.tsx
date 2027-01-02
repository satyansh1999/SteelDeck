import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { AppText } from '@/components/ui';
import { CHANGE_MS } from '@/motion';
import { cardRadius, space, useTheme } from '@/theme';

/** How much of the width the finger must move. Less, and the row slides back. */
const FAR_ENOUGH = 0.4;
/**
 * For a row with a label: who starts in its left half has not more room up to the edge of the screen.
 * The 20 before the swipe begins do not count, so 0.25 was just not reached from "Last time".
 */
const FAR_ENOUGH_LABELLED = 0.2;
/** The spring of the library is strongly damped and arrives late. A spring takes 1.5 times its duration until it rests. */
const SLIDE = { duration: CHANGE_MS / 1.5, dampingRatio: 1 };
/** Further than any finger moves. */
const NEVER = 10_000;

type Props = {
  /** Needs a ground of its own, else the red shines through. */
  children: ReactNode;
  onDelete: () => void;
  /** Of the corners. */
  radius?: number;
  /**
   * For a row with fields and buttons in it. Movements to the right are left to the field and to the back
   * gesture, and the word stands at the right end, where the red comes into view first.
   */
  label?: string;
  /** How much narrower than this the row is on both sides, so that no red is seen beside it. */
  inset?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** A row that is deleted by swiping it to the left. The row itself needs the same action for screen readers. */
export function SwipeToDelete({ children, onDelete, radius = cardRadius, label, inset = 0, style, testID }: Props) {
  const [width, setWidth] = useState(0);
  return (
    <View testID={testID} style={style} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <ReanimatedSwipeable
        enabled={width > 0}
        rightThreshold={width * (label === undefined ? FAR_ENOUGH : FAR_ENOUGH_LABELLED)}
        overshootRight={false}
        // Not while the list is scrolled by a slanted movement.
        dragOffsetFromRight={-20}
        dragOffsetFromLeft={label === undefined ? undefined : NEVER}
        animationOptions={SLIDE}
        onSwipeableWillOpen={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); }}
        onSwipeableOpen={onDelete}
        renderRightActions={(progress) => <Behind progress={progress} width={width - 2 * inset} inset={inset} radius={radius} label={label} />}
      >
        {children}
      </ReanimatedSwipeable>
    </View>
  );
}

/** The red ground. Gone while the row is closed, else it shines through at the round corners. */
function Behind({ progress, width, inset, radius, label }: { progress: SharedValue<number>; width: number; inset: number; radius: number; label?: string }) {
  const theme = useTheme();
  const look = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }));
  return (
    <Animated.View
      style={[styles.behind, label !== undefined && styles.atEnd, { width, marginHorizontal: inset, borderRadius: radius, backgroundColor: theme.danger }, look]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <AppText style={[styles.text, { color: theme.onAccent }]}>{label ?? 'Delete'}</AppText>
      <Ionicons name="trash" size={22} color={theme.onAccent} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // At the left end, next to the row that slides away: the rest comes into view from there.
  behind: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingLeft: space.l },
  atEnd: { justifyContent: 'flex-end', paddingRight: space.l },
  text: { fontWeight: '600' },
});
