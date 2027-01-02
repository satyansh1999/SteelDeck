import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Field } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { Tap } from '@/components/ui/Tap';
import { space, useTheme } from '@/theme';

export interface ChoiceOption<K extends string> {
  key: K;
  label: string;
  hint?: string;
  /** Read out instead of label and hint. */
  spoken?: string;
  leading?: ReactNode;
  testID?: string;
}

type ChoiceBase<K extends string> = {
  visible: boolean;
  title: string;
  hint?: string;
  options: readonly ChoiceOption<K>[];
  onClose: () => void;
  /** Placeholder of the search field. Without it there is none. */
  search?: string;
  testID?: string;
};

export type ChoiceSheetProps<K extends string> = ChoiceBase<K> & (
  | { several?: false; value: K | null; onChoose: (key: K) => void; /** Closes with "Done", not with the choice. */ stayOpen?: boolean }
  | { several: true; values: readonly K[]; /** Called once, when it closes. */ onDone: (keys: K[]) => void }
);

/** One or several choices out of a list. */
export function ChoiceSheet<K extends string>(props: ChoiceSheetProps<K>) {
  const { visible, title, hint, options, onClose, search, testID } = props;
  const [seen, setSeen] = useState(false);
  const [ticked, setTicked] = useState<readonly K[]>([]);
  const [text, setText] = useState('');
  // Each opening starts with what counts now.
  if (visible !== seen) {
    setSeen(visible);
    if (visible) {
      setText('');
      setTicked(props.several ? props.values : []);
    }
  }

  const scroller = useRef<ScrollViewInstance>(null);
  const chosenAt = useRef<number | null>(null);
  const showChosen = () => {
    // Only at the start: later the list must not move under the finger.
    if (chosenAt.current === null || text !== '') return;
    scroller.current?.scrollTo({ y: Math.max(0, chosenAt.current - ABOVE), animated: false });
  };

  useEffect(() => { if (!visible) chosenAt.current = null; }, [visible]);

  const close = () => {
    // A second tap comes while the sheet is leaving.
    if (visible && props.several) props.onDone(options.filter((o) => ticked.includes(o.key)).map((o) => o.key));
    onClose();
  };
  const press = (key: K) => {
    if (props.several) {
      setTicked((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]));
      return;
    }
    props.onChoose(key);
    if (!props.stayOpen) close();
  };

  const words = text.trim().toLowerCase();
  const shown = words === '' ? options : options.filter((o) => o.label.toLowerCase().includes(words));
  return (
    <Sheet
      visible={visible}
      title={title}
      hint={hint}
      onClose={close}
      testID={testID}
      tall={search !== undefined}
      action={props.several || props.stayOpen ? { label: 'Done', onPress: close } : undefined}
      corner={props.several && ticked.length > 0 ? { label: 'Clear', onPress: () => setTicked([]) } : undefined}
      top={search === undefined ? undefined : (
        <Field label={search} hideLabel placeholder={search} value={text} onChangeText={setText} clearable testID={testID && `${testID}-search`} />
      )}
      scroller={scroller}
      onContentSize={showChosen}
    >
      <View accessibilityRole={props.several ? undefined : 'radiogroup'}>
        {shown.map((option) => {
          const checked = props.several ? ticked.includes(option.key) : props.value === option.key;
          return (
            <Choice
              key={option.key}
              option={option}
              several={props.several === true}
              checked={checked}
              onPress={() => press(option.key)}
              onPlace={checked && !props.several ? (y) => {
                if (chosenAt.current !== null) return;
                chosenAt.current = y;
                showChosen();
              } : undefined}
            />
          );
        })}
      </View>
      {shown.length === 0 ? <AppText dim style={styles.nothing}>Nothing found</AppText> : null}
    </Sheet>
  );
}

/** So much of the list above the chosen row stays in view. */
const ABOVE = 96;

type ChoiceProps = {
  option: { label: string; hint?: string; spoken?: string; leading?: ReactNode; testID?: string };
  several: boolean;
  checked: boolean;
  onPress: () => void;
  onPlace?: (y: number) => void;
};

function Choice({ option: { label, hint, spoken, leading, testID }, several, checked, onPress, onPlace }: ChoiceProps) {
  const theme = useTheme();
  const on = several ? 'checkbox' : 'radio-button-on';
  const off = several ? 'square-outline' : 'radio-button-off';
  return (
    <View onLayout={(event) => onPlace?.(event.nativeEvent.layout.y)}>
      <Tap
        testID={testID}
        scale={0.98}
        onPress={onPress}
        accessibilityRole={several ? 'checkbox' : 'radio'}
        accessibilityLabel={spoken ?? (hint ? `${label}, ${hint}` : label)}
        accessibilityState={{ checked }}
        style={styles.row}
      >
        {leading}
        <View style={styles.texts}>
          <AppText style={checked && styles.chosen}>{label}</AppText>
          {hint ? <AppText variant="small" dim>{hint}</AppText> : null}
        </View>
        <Ionicons name={checked ? on : off} size={24} color={checked ? theme.accent : theme.outline} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.l, paddingVertical: space.s },
  texts: { flex: 1, gap: 2 },
  chosen: { fontWeight: '600' },
  nothing: { textAlign: 'center', paddingVertical: space.xl },
});
