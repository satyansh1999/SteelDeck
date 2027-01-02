import { useEffect, useRef } from 'react';
import { Alert, StyleSheet, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig } from 'react-native-reanimated';
import { OptionsSection } from '@/components/autoBackup/OptionsSection';
import { ProblemCard } from '@/components/autoBackup/ProblemCard';
import { StatusSection } from '@/components/autoBackup/StatusSection';
import { useAutoBackup } from '@/components/autoBackup/useAutoBackup';
import { SettingRow } from '@/components/settings/SettingRow';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { useNow } from '@/components/settings/useNow';
import { AppText, Screen } from '@/components/ui';
import { CHANGE_MS, GLIDE_LAYOUT } from '@/motion';
import { space } from '@/theme';

/** Only the switch while it is off. Turning it on asks for the folder and makes the first backup. */
export default function AutoBackupScreen() {
  const { state, problem, problemAt, making, done, chooseFolder, backUpNow, turnOff } = useAutoBackup();
  const now = useNow();
  const scroll = useRef<ScrollViewInstance>(null);

  const problemShown = state.on && problem !== null;
  useEffect(() => {
    if (problemShown) scroll.current?.scrollTo({ y: 0, animated: true });
  }, [problemShown]);

  const change = (on: boolean) => {
    if (on) { void chooseFolder(); return; }
    Alert.alert('Turn off automatic backup?', 'The files stay in the folder.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn off', style: 'destructive', onPress: turnOff },
    ]);
  };

  return (
    <Screen scroll scrollRef={scroll}>
      <LayoutAnimationConfig skipEntering>
        <Animated.View style={styles.sections}>
          <SettingsSection>
            <SettingRow
              testID="auto-backup-switch" icon="sync-outline" title="Automatic backup" detail="Saves a file to a folder that you choose"
              toggle={{ value: state.on, onChange: change }} disabled={making}
            />
          </SettingsSection>
          {problemShown ? (
            <ProblemCard
              key="problem" problem={problem} since={problemAt} disabled={making}
              onSolve={() => void (problem === 'folder' ? chooseFolder() : backUpNow())}
            />
          ) : null}
          {state.on ? (
            <Animated.View key="on" entering={FadeIn.duration(CHANGE_MS)} layout={GLIDE_LAYOUT} style={styles.sections}>
              <StatusSection lastAt={state.lastAt} now={now} making={making} done={done} onBackUp={() => void backUpNow()} />
              <OptionsSection state={state} disabled={making} onFolder={() => void chooseFolder()} />
            </Animated.View>
          ) : null}
          <Animated.View key="note" layout={GLIDE_LAYOUT} style={styles.note}>
            <AppText variant="small" dim>
              The phone decides when a backup runs in the background; it can take days. If one is due when you open the app, it is made then.
              Copy a file off the phone now and then.
            </AppText>
            <AppText variant="small" dim>Anyone who can open the folder can read the files.</AppText>
          </Animated.View>
        </Animated.View>
      </LayoutAnimationConfig>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xl },
  note: { gap: space.s },
});
