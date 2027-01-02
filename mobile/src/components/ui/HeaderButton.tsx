import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Tap } from '@/components/ui/Tap';
import { useOpen } from '@/hooks/useOpen';
import { space, useTheme } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type Props = { icon: IconName; label: string; onPress: () => void; testID?: string };

/** An icon at the right end of a header. */
export function HeaderButton({ icon, label, onPress, testID }: Props) {
  const theme = useTheme();
  return (
    <Tap testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.button}>
      <Ionicons name={icon} size={24} color={theme.text} />
    </Tap>
  );
}

/** At the right end of the header of each tab. */
export function SettingsGear() {
  const open = useOpen();
  return (
    <View style={styles.last}>
      <HeaderButton icon="settings-outline" label="Settings" onPress={() => open('/settings')} testID="gear" />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  last: { marginRight: space.xs },
});
