import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text } from 'react-native';
import { announce } from '@/announce';
import { useDbQuery } from '@/appDb';
import { pickBackup } from '@/backup/backupFile';
import { backupStatus, backupText, unsavedText, unsavedWorkouts } from '@/backup/backupStatus';
import { FAILED, QUESTION, SAVED, useSaveBackup } from '@/components/settings/BackupPrompt';
import { SettingRow } from '@/components/settings/SettingRow';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { restoredText, restoreError } from '@/components/settings/settingsTexts';
import { TrashRow } from '@/components/settings/TrashRow';
import { AppText, Button, Sheet } from '@/components/ui';
import { useTheme } from '@/theme';

/** Draws again when the page or the app comes back, so that "today" is still right the next day. */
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

/** Backup out and in, and the deleted workouts. */
export function BackupSection() {
  const theme = useTheme();
  const status = useDbQuery(backupStatus);
  const unsaved = unsavedText(useDbQuery(unsavedWorkouts));
  const now = useNow();
  const { step, save, yes, notYet } = useSaveBackup();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  // The state is drawn a moment later, too late for a double tap.
  const running = useRef(false);

  const show = (text: string, isError: boolean) => {
    setMessage({ text, isError });
    announce(text);
  };
  const restore = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const count = await pickBackup();
      if (count !== null) show(restoredText(count), false);
    } catch (error) {
      show(restoreError(error), true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const text = { idle: unsaved, asking: unsaved, sharing: 'Making the file...', saved: SAVED, failed: FAILED }[step.name];
  return (
    <>
      <SettingsSection
        title="Data"
        note={
          <>
            {message ? (
              <Text accessibilityLiveRegion="polite" style={[styles.message, { color: message.isError ? theme.danger : theme.success }]}>
                {message.text}
              </Text>
            ) : null}
            <AppText variant="small" dim>
              Restoring adds what is missing. Newer changes on this phone stay. To bring two phones together, restore each one&apos;s file on the other.
            </AppText>
          </>
        }
      >
        <SettingRow
          testID="backup-save" icon="share-outline" title="Save a backup"
          detail={backupText(status, now)} detailTestID="backup-status"
          extra={text ? { text, tone: step.name === 'failed' ? 'danger' : 'dim', testID: 'backup-text' } : undefined}
          onPress={() => void save()} disabled={step.name === 'sharing'}
        />
        <SettingRow
          testID="backup-restore" icon="folder-open-outline" title="Restore from file"
          detail="Adds what is missing. Newer changes stay."
          onPress={() => void restore()} disabled={busy}
        />
        <TrashRow />
      </SettingsSection>
      <Sheet
        visible={step.name === 'asking'} title={QUESTION} onClose={notYet} testID="backup-question"
        action={{ label: 'Yes', onPress: () => { if (step.name === 'asking') yes(step.at); } }}
      >
        <Button kind="plain" label="Not yet" onPress={notYet} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  message: { fontSize: 16 },
});
