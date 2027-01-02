import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { muscleName } from '@/analytics/filterTexts';
import type { MuscleTimeSection } from '@/analytics/sections/types';
import { PillGround } from '@/components/filter/PillGround';
import { OverTimeCard } from '@/components/progress/OverTimeCards';
import { sectionId, type CardProps, type Kind } from '@/components/progress/shared';
import { AppText, ChoiceSheet, Tap } from '@/components/ui';
import type { Muscle } from '@/data/muscles';
import { space, useTheme } from '@/theme';

type Props = CardProps<MuscleTimeSection> & { kind: Kind; rise?: boolean; onMuscle: (muscle: Muscle) => void };

/** One muscle over time, with a button to take another one. */
export const MuscleTimeCard = memo(function MuscleTimeCard({ onMuscle, ...props }: Props) {
  const { muscle, muscleName: name, options } = props.section;
  return (
    <OverTimeCard
      id="muscle_time"
      {...props}
      chartName={`Sets for ${name}`}
      head={<Picker muscle={muscle} name={name} options={options} onMuscle={onMuscle} />}
    />
  );
});

type PickerProps = { muscle: Muscle; name: string; options: readonly Muscle[]; onMuscle: (muscle: Muscle) => void };

function Picker({ muscle, name, options, onMuscle }: PickerProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const id = sectionId('muscle_time');
  // With a filter for one muscle there is nothing to pick, and the line below the number names it.
  if (options.length < 2) return null;
  return (
    <>
      <Tap
        testID={`${id}-pick`}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Muscle: ${name}`}
        style={styles.button}
      >
        <PillGround selected={false} />
        <AppText style={styles.label}>{name}</AppText>
        <Ionicons name="chevron-down" size={16} color={theme.textDim} />
      </Tap>
      <ChoiceSheet
        visible={open}
        title="Muscle"
        options={options.map((key) => ({ key, label: muscleName(key), testID: `${id}-pick-${key}` }))}
        value={muscle}
        onChoose={onMuscle}
        onClose={() => setOpen(false)}
        testID={`${id}-sheet`}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    gap: space.xs, paddingHorizontal: space.m, marginTop: space.xs,
  },
  label: { fontSize: 14 },
});
