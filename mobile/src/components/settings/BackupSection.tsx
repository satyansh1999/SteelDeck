import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { pickBackup, shareBackup } from '@/backup/backupFile';
import { backupStatus, backupText } from '@/backup/backupStatus';
import { AppText, Button } from '@/components/ui';
import { space, useTheme } from '@/theme';

function restoredText(count: number): string {
  if (count === 0) return 'Everything was already there';
  return count === 1 ? '1 entry was restored' : `${count} entries were restored`;
}

function restoreError(error: unknown): string {
  switch (error instanceof Error ? error.message : '') {
    case 'NOT_A_BACKUP': return 'This is not a backup of this app';
    case 'BACKUP_TOO_NEW': return 'This backup is from a newer version. Update the app first';
    case 'FILE_TOO_LARGE': return 'This file is too large to be restored';
    default: return 'The file could not be restored. Nothing was changed';
  }
}

/** Draws again when the tab or the app comes back, so that "today" is still right the next day. */
function useNow(): number {
  useIsFocused();
  const [, setReturns] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setReturns((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);
  return Date.now();
}

export function BackupSection() {
  const theme = useTheme();
  const status = useDbQuery(backupStatus);
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  // The state is drawn a moment later, too late for a double tap.
  const running = useRef(false);

  const run = async (action: () => Promise<string | null>, errorText: (error: unknown) => string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      if (text !== null) setMessage({ text, isError: false });
    } catch (error) {
      setMessage({ text: errorText(error), isError: true });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const save = () => run(
    async () => { await shareBackup(); return null; },
    () => 'The backup file could not be made. Try again',
  );
  const restore = () => run(async () => {
    const count = await pickBackup();
    return count === null ? null : restoredText(count);
  }, restoreError);

  return (
    <View style={styles.section}>
      <AppText variant="heading">Backup</AppText>
      <Text testID="backup-status" style={[styles.text, { color: theme.text }]}>{backupText(status, now)}</Text>
      <Button label="Save backup file" onPress={() => void save()} disabled={busy} />
      <Button kind="plain" label="Restore from file" onPress={() => void restore()} disabled={busy} />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={[styles.text, { color: message.isError ? theme.danger : theme.success }]}>
          {message.text}
        </Text>
      ) : null}
      <AppText variant="small" dim>
        Restoring adds what is missing. Newer changes on this phone stay. To bring two phones together, restore each one&apos;s file on the other.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s },
  text: { fontSize: 16 },
});
