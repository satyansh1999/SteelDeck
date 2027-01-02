import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import type { IconName } from '@/components/ui/HeaderButton';
import { space, useTheme } from '@/theme';

/** kind: plain where the screen has another filled button, or where it takes something back. */
type Action = { label: string; onPress: () => void; kind?: 'primary' | 'plain' };
type Props = {
  title: string;
  text: string;
  /** For a whole empty page: a large picture, and all of it in the middle of the page. */
  icon?: IconName;
  action?: Action;
  /** A second way to go on, below the first. */
  other?: Action;
  testID?: string;
};

export function EmptyState({ title, text, icon, action, other, testID }: Props) {
  const theme = useTheme();
  return (
    <View testID={testID} style={[styles.box, icon && styles.page]}>
      {icon ? (
        <View style={[styles.ground, { backgroundColor: theme.accentSoft }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Ionicons name={icon} size={40} color={theme.text} />
        </View>
      ) : null}
      <AppText variant="heading" style={styles.center}>{title}</AppText>
      <AppText dim style={[styles.center, styles.text]}>{text}</AppText>
      {action || other ? (
        <View style={styles.actions}>
          {action ? <Button {...action} /> : null}
          {other ? <Button {...other} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: space.s, paddingVertical: space.xl, paddingHorizontal: space.l },
  // The lists and pages around it are at least as high as the screen.
  page: { flexGrow: 1, justifyContent: 'center' },
  ground: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: space.m },
  center: { textAlign: 'center' },
  text: { maxWidth: 320 },
  actions: { marginTop: space.m, gap: space.m, minWidth: 220 },
});
