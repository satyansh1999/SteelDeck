import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { announce } from '@/announce';
import { useDbQuery, write } from '@/appDb';
import { shareBackup } from '@/backup/backupFile';
import { backupSaved, backupStatus, REMIND_FROM, unsavedText, unsavedWorkouts } from '@/backup/backupStatus';
import { Button, Card } from '@/components/ui';
import { space, useTheme } from '@/theme';

const SAVED_MS = 4000;
const QUESTION = 'Did you save the file?';
const SAVED = `Saved. Next reminder after ${REMIND_FROM} workouts.`;
const FAILED = 'The backup file could not be made. Try again.';

/** asking: the share sheet was closed, the file is from `at`. */
type Step = { name: 'idle' | 'sharing' | 'failed' | 'saved' } | { name: 'asking'; at: number };

/**
 * Saves the backup file, and counts it only if the user says so. In the settings it is always there,
 * on the first tab only when enough workouts are in no backup.
 */
export function BackupPrompt({ place }: { place: 'first-tab' | 'settings' }) {
  const theme = useTheme();
  const { remind } = useDbQuery(backupStatus);
  const unsaved = useDbQuery(unsavedWorkouts);
  const [step, setStep] = useState<Step>({ name: 'idle' });
  // The state is drawn a moment later, too late for a double tap.
  const sharing = useRef(false);

  useEffect(() => {
    if (step.name !== 'saved') return;
    const timer = setTimeout(() => setStep({ name: 'idle' }), SAVED_MS);
    return () => clearTimeout(timer);
  }, [step]);

  const save = async () => {
    if (sharing.current) return;
    sharing.current = true;
    setStep({ name: 'sharing' });
    try {
      setStep({ name: 'asking', at: await shareBackup() });
      announce(QUESTION);
    } catch {
      setStep({ name: 'failed' });
      announce(FAILED);
    } finally {
      sharing.current = false;
    }
  };
  const yes = (at: number) => {
    write((env) => backupSaved(env.db, at));
    setStep({ name: 'saved' });
    announce(SAVED);
  };

  if (place === 'first-tab' && !remind && step.name === 'idle') return null;
  const asking = step.name === 'asking';
  const text = asking ? QUESTION : step.name === 'saved' ? SAVED : unsavedText(unsaved);
  return (
    <Card>
      <View style={styles.content} testID="backup-prompt">
        {text ? <Text testID="backup-text" accessibilityLiveRegion="polite" style={[styles.text, { color: theme.text }]}>{text}</Text> : null}
        {step.name === 'failed' ? (
          <Text accessibilityLiveRegion="polite" style={[styles.text, { color: theme.danger }]}>{FAILED}</Text>
        ) : null}
        {asking ? (
          <View style={styles.answers}>
            <View style={styles.answer}><Button kind="plain" label="Not yet" onPress={() => setStep({ name: 'idle' })} /></View>
            <View style={styles.answer}><Button label="Yes" onPress={() => yes(step.at)} /></View>
          </View>
        ) : step.name === 'saved' ? null : (
          <Button
            kind={place === 'settings' ? 'primary' : 'plain'}
            label="Save file"
            onPress={() => void save()}
            disabled={step.name === 'sharing'}
          />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.m },
  text: { fontSize: 16 },
  answers: { flexDirection: 'row', gap: space.m },
  answer: { flex: 1 },
});
