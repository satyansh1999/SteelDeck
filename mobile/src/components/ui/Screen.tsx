import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View, type HostInstance, type KeyboardEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
};

export function Screen({ children, scroll = false, footer }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Inside tabs the tab bar already covers the system navigation bar.
  const insideTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const keyboard = useKeyboardOverlap();
  const paddingBottom = Math.max(insideTabs ? 0 : insets.bottom, keyboard.overlap);
  return (
    <View
      ref={keyboard.ref}
      onLayout={keyboard.measure}
      collapsable={false}
      style={[styles.fill, { backgroundColor: theme.background, paddingBottom }]}
    >
      {scroll ? (
        <ScrollView style={styles.fill} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.content]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { borderTopColor: theme.border }]}>{footer}</View> : null}
    </View>
  );
}

// How much of the view the keyboard covers. It is measured in the window, so it is also right below
// a header, above a tab bar, and if the system already made the window smaller.
function useKeyboardOverlap() {
  const ref = useRef<HostInstance>(null);
  const keyboardTop = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);

  const measure = useCallback(() => {
    if (keyboardTop.current === null) {
      setOverlap(0);
      return;
    }
    ref.current?.measureInWindow((_x, y, _width, height) => {
      const top = keyboardTop.current;
      setOverlap(top === null ? 0 : Math.max(0, y + height - top));
    });
  }, []);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const onShow = (event: KeyboardEvent) => {
      keyboardTop.current = event.endCoordinates.screenY;
      measure();
    };
    const onHide = () => {
      keyboardTop.current = null;
      measure();
    };
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', onShow);
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', onHide);
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);

  return { ref, overlap, measure };
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: space.l },
  scrollContent: { flexGrow: 1, padding: space.l, gap: space.l },
  footer: {
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    gap: space.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
