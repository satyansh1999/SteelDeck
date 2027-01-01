import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { radius, space, useTheme } from '@/theme';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  numeric?: boolean;
  multiline?: boolean;
  placeholder?: string;
  onBlur?: () => void;
  testID?: string;
};

export function Field({ label, value, onChangeText, error, numeric = false, multiline = false, placeholder, onBlur, testID }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? theme.danger : focused ? theme.accent : theme.border;
  return (
    <View style={styles.field}>
      <AppText variant="small" dim>{label}</AppText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); onBlur?.(); }}
        testID={testID}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={theme.textDim}
        selectionColor={theme.accent}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        selectTextOnFocus={numeric}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.multiline,
          { color: theme.text, backgroundColor: theme.card, borderColor },
        ]}
      />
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
  error: { fontSize: 13 },
});
