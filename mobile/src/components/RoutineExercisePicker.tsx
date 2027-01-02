import { useRef } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExerciseList } from '@/components/ExerciseList';
import { AppText, Button, Screen } from '@/components/ui';
import type { Exercise } from '@/repo/exerciseRepo';
import { space, useTheme } from '@/theme';

interface Props {
  visible: boolean;
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

export function RoutineExercisePicker({ visible, onSelect, onClose }: Props) {
  const theme = useTheme();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      backdropColor={theme.background}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* A modal is a window of its own. The insets of the screen behind it, which starts below a header, are wrong here. */}
      <SafeAreaProvider>
        <PickerContent onSelect={onSelect} onClose={onClose} />
      </SafeAreaProvider>
    </Modal>
  );
}

function PickerContent({ onSelect, onClose }: Omit<Props, 'visible'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // A double tap on a row adds the exercise only once.
  const picked = useRef(false);
  const select = (exercise: Exercise) => {
    if (picked.current) return;
    picked.current = true;
    onSelect(exercise);
  };
  return (
    <View style={[styles.fill, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.fill}>
          <AppText variant="heading">Choose an exercise</AppText>
        </View>
        <Button kind="plain" label="Close" onPress={onClose} />
      </View>
      <Screen>
        <ExerciseList onSelect={select} />
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
