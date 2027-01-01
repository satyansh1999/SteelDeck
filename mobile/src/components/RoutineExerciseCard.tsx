import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppText, Card, Field } from '@/components/ui';
import { radius, space, useTheme } from '@/theme';

const MAX_SETS = 10;

/** One exercise of the form. The numbers stay text until "Save". */
export interface RoutineEntry {
  /** Only for the list on screen: the same exercise may be there twice. */
  key: number;
  exerciseId: string;
  name: string;
  targetSets: number;
  from: string;
  to: string;
  rest: string;
}

interface IconButtonProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  testID: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}

function IconButton({ icon, label, testID, onPress, disabled = false, danger = false }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.iconButton,
        { borderColor: theme.border },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Ionicons name={icon} size={22} color={danger ? theme.danger : theme.accent} />
    </Pressable>
  );
}

interface Props {
  entry: RoutineEntry;
  /** Place in the list, from 1. */
  index: number;
  isLast: boolean;
  error?: string;
  onChange: (patch: Partial<Omit<RoutineEntry, 'key'>>) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

export function RoutineExerciseCard({ entry, index, isLast, error, onChange, onMove, onRemove }: Props) {
  const theme = useTheme();
  const { name, targetSets } = entry;
  const id = `r${index}`;
  // A routine made from a workout can have more sets than the form allows.
  const changeSets = (by: number) => onChange({ targetSets: Math.min(MAX_SETS, Math.max(1, targetSets + by)) });
  return (
    <Card>
      <AppText style={styles.name}>{name}</AppText>
      <View style={styles.sets}>
        <View style={styles.setsLabel}>
          <AppText>Sets</AppText>
        </View>
        <IconButton
          testID={`${id}-less`} icon="remove" label={`Fewer sets of ${name}`}
          disabled={targetSets <= 1} onPress={() => changeSets(-1)}
        />
        <Text testID={`${id}-sets`} accessibilityLiveRegion="polite" style={[styles.count, { color: theme.text }]}>
          {targetSets}
        </Text>
        <IconButton
          testID={`${id}-more`} icon="add" label={`More sets of ${name}`}
          disabled={targetSets >= MAX_SETS} onPress={() => changeSets(1)}
        />
      </View>
      <View style={styles.fields}>
        <View style={styles.field}>
          <Field testID={`${id}-from`} label="Reps from" numeric value={entry.from} onChangeText={(from) => onChange({ from })} />
        </View>
        <View style={styles.field}>
          <Field testID={`${id}-to`} label="Reps to" numeric value={entry.to} onChangeText={(to) => onChange({ to })} />
        </View>
        <View style={styles.field}>
          <Field
            testID={`${id}-rest`} label="Rest (sec)" numeric placeholder="Default"
            value={entry.rest} onChangeText={(rest) => onChange({ rest })}
          />
        </View>
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: theme.danger }]}>{error}</Text>
      ) : null}
      <View style={styles.buttons}>
        <IconButton
          testID={`${id}-up`} icon="arrow-up" label={`Move ${name} up`}
          disabled={index === 1} onPress={() => onMove(-1)}
        />
        <IconButton
          testID={`${id}-down`} icon="arrow-down" label={`Move ${name} down`}
          disabled={isLast} onPress={() => onMove(1)}
        />
        <View style={styles.spacer} />
        <IconButton testID={`${id}-remove`} icon="trash-outline" label={`Remove ${name}`} danger onPress={onRemove} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '600' },
  sets: { flexDirection: 'row', alignItems: 'center', gap: space.s, marginTop: space.s },
  setsLabel: { flex: 1 },
  count: { minWidth: 32, textAlign: 'center', fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  fields: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s, marginTop: space.s },
  field: { flex: 1 },
  error: { fontSize: 13 },
  buttons: { flexDirection: 'row', gap: space.s, marginTop: space.s },
  spacer: { flex: 1 },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
