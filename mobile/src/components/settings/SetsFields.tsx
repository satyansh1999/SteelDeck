import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Field } from '@/components/ui';
import { space } from '@/theme';

type Props = {
  min: number;
  max: number;
  onSave: (min: number, max: number) => void;
};

/** What was typed and is not saved. Null: the field shows the saved number. */
type Draft = { min: string | null; max: string | null };
type Errors = { min?: string; max?: string };

const NOTHING: Draft = { min: null, max: null };
const NOT_A_NUMBER = 'Enter a whole number from 1';

function parseCount(text: string): number | null {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return value >= 1 && Number.isSafeInteger(value) ? value : null;
}

/** Saves both numbers together, when a field loses the focus or the screen is left. */
export function SetsFields({ min, max, onSave }: Props) {
  const typed = useRef<Draft>(NOTHING);
  const [draft, setDraft] = useState<Draft>(NOTHING);
  const [errors, setErrors] = useState<Errors>({});

  const change = (next: Draft) => {
    typed.current = next;
    setDraft(next);
    setErrors({});
  };
  const save = () => {
    const now = typed.current;
    if (now.min === null && now.max === null) return;
    const newMin = now.min === null ? min : parseCount(now.min);
    const newMax = now.max === null ? max : parseCount(now.max);
    if (newMin === null || newMax === null) {
      setErrors({ min: newMin === null ? NOT_A_NUMBER : undefined, max: newMax === null ? NOT_A_NUMBER : undefined });
    } else if (newMin > newMax) {
      setErrors({ min: "The first number can't be larger than the second" });
    } else {
      change(NOTHING);
      if (newMin !== min || newMax !== max) onSave(newMin, newMax);
    }
  };

  // Changing the tab while typing gives no blur on Android, and the screen stays alive.
  const latest = useRef(save);
  useEffect(() => { latest.current = save; });
  useFocusEffect(useCallback(() => () => latest.current(), []));

  return (
    <View style={styles.row}>
      <View style={styles.field}>
        <Field
          testID="sets-min" label="From" numeric
          value={draft.min ?? String(min)} error={errors.min}
          onChangeText={(text) => change({ ...typed.current, min: text })} onBlur={save}
        />
      </View>
      <View style={styles.field}>
        <Field
          testID="sets-max" label="To" numeric
          value={draft.max ?? String(max)} error={errors.max}
          onChangeText={(text) => change({ ...typed.current, max: text })} onBlur={save}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.m },
  field: { flex: 1 },
});
