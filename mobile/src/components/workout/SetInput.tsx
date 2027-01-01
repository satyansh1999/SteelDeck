import { useState } from 'react';
import { StyleSheet, TextInput, type KeyboardTypeOptions, type StyleProp, type TextStyle } from 'react-native';
import { radius, space, useTheme } from '@/theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  label: string;
  keyboardType: KeyboardTypeOptions;
  placeholder?: string;
  testID: string;
  style?: StyleProp<TextStyle>;
};

/** A small number field without a visible label, for one row of a table. */
export function SetInput({ value, onChangeText, onBlur, label, keyboardType, placeholder, testID, style }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); onBlur(); }}
      accessibilityLabel={label}
      testID={testID}
      keyboardType={keyboardType}
      placeholder={placeholder}
      placeholderTextColor={theme.textDim}
      selectionColor={theme.accent}
      selectTextOnFocus
      maxLength={7}
      maxFontSizeMultiplier={1.2}
      style={[
        styles.input,
        { color: theme.text, backgroundColor: theme.card, borderColor: focused ? theme.accent : theme.border },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    height: 48,
    paddingHorizontal: space.xs,
    paddingVertical: 0,
    borderRadius: radius,
    borderWidth: 1,
    fontSize: 16,
    textAlign: 'center',
  },
});
