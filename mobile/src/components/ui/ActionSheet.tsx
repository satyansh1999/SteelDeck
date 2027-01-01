import { useRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { radius, space, useTheme } from '@/theme';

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
  const insets = useSafeAreaInsets();
  // The darker of the two colours, so that the screen behind gets darker in both modes.
  const shade = useColorScheme() === 'dark' ? theme.background : theme.text;
  const chosen = useRef<(() => void) | null>(null);

  const choose = (action: Action) => {
    onClose();
    // iOS shows no Alert and no other sheet before this one is completely gone.
    if (Platform.OS === 'ios') chosen.current = action.onPress;
    else action.onPress();
  };
  const onDismiss = () => {
    const run = chosen.current;
    chosen.current = null;
    run?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <View style={styles.fill}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          style={[StyleSheet.absoluteFill, styles.shade, { backgroundColor: shade }]}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + space.s }]}
        >
          <View style={styles.title}>
            <AppText variant="heading">{title}</AppText>
          </View>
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
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  shade: { opacity: 0.6 },
  sheet: {
    maxHeight: '80%',
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  title: { paddingHorizontal: space.l, paddingVertical: space.m },
  list: { flexGrow: 0, flexShrink: 1 },
  action: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.5 },
});
