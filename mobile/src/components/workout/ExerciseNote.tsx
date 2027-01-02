import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, type TextInputInstance } from 'react-native';
import { write } from '@/appDb';
import { useTypedText } from '@/components/workout/TypedText';
import { saveRow } from '@/db/rows';
import { radius, space, useCaret, useTheme } from '@/theme';

type Props = {
  workoutExerciseId: string;
  notes: string | null;
  /** Goes up each time the menu asks for the note: then the field gets the cursor. 0: never asked. */
  asked: number;
  /** The field was left empty. */
  onEmpty: () => void;
  testID: string;
};

export function ExerciseNote({ workoutExerciseId, notes, asked, onEmpty, testID }: Props) {
  const theme = useTheme();
  const caret = useCaret();
  const input = useRef<TextInputInstance>(null);
  // Only text that is not saved yet; without it the field shows the database.
  const typed = useRef<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);

  const change = (text: string | null) => {
    typed.current = text;
    setDraft(text);
  };
  const save = () => {
    const text = typed.current;
    typed.current = null;
    if (text === null || text.trim() === (notes ?? '')) return;
    write((env) => saveRow(env, 'workout_exercises', { id: workoutExerciseId, notes: text.trim() || null }));
  };

  useEffect(() => {
    if (asked === 0) return;
    // The keyboard only opens when the menu has given the focus back to this window.
    const timer = setTimeout(() => input.current?.focus(), 200);
    return () => clearTimeout(timer);
  }, [asked]);

  // Leaving the screen while typing gives no blur on Android.
  const saveRest = useRef(save);
  useEffect(() => { saveRest.current = save; });
  useEffect(() => () => saveRest.current(), []);
  useTypedText(() => {
    save();
    change(null);
  });

  return (
    <TextInput
      ref={input}
      value={draft ?? notes ?? ''}
      onChangeText={change}
      onBlur={() => {
        const empty = (typed.current ?? notes ?? '').trim() === '';
        save();
        change(null);
        if (empty) onEmpty();
      }}
      testID={testID}
      accessibilityLabel="Note"
      placeholder="Note"
      placeholderTextColor={theme.textDim}
      {...caret}
      multiline
      style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.outline }]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    paddingHorizontal: space.m,
    paddingVertical: space.m,
    borderRadius: radius,
    borderWidth: 1,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
