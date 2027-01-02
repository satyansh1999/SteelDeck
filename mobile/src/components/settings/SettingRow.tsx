import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { AppText, Tap } from '@/components/ui';
import { space, useTheme } from '@/theme';

type Tone = 'dim' | 'danger';

type Props = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  /** The present value, below the title. */
  detail?: string;
  detailTone?: Tone;
  testID?: string;
  detailTestID?: string;
  /** One more line, for what changes by itself. Android reads it out when it does. */
  extra?: { text: string; tone?: Tone; testID?: string };
  onPress?: () => void;
  /** Shows the arrow. Only for a row that opens a page, not a sheet. */
  opensPage?: boolean;
  disabled?: boolean;
  /** At the right end, not read out. It must not be higher than the row. */
  end?: ReactNode;
  /** The whole row is the switch. */
  toggle?: { value: boolean; onChange: (on: boolean) => void };
};

/** One setting with its present value. Without onPress and toggle it is only text. */
export function SettingRow(props: Props) {
  const { icon, title, detail, detailTone = 'dim', testID, detailTestID, extra, onPress, opensPage = false, disabled = false, end, toggle } = props;
  const theme = useTheme();
  const label = [title, detail, extra?.text].filter(Boolean).join(', ');
  const color = (tone: Tone) => ({ color: tone === 'danger' ? theme.danger : theme.textDim });
  const content = (
    <>
      <Ionicons name={icon} size={24} color={theme.textDim} style={disabled && styles.disabled} />
      <View style={styles.texts}>
        <AppText style={disabled && styles.disabled}>{title}</AppText>
        {detail ? <Text testID={detailTestID} style={[styles.detail, color(detailTone)]}>{detail}</Text> : null}
        {extra ? (
          <Text testID={extra.testID} accessibilityLiveRegion="polite" style={[styles.detail, color(extra.tone ?? 'dim')]}>{extra.text}</Text>
        ) : null}
      </View>
      {end}
      {opensPage ? <Ionicons name="chevron-forward" size={18} color={theme.textDim} /> : null}
      {toggle ? (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Switch value={toggle.value} trackColor={{ true: theme.accent, false: theme.outline }} />
        </View>
      ) : null}
    </>
  );
  if (toggle) {
    return (
      <Tap
        testID={testID}
        scale={0.98}
        disabled={disabled}
        onPress={() => toggle.onChange(!toggle.value)}
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: toggle.value, disabled }}
        style={styles.row}
      >
        {content}
      </Tap>
    );
  }
  if (!onPress) return <View testID={testID} accessible accessibilityLabel={label} style={styles.row}>{content}</View>;
  return (
    <Tap
      testID={testID}
      scale={0.98}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={styles.row}
    >
      {content}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.l, paddingHorizontal: space.l, paddingVertical: space.m },
  texts: { flex: 1, gap: 2 },
  detail: { fontSize: 13 },
  disabled: { opacity: 0.4 },
});
