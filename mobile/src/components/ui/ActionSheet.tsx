import { useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { SheetFrame } from '@/components/ui/SheetFrame';
import { space, useTheme } from '@/theme';

type Action = { label: string; onPress: () => void; danger?: boolean };

type Props = {
  visible: boolean;
  title: string;
  actions: Action[];
  onClose: () => void;
};

/** A menu from the bottom. Closes itself, then calls onPress of the chosen action. */
export function ActionSheet({ visible, title, actions, onClose }: Props) {
  const theme = useTheme();
  const chosen = useRef<(() => void) | null>(null);

  const choose = (action: Action) => {
    // A second tap comes while the menu is leaving.
    if (!visible) return;
    onClose();
    // iOS shows no Alert and no other sheet before this one is completely gone.
    if (Platform.OS === 'ios') chosen.current = action.onPress;
    else action.onPress();
  };
  const onGone = () => {
    const run = chosen.current;
    chosen.current = null;
    run?.();
  };

  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      onGone={onGone}
      most={0.8}
      head={<View style={styles.title}><AppText variant="heading">{title}</AppText></View>}
    >
      <ScrollView style={styles.list}>
        {actions.map((action) => (
          <Pressable
            key={action.label}
            onPress={() => choose(action)}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={({ pressed }) => [styles.action, { borderTopColor: theme.border }, pressed && styles.pressed]}
          >
            <AppText style={{ color: action.danger ? theme.danger : theme.text }}>{action.label}</AppText>
          </Pressable>
        ))}
      </ScrollView>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: space.l, paddingVertical: space.m },
  list: { flexGrow: 0, flexShrink: 1, marginBottom: space.s },
  action: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.5 },
});
