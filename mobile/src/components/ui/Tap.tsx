import type { ReactNode, Ref } from 'react';
import { Pressable, type GestureResponderEvent, type HostInstance, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { CHANGE_MS, GLIDE, PRESS_MS, SPRING } from '@/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** For the focus of a screen reader. */
  ref?: Ref<HostInstance>;
  style?: StyleProp<ViewStyle>;
  /** The size under the finger. Large areas need a smaller change. */
  scale?: number;
};

/** A Pressable that gives way under the finger. With animations off it gets lighter instead. */
export function Tap({ children, style, scale = 0.97, onPressIn, onPressOut, ...rest }: Props) {
  const still = useReducedMotion();
  const pressed = useSharedValue(0);
  const look = useAnimatedStyle(() => (still
    ? { opacity: pressed.value > 0 ? 0.7 : 1 }
    : { transform: [{ scale: 1 - (1 - scale) * pressed.value }] }));
  const down = (event: GestureResponderEvent) => {
    pressed.value = withTiming(1, { duration: PRESS_MS, easing: GLIDE });
    onPressIn?.(event);
  };
  const up = (event: GestureResponderEvent) => {
    pressed.value = withTiming(0, { duration: CHANGE_MS, easing: SPRING });
    onPressOut?.(event);
  };
  // The opacity of a disabled button is in `style`, so `look` only comes on top while it can be pressed.
  return (
    <AnimatedPressable {...rest} onPressIn={down} onPressOut={up} style={[style, rest.disabled ? null : look]}>
      {children}
    </AnimatedPressable>
  );
}
