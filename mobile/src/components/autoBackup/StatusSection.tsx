import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { lastText, MAKING } from '@/autoBackup/texts';
import { SettingRow } from '@/components/settings/SettingRow';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { APPEAR_MS } from '@/motion';
import { useTheme } from '@/theme';

type Props = { lastAt: number | null; now: number; making: boolean; done: boolean; onBackUp: () => void };

/** When the last backup was made, and the button for one more. */
export function StatusSection({ lastAt, now, making, done, onBackUp }: Props) {
  const theme = useTheme();
  const still = useReducedMotion();
  return (
    <SettingsSection title="Status">
      <SettingRow
        testID="auto-backup-last" icon="checkmark-circle-outline" title="Last backup"
        detail={making ? MAKING : lastText(lastAt, now)}
        end={done ? (
          <Animated.View entering={FadeIn.duration(APPEAR_MS)}>
            <Ionicons name="checkmark-circle" size={20} color={theme.success} />
          </Animated.View>
        ) : null}
      />
      <SettingRow
        testID="auto-backup-now" icon="save-outline" title="Back up now" onPress={onBackUp} disabled={making}
        end={making && !still ? <ActivityIndicator size="small" color={theme.textDim} /> : null}
      />
    </SettingsSection>
  );
}
