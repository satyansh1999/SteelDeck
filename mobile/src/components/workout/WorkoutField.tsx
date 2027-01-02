import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Field } from '@/components/ui';
import { useTypedText } from '@/components/workout/TypedText';

export interface WorkoutFieldHandle {
  /** Saves what was typed, without waiting for the blur. */
  flush: () => void;
}

interface Props {
  label: string;
  saved: string;
  onSave: (text: string) => void;
  multiline?: boolean;
  placeholder?: string;
  ref?: Ref<WorkoutFieldHandle>;
}

/** A field that saves on blur, on flush, and when its screen goes away. */
export function WorkoutField({ label, saved, onSave, multiline, placeholder, ref }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const typed = useRef<string | null>(null);

  const change = (text: string | null) => {
    typed.current = text;
    setDraft(text);
  };
  const flush = () => {
    const text = typed.current;
    if (text === null) return;
    change(null);
    if (text !== saved) onSave(text);
  };

  const latest = useRef(flush);
  useEffect(() => { latest.current = flush; });
  useEffect(() => () => latest.current(), []);
  useTypedText(flush);
  useImperativeHandle(ref, () => ({ flush: () => latest.current() }), []);

  return (
    <Field
      label={label}
      value={draft ?? saved}
      onChangeText={change}
      onBlur={flush}
      multiline={multiline}
      placeholder={placeholder}
    />
  );
}
