import { useRef, useState, type RefObject } from 'react';
import { StyleSheet, Text, View, type HostInstance, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { announce } from '@/announce';
import { useDbQuery } from '@/appDb';
import { pickBackup } from '@/backup/backupFile';
import { backupStatus, backupText, unsavedText, unsavedWorkouts } from '@/backup/backupStatus';
import { AutoBackupRow } from '@/components/settings/AutoBackupRow';
import { FAILED, QUESTION, SAVED, useSaveBackup } from '@/components/settings/BackupPrompt';
import { SettingRow } from '@/components/settings/SettingRow';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { restoredText, restoreError } from '@/components/settings/settingsTexts';
import { TrashRow } from '@/components/settings/TrashRow';
import { scrollToShow } from '@/components/settings/scrollToShow';
import { useNow } from '@/components/settings/useNow';
import { AppText, Button, Sheet } from '@/components/ui';
import { APPEAR_MS } from '@/motion';
import { useTheme } from '@/theme';

/** Backup out and in, and the deleted workouts. scroller: the page, moved so that the result of a restore is in view. */
export function BackupSection({ scroller }: { scroller?: RefObject<ScrollViewInstance | null> }) {
  const theme = useTheme();
  const status = useDbQuery(backupStatus);
  const unsaved = unsavedText(useDbQuery(unsavedWorkouts));
  const now = useNow();
  const { step, save, yes, notYet } = useSaveBackup();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  // The state is drawn a moment later, too late for a double tap.
  const running = useRef(false);
  const result = useRef<HostInstance>(null);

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
      const restored = await pickBackup();
      if (restored) show(restoredText(restored.rows, restored.merged, restored.settings), false);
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
              <Animated.View entering={FadeIn.duration(APPEAR_MS)}>
                <View ref={result} collapsable={false} onLayout={() => scrollToShow(result.current, scroller?.current)}>
                  <Text testID="restore-result" accessibilityLiveRegion="polite" style={[styles.message, { color: message.isError ? theme.danger : theme.success }]}>
                    {message.text}
                  </Text>
                </View>
              </Animated.View>
            ) : null}
            <AppText variant="small" dim>
              Restoring adds what is missing. Newer changes on this phone stay. Settings come along too: what was chosen on this phone stays. To bring two phones together, restore each one&apos;s file on the other.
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
        <AutoBackupRow now={now} />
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
