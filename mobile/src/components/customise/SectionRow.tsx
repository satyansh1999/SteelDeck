import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent, type HostInstance } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import type { SectionKey } from '@/analytics/sections/types';
import { AppText, DragHandle, Tap, useLifted } from '@/components/ui';
import { radius, space, useTheme } from '@/theme';

export interface RowActions {
  /** Only for a screen reader, which can't drag. */
  onMove: (key: SectionKey, by: 1 | -1) => void;
  onHide: (key: SectionKey) => void;
  onShow: (key: SectionKey) => void;
  spot: (key: string, view: HostInstance | null) => void;
}

type Props = {
  id: SectionKey;
  name: string;
  about: string;
  /** From 1. 0 = hidden. */
  place: number;
  count: number;
  actions: RowActions;
};

/** A section on the page "Customise Progress", shown or hidden. */
export const SectionRow = memo(function SectionRow(props: Props) {
  const theme = useTheme();
  const lifted = useLifted();
  // The edge tells it in dark themes, where a shadow is not seen.
  const look = useAnimatedStyle(() => ({
    borderColor: interpolateColor(lifted.value, [0, 1], [theme.card, theme.accent]),
    elevation: 4 * lifted.value,
    shadowOpacity: 0.25 * lifted.value,
  }));
  return (
    <Animated.View style={[styles.row, { backgroundColor: theme.card, shadowColor: theme.text }, look]}>
      {props.place > 0 ? <Shown {...props} /> : <Hidden {...props} />}
    </Animated.View>
  );
});

function Texts({ name, about }: { name: string; about: string }) {
  return (
    <View style={styles.texts}>
      <AppText style={styles.name}>{name}</AppText>
      <AppText variant="small" dim>{about}</AppText>
    </View>
  );
}

function Hidden({ id, name, about, actions }: Props) {
  const theme = useTheme();
  return (
    <Tap
      ref={(view: HostInstance | null) => actions.spot(id, view)}
      testID={`customise-${id}`}
      scale={0.98}
      onPress={() => actions.onShow(id)}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${about}`}
      accessibilityHint="Shows it"
      style={[styles.main, styles.last]}
    >
      <View style={styles.icon}><Ionicons name="add" size={24} color={theme.accent} /></View>
      <Texts name={name} about={about} />
    </Tap>
  );
}

function Shown({ id, name, about, place, count, actions }: Props) {
  const theme = useTheme();
  const [canUp, canDown] = [place > 1, place < count];
  const act = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
    if (actionName === 'up') actions.onMove(id, -1);
    else if (actionName === 'down') actions.onMove(id, 1);
    else if (actionName === 'hide') actions.onHide(id);
  };
  return (
    <View style={styles.line}>
      <View
        ref={(view: HostInstance | null) => actions.spot(id, view)}
        testID={`customise-${id}`}
        accessible
        accessibilityLabel={`${name}, ${place} of ${count}`}
        accessibilityHint={about}
        accessibilityActions={[
          ...(canUp ? [{ name: 'up', label: 'Move up' }] : []),
          ...(canDown ? [{ name: 'down', label: 'Move down' }] : []),
          { name: 'hide', label: 'Hide' },
        ]}
        onAccessibilityAction={act}
        style={styles.main}
      >
        <DragHandle testID={`customise-${id}-handle`} style={styles.icon}>
          <Ionicons name="reorder-three-outline" size={24} color={theme.textDim} />
        </DragHandle>
        <Texts name={name} about={about} />
      </View>
      <Tap
        testID={`customise-${id}-hide`}
        onPress={() => actions.onHide(id)}
        accessibilityRole="button"
        accessibilityLabel={`Hide ${name}`}
        style={styles.hide}
      >
        <Ionicons name="remove-circle-outline" size={24} color={theme.textDim} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: radius, borderWidth: 1.5, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  line: { flexDirection: 'row' },
  main: { flex: 1, flexDirection: 'row', minHeight: 61 },
  // As wide as in a shown row, where the button that hides it is beside it.
  last: { paddingRight: 48 },
  // As high as the row, so that it is easy to catch.
  icon: { width: 48, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, justifyContent: 'center', gap: 2, paddingVertical: space.s },
  name: { fontWeight: '600' },
  hide: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
