import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { AppText } from '@/components/ui';
import { cardRadius, space, useTheme } from '@/theme';

/** How much of the width the finger must move. Less, and the row slides back. */
const FAR_ENOUGH = 0.4;

/** A row that is deleted by swiping it to the left. The row itself needs the same action for screen readers. */
export function SwipeToDelete({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <ReanimatedSwipeable
        enabled={width > 0}
        rightThreshold={width * FAR_ENOUGH}
        overshootRight={false}
        // Not while the list is scrolled by a slanted movement.
        dragOffsetFromRight={-20}
        onSwipeableWillOpen={() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
        onSwipeableOpen={onDelete}
        renderRightActions={(progress) => <Behind progress={progress} width={width} />}
      >
        {children}
      </ReanimatedSwipeable>
    </View>
  );
}

/** The red ground. Gone while the row is closed, else it shines through at the round corners. */
function Behind({ progress, width }: { progress: SharedValue<number>; width: number }) {
  const theme = useTheme();
  const look = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }));
  return (
    <Animated.View
      style={[styles.behind, { width, backgroundColor: theme.danger }, look]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <AppText style={[styles.text, { color: theme.onAccent }]}>Delete</AppText>
      <Ionicons name="trash" size={22} color={theme.onAccent} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // At the left end, next to the row that slides away: the rest comes into view from there.
  behind: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingLeft: space.l, borderRadius: cardRadius },
  text: { fontWeight: '600' },
});
