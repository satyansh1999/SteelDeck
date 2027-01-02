import { useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { AppText } from '@/components/ui';
import { expiryNoticeOn, setExpiryNotice } from '@/expiryNotice';
import { space, useTheme } from '@/theme';

const LABEL = 'Remind me before the app expires';

/** Only on an iPhone with a build that expires. */
export function ExpiryRow() {
  const theme = useTheme();
  const on = useDbQuery(expiryNoticeOn);
  const [refused, setRefused] = useState(false);
  const running = useRef(false);

  const change = async (value: boolean) => {
    if (running.current) return;
    running.current = true;
    const saved = await setExpiryNotice(value);
    running.current = false;
    setRefused(value && !saved);
  };

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <AppText style={styles.label}>{LABEL}</AppText>
        <Switch
          testID="expiry-notice"
          value={on}
          onValueChange={(value) => void change(value)}
          accessibilityLabel={LABEL}
          trackColor={{ true: theme.accent, false: theme.border }}
        />
      </View>
      {refused ? <AppText variant="small" style={{ color: theme.danger }}>Allow notifications in the iPhone settings first.</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.m },
  label: { flex: 1 },
});
