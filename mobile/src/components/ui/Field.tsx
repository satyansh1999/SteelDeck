import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Tap } from '@/components/ui/Tap';
import { radius, space, useCaret, useTheme } from '@/theme';

type Props = {
  label: string;
  /** Only spoken, for example where the placeholder says the same. */
  hideLabel?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  numeric?: boolean;
  multiline?: boolean;
  placeholder?: string;
  onBlur?: () => void;
  /** A cross at the end of the field that empties it. */
  clearable?: boolean;
  testID?: string;
};

export function Field({ label, hideLabel = false, value, onChangeText, error, numeric = false, multiline = false, placeholder, onBlur, clearable = false, testID }: Props) {
  const theme = useTheme();
  const caret = useCaret();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? theme.danger : focused ? theme.accent : theme.outline;
  const canClear = clearable && value !== '';
  return (
    <View style={styles.field}>
      {hideLabel ? null : <AppText variant="small" dim>{label}</AppText>}
      <View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
          testID={testID}
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={theme.textDim}
          {...caret}
          keyboardType={numeric ? 'decimal-pad' : 'default'}
          selectTextOnFocus={numeric}
          multiline={multiline}
          style={[
            styles.input,
            multiline && styles.multiline,
            clearable && styles.clearable,
            focused && styles.focused,
            { color: theme.text, backgroundColor: theme.background, borderColor },
          ]}
        />
        {canClear ? (
          <Tap onPress={() => onChangeText('')} accessibilityRole="button" accessibilityLabel="Clear" style={styles.clear}>
            <Ionicons name="close-circle" size={20} color={theme.textDim} />
          </Tap>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: theme.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  input: {
    minHeight: 48,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
    borderRadius: radius,
    borderWidth: 1,
    fontSize: 16,
  },
  multiline: { minHeight: 96, paddingVertical: space.m, textAlignVertical: 'top' },
  clearable: { paddingRight: 48 },
  // The thicker edge takes its place from the padding, so that the text does not move.
  focused: { borderWidth: 2, paddingHorizontal: space.m - 1 },
  clear: { position: 'absolute', right: 0, top: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: 13 },
});
