import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { checkSets, type SetsErrors } from '@/components/settings/settingsTexts';
import { Field, Sheet } from '@/components/ui';
import { space } from '@/theme';

type Props = {
  visible: boolean;
  min: number;
  max: number;
  onSave: (min: number, max: number) => void;
  onClose: () => void;
};

/** Both numbers are saved together, and only by "Save". */
export function SetsSheet({ visible, min, max, onSave, onClose }: Props) {
  const [typed, setTyped] = useState({ min: '', max: '' });
  const [errors, setErrors] = useState<SetsErrors>({});
  // Each time it opens it starts with the saved numbers, whatever was typed before.
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setTyped({ min: String(min), max: String(max) });
      setErrors({});
    }
  }

  const change = (part: Partial<typeof typed>) => {
    setTyped((now) => ({ ...now, ...part }));
    setErrors({});
  };
  const save = () => {
    const result = checkSets(typed.min, typed.max);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    if (result.min !== min || result.max !== max) onSave(result.min, result.max);
    onClose();
  };

  return (
    <Sheet
      visible={visible} title="Sets per muscle and week" hint="A common rule of thumb, not a law."
      onClose={onClose} action={{ label: 'Save', onPress: save }} testID="sets-sheet"
    >
      <View style={styles.row}>
        <View style={styles.field}>
          <Field testID="sets-min" label="From" numeric value={typed.min} error={errors.min} onChangeText={(text) => change({ min: text })} />
        </View>
        <View style={styles.field}>
          <Field testID="sets-max" label="To" numeric value={typed.max} error={errors.max} onChangeText={(text) => change({ max: text })} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.m },
  field: { flex: 1 },
});
