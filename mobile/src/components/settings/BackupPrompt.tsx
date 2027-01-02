import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { announce } from '@/announce';
import { useDbQuery, write } from '@/appDb';
import { shareBackup } from '@/backup/backupFile';
import { backupSaved, backupStatus, REMIND_FROM, unsavedText, unsavedWorkouts } from '@/backup/backupStatus';
import { Tap } from '@/components/ui';
import { space, useTheme } from '@/theme';

const SAVED_MS = 4000;
export const QUESTION = 'Did you save the file?';
export const SAVED = `Saved. Next reminder after ${REMIND_FROM} workouts.`;
export const FAILED = 'The backup file could not be made. Try again.';

/** asking: the share sheet was closed, the file is from `at`. */
type Step = { name: 'idle' | 'sharing' | 'failed' | 'saved' } | { name: 'asking'; at: number };

/** Makes the backup file, and counts it only if the user says so. For the first tab and the settings. */
export function useSaveBackup() {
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
  const notYet = () => setStep({ name: 'idle' });
  return { step, save, yes, notYet };
}

/**
 * On the first tab, only when enough workouts are in no backup. One quiet line and no card: it reminds,
 * and must not compete with starting a workout. In the settings it is a row, see BackupSection.
 */
export function BackupPrompt() {
  const theme = useTheme();
  const { remind } = useDbQuery(backupStatus);
  const unsaved = useDbQuery(unsavedWorkouts);
  const { step, save, yes, notYet } = useSaveBackup();

  if (!remind && step.name === 'idle') return null;
  const asking = step.name === 'asking';
  const failed = step.name === 'failed';
  const text = asking ? QUESTION : step.name === 'saved' ? SAVED : failed ? FAILED : unsavedText(unsaved);
  return (
    <View style={styles.line} testID="backup-prompt">
      <Ionicons name={step.name === 'saved' ? 'checkmark' : 'cloud-upload-outline'} size={16} color={theme.textDim} importantForAccessibility="no" accessibilityElementsHidden />
      <Text testID="backup-text" accessibilityLiveRegion="polite" style={[styles.text, { color: failed ? theme.danger : theme.textDim }]}>{text}</Text>
      {asking ? (
        <>
          <Word label="Not yet" onPress={notYet} />
          <Word label="Yes" onPress={() => yes(step.at)} />
        </>
      ) : step.name === 'saved' ? null : (
        <Word label="Save file" onPress={() => void save()} disabled={step.name === 'sharing'} />
      )}
    </View>
  );
}

/** A button that looks like a word, with the full size to touch. */
function Word({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const theme = useTheme();
  return (
    <Tap onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={[styles.word, disabled && styles.disabled]}>
      <Text style={[styles.label, { color: theme.accent }]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48 },
  text: { flex: 1, fontSize: 13 },
  word: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  disabled: { opacity: 0.4 },
  label: { fontSize: 13, fontWeight: '600' },
});
