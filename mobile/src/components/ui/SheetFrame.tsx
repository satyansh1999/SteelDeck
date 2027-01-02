import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useKeyboardOverlap } from '@/hooks/useKeyboardOverlap';
import { CHANGE_MS, GLIDE, SHEET_OUT_MS } from '@/motion';
import { cardRadius, space, useShade, useTheme } from '@/theme';

/** Further down than this, or faster, and the sheet closes when the finger lets go. */
const FAR = 80;
const FAST = 800;

type Props = {
  visible: boolean;
  onClose: () => void;
  /** iOS: completely gone. Before that it shows no Alert and no other sheet. */
  onGone?: () => void;
  onShown?: () => void;
  /** Stands still above the content. The sheet is pulled down here. */
  head: ReactNode;
  children: ReactNode;
  /** Part of the screen that it may cover. With the keyboard open it may use all that is left. */
  most?: number;
  /** As high as `most` from the beginning, so that it does not jump while the content changes. */
  fixed?: boolean;
  testID?: string;
};

/** A panel from the bottom with a shade behind it, for Sheet and ActionSheet. */
export function SheetFrame(props: Props) {
  // Costs nothing while it is closed: each row of sets has two of them.
  const [there, setThere] = useState(props.visible);
  if (props.visible && !there) setThere(true);
  const onLeft = useCallback(() => setThere(false), []);
  return there ? <Panel {...props} onLeft={onLeft} /> : null;
}

function Panel({
  visible, onClose, onGone, onShown, head, children, most = 0.7, fixed = false, testID, onLeft,
}: Props & { onLeft: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardOverlap();
  // The darker of the two colors, so that the page behind gets darker in both modes.
  const shade = useShade() === 'dark' ? theme.background : theme.text;
  const [inWindow, setInWindow] = useState(true);
  const [shown, setShown] = useState(false);
  if (visible && !inWindow) setInWindow(true);
  // On its way out it shows what it showed last: the screen has often emptied its state by then.
  const [last, setLast] = useState({ head, children });
  if (visible && (last.head !== head || last.children !== children)) setLast({ head, children });
  const now = visible ? { head, children } : last;

  const [room, setRoom] = useState(0);
  const height = useSharedValue(0);
  const open = useSharedValue(0);
  const pulled = useSharedValue(0);

  useEffect(() => {
    const gone = () => {
      setShown(false);
      setInWindow(false);
      // iOS says by itself when the window is gone.
      if (Platform.OS !== 'ios') onLeft();
    };
    if (visible && shown) {
      pulled.value = 0;
      open.value = withTiming(1, { duration: CHANGE_MS, easing: GLIDE });
    } else if (!visible) {
      open.value = withTiming(0, { duration: SHEET_OUT_MS }, (finished) => {
        if (finished) scheduleOnRN(gone);
      });
    }
  }, [visible, shown, open, pulled, onLeft]);

  // The keyboard of the page would cover the sheet.
  useEffect(() => { if (visible) Keyboard.dismiss(); }, [visible]);

  const pull = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => { pulled.value = Math.max(0, event.translationY); })
    .onEnd((event) => {
      if (event.translationY > FAR || event.velocityY > FAST) scheduleOnRN(onClose);
      else pulled.value = withTiming(0, { duration: CHANGE_MS, easing: GLIDE });
    });

  const shadeLook = useAnimatedStyle(() => ({ opacity: 0.5 * open.value }));
  // Not seen before its height is known, else it would flash at its end position.
  const sheetLook = useAnimatedStyle(() => ({
    opacity: height.value === 0 ? 0 : 1,
    transform: [{ translateY: (1 - open.value) * height.value + pulled.value }],
  }));
  const limit = keyboard.overlap > 0 ? room - keyboard.overlap - insets.top - space.s : room * most;

  return (
    <Modal
      visible={inWindow}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={() => { setShown(true); onShown?.(); }}
      onDismiss={() => { onLeft(); onGone?.(); }}
    >
      {/* A Modal is a window of its own on Android, and gestures need a root in it. */}
      <GestureHandlerRootView style={styles.fill}>
        <View
          ref={keyboard.ref}
          collapsable={false}
          onLayout={(event) => { setRoom(event.nativeEvent.layout.height); keyboard.measure(); }}
          onAccessibilityEscape={onClose}
          style={[styles.fill, styles.bottom, { paddingBottom: keyboard.overlap }]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: shade }, shadeLook]}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.fill} />
          </Animated.View>
          <Animated.View
            testID={testID}
            onLayout={(event) => { height.value = event.nativeEvent.layout.height; }}
            style={[
              styles.sheet,
              { backgroundColor: theme.card, paddingBottom: keyboard.overlap > 0 ? 0 : insets.bottom },
              room > 0 && { maxHeight: limit },
              room > 0 && fixed && { height: limit },
              sheetLook,
            ]}
          >
            <GestureDetector gesture={pull}>
              <View collapsable={false}>
                <View style={[styles.handle, { backgroundColor: theme.outline }]} />
                {now.head}
              </View>
            </GestureDetector>
            {now.children}
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: cardRadius, borderTopRightRadius: cardRadius, overflow: 'hidden' },
  handle: { width: 32, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: space.m, marginBottom: space.xs },
});
