import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { write } from '@/appDb';
import { Button, Field } from '@/components/ui';
import { localDateOf } from '@/format/format';
import { moveWorkout } from '@/repo/moveWorkout';
import { space } from '@/theme';

const MESSAGES: Record<string, string> = {
  BAD_DATE: 'Enter a real date, like 2027-01-31',
  FUTURE_DATE: "The date can't be in the future",
};

interface Props {
  workoutId: string;
  localDate: string;
  onClose: () => void;
}

export function ChangeDate({ workoutId, localDate, onClose }: Props) {
  const [text, setText] = useState(localDate);
  const [error, setError] = useState<string>();

  const save = () => {
    const date = text.trim();
    try {
      if (date !== localDate) write((env) => moveWorkout(env, workoutId, date, localDateOf(Date.now())));
    } catch (e) {
      const message = e instanceof Error ? MESSAGES[e.message] : undefined;
      if (!message) throw e;
      setError(message);
      return;
    }
    onClose();
  };

  return (
    <>
      <Field
        label="Date"
        value={text}
        onChangeText={(next) => { setText(next); setError(undefined); }}
        placeholder="YYYY-MM-DD"
        error={error}
        testID="workout-date"
      />
      <View style={styles.buttons}>
        <View style={styles.button}><Button kind="plain" label="Cancel" onPress={onClose} /></View>
        <View style={styles.button}><Button label="Save date" onPress={save} /></View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: space.s },
  button: { flex: 1 },
});
