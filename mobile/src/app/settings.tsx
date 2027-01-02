import Constants from 'expo-constants';
import { useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useDbQuery, write } from '@/appDb';
import { BackupSection } from '@/components/settings/BackupSection';
import { ExpiryRow } from '@/components/settings/ExpiryRow';
import { SetsSheet } from '@/components/settings/SetsSheet';
import { SettingRow } from '@/components/settings/SettingRow';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { goalText, MODE_NAMES, setsText, UNIT_NAMES } from '@/components/settings/settingsTexts';
import { ThemeSheet } from '@/components/settings/ThemeSheet';
import { ChoiceSheet, Screen } from '@/components/ui';
import { EXPIRES } from '@/expiryNotice';
import { formatWeight, toKg, type Unit } from '@/format/format';
import { changeUnit, readSettings, saveSettings, stepIndex, STEPS, type Settings } from '@/settings';
import { chooseMode, space, themeList, useMode, useThemeKey, type Mode } from '@/theme';

const MODES: Mode[] = ['system', 'light', 'dark'];
const UNITS: Unit[] = ['kg', 'lb'];
const GOALS = ['1', '2', '3', '4', '5', '6', '7'];

const save = (change: Partial<Settings>) => write((env) => saveSettings(env.db, change));

/** Each row shows its present value; a tap opens a sheet to change it. */
export default function SettingsScreen() {
  const settings = useDbQuery(readSettings);
  const { unit, weeklyGoal, stepKg, setsMin, setsMax } = settings;
  const step = stepIndex(stepKg, unit);
  const mode = useMode();
  const themeKey = useThemeKey();
  const [open, setOpen] = useState<'mode' | 'theme' | 'unit' | 'goal' | 'step' | 'sets' | null>(null);
  const close = () => setOpen(null);
  const scroller = useRef<ScrollViewInstance>(null);
  return (
    <Screen scroll scrollRef={scroller}>
      <View style={styles.sections}>
        <SettingsSection title="Appearance">
          <SettingRow testID="set-mode" icon="contrast-outline" title="Mode" detail={MODE_NAMES[mode]} onPress={() => setOpen('mode')} />
          <SettingRow
            testID="set-theme" icon="color-palette-outline" title="Color theme"
            detail={themeList.find(({ key }) => key === themeKey)?.name} onPress={() => setOpen('theme')}
          />
        </SettingsSection>
        <SettingsSection title="Training">
          <SettingRow testID="set-unit" icon="scale-outline" title="Unit" detail={UNIT_NAMES[unit]} onPress={() => setOpen('unit')} />
          <SettingRow testID="set-goal" icon="flag-outline" title="Weekly goal" detail={goalText(weeklyGoal)} onPress={() => setOpen('goal')} />
          <SettingRow
            testID="set-step" icon="trending-up-outline" title="Weight step"
            detail={formatWeight(stepKg, unit)} onPress={() => setOpen('step')}
          />
          <SettingRow
            testID="set-sets" icon="body-outline" title="Sets per muscle and week"
            detail={setsText(setsMin, setsMax)} onPress={() => setOpen('sets')}
          />
        </SettingsSection>
        <BackupSection scroller={scroller} />
        <SettingsSection title="About">
          <SettingRow testID="version" icon="information-circle-outline" title="Version" detail={Constants.expoConfig?.version} />
          {EXPIRES ? <ExpiryRow /> : null}
        </SettingsSection>
      </View>

      <ChoiceSheet
        visible={open === 'mode'} title="Mode" onClose={close} stayOpen
        options={MODES.map((key) => ({
          key, label: MODE_NAMES[key], hint: key === 'system' ? 'Follows your phone' : undefined, testID: `mode-${key}`,
        }))}
        value={mode} onChoose={(key) => { if (key !== mode) chooseMode(key); }}
      />
      <ThemeSheet visible={open === 'theme'} onClose={close} />
      <ChoiceSheet
        visible={open === 'unit'} title="Unit" onClose={close}
        options={UNITS.map((key) => ({ key, label: UNIT_NAMES[key], testID: `unit-${key}` }))}
        value={unit} onChoose={(key) => { if (key !== unit) save(changeUnit(settings, key)); }}
      />
      <ChoiceSheet
        visible={open === 'goal'} title="Weekly goal" onClose={close}
        options={GOALS.map((key) => ({ key, label: goalText(Number(key)), testID: `goal-${key}` }))}
        value={String(weeklyGoal)} onChoose={(key) => { if (Number(key) !== weeklyGoal) save({ weeklyGoal: Number(key) }); }}
      />
      <ChoiceSheet
        visible={open === 'step'} title="Weight step" onClose={close}
        options={STEPS[unit].map((value, index) => ({ key: String(index), label: `${value} ${unit}`, testID: `step-${index}` }))}
        value={step < 0 ? null : String(step)}
        onChoose={(key) => { if (Number(key) !== step) save({ stepKg: toKg(STEPS[unit][Number(key)], unit) }); }}
      />
      <SetsSheet
        visible={open === 'sets'} min={setsMin} max={setsMax} onClose={close}
        onSave={(min, max) => save({ setsMin: min, setsMax: max })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xl },
});
