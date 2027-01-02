import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useContext, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardOverlap } from '@/hooks/useKeyboardOverlap';
import { space, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  /** A Fab. Left out while the keyboard is open. */
  fab?: ReactNode;
  /** Of the page that scrolls, to move it. Only with `scroll`. */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
};

export function Screen({ children, scroll = false, footer, fab, scrollRef }: Props) {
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
        <ScrollView ref={scrollRef} style={styles.fill} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.content]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { borderTopColor: theme.border }]}>{footer}</View> : null}
      {keyboard.overlap > 0 ? null : fab}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: space.l },
  scrollContent: { flexGrow: 1, padding: space.l, gap: space.m },
  footer: {
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    gap: space.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
