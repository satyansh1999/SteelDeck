import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

/** The seen part of a chip, 12 lower than the part that can be touched. */
export function PillGround({ selected }: { selected: boolean }) {
  const theme = useTheme();
  const look = selected
    ? { backgroundColor: theme.accentSoft, borderColor: theme.accent, borderWidth: 1.5 }
    : { borderColor: theme.outline, borderWidth: 1 };
  return <View pointerEvents="none" style={[styles.ground, look]} />;
}

const styles = StyleSheet.create({
  ground: { position: 'absolute', left: 0, right: 0, top: 6, bottom: 6, borderRadius: 18 },
});
