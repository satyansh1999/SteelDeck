import { useRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View, type HostInstance, type ScrollViewInstance } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { SheetFrame } from '@/components/ui/SheetFrame';
import { Tap } from '@/components/ui/Tap';
import { space, useTheme } from '@/theme';

export type SheetProps = {
  visible: boolean;
  title: string;
  hint?: string;
  onClose: () => void;
  children: ReactNode;
  /** Up to 85 % high in place of 70 %. */
  tall?: boolean;
  testID?: string;
  /** Filled, below the content, always in view. */
  action?: { label: string; onPress: () => void; disabled?: boolean };
  /** Text button at the top right. */
  corner?: { label: string; onPress: () => void };
};

type Inner = {
  /** Stands still above the content, for a search. The height of the sheet does not change then. */
  top?: ReactNode;
  scroller?: RefObject<ScrollViewInstance | null>;
  onContentSize?: () => void;
};

/** A panel from the bottom. Closes with Back, a tap beside it or a pull on its head; the screen sets `visible`. */
export function Sheet({
  visible, title, hint, onClose, children, tall = false, testID, action, corner, top, scroller, onContentSize,
}: SheetProps & Inner) {
  const theme = useTheme();
  const heading = useRef<HostInstance>(null);
  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      // A screen reader would start with "Close" on the shade.
      onShown={() => { if (heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus'); }}
      most={tall ? 0.85 : 0.7}
      fixed={top !== undefined}
      testID={testID}
      head={(
        <View style={styles.head}>
          <View style={styles.texts}>
            <Text ref={heading} accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{title}</Text>
            {hint ? <AppText variant="small" dim>{hint}</AppText> : null}
          </View>
          {corner ? (
            <Tap onPress={corner.onPress} accessibilityRole="button" accessibilityLabel={corner.label} style={styles.corner}>
              <AppText style={[styles.cornerText, { color: theme.accent }]}>{corner.label}</AppText>
            </Tap>
          ) : null}
        </View>
      )}
    >
      {top ? <View style={styles.top}>{top}</View> : null}
      <ScrollView
        ref={scroller}
        onContentSizeChange={onContentSize}
        style={top ? styles.fill : styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} disabled={action.disabled} />
        </View>
      ) : null}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48, paddingLeft: space.l, paddingRight: space.xs, paddingBottom: space.s },
  texts: { flex: 1, gap: 2, paddingRight: space.m },
  title: { fontSize: 20, fontWeight: '600' },
  corner: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.m },
  cornerText: { fontWeight: '600' },
  top: { paddingHorizontal: space.l, paddingBottom: space.s },
  fill: { flex: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: space.l, paddingBottom: space.l },
  action: { paddingHorizontal: space.l, paddingVertical: space.m },
});
