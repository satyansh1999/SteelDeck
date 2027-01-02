import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';
import { radius, space, useCaret, useTheme } from '@/theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  label: string;
  keyboardType: KeyboardTypeOptions;
  placeholder?: string;
  testID: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * A small number field without a visible label, for one row of a table.
 * Android takes a centred field for something that scrolls sideways and keeps every swipe that starts
 * on it, so the workout would not scroll there. Until it has the focus, the field gets no touches and
 * the box around it opens it.
 */
export function SetInput({ value, onChangeText, onBlur, label, keyboardType, placeholder, testID, style }: Props) {
  const theme = useTheme();
  const caret = useCaret();
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const closed = Platform.OS === 'android' && !focused;
  return (
    <Pressable accessible={false} onPress={() => input.current?.focus()} style={style}>
      {/* Never flattened: else this box vanishes when it gets touches again, Android attaches the field
          anew, and the focus jumps to the first field of the screen. */}
      <View collapsable={false} pointerEvents={closed ? 'none' : 'auto'}>
        <TextInput
          ref={input}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur(); }}
          accessibilityLabel={label}
          testID={testID}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={theme.textDim}
          {...caret}
          selectTextOnFocus
          maxLength={7}
          maxFontSizeMultiplier={1.2}
          style={[
            styles.input,
            { color: theme.text, backgroundColor: theme.background, borderColor: focused ? theme.accent : theme.outline },
          ]}
        />
      </View>
    </Pressable>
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
