import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDbQuery, write } from '@/appDb';
import { BackupSection } from '@/components/settings/BackupSection';
import { ChoiceRow } from '@/components/settings/ChoiceRow';
import { SetsFields } from '@/components/settings/SetsFields';
import { AppText, Screen } from '@/components/ui';
import { formatDuration, formatWeight, toKg, type Unit } from '@/format/format';
import { changeUnit, readSettings, saveSettings, stepIndex, STEPS, type Settings } from '@/settings';
import { space } from '@/theme';

const UNITS: Unit[] = ['kg', 'lb'];
const RESTS = [60, 90, 120, 180, 240];
const GOALS = [1, 2, 3, 4, 5, 6, 7];

const save = (change: Partial<Settings>) => write((env) => saveSettings(env.db, change));

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading">{title}</AppText>
      {hint ? <AppText variant="small" dim>{hint}</AppText> : null}
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const settings = useDbQuery(readSettings);
  const { unit, restDefault, weeklyGoal, stepKg, setsMin, setsMax } = settings;
  const step = stepIndex(stepKg, unit);
  return (
    <Screen scroll>
      <Section title="Unit">
        <ChoiceRow
          choices={UNITS.map((value) => ({
            label: value, spoken: value === 'kg' ? 'Kilograms' : 'Pounds', testID: `unit-${value}`,
            selected: value === unit, onPress: () => save(changeUnit(settings, value)),
          }))}
        />
      </Section>
      <Section title="Default rest" hint="Minutes, for exercises without their own rest">
        <ChoiceRow
          choices={RESTS.map((value) => ({
            label: formatDuration(value), spoken: `${value} seconds rest`, testID: `rest-${value}`,
            selected: value === restDefault, onPress: () => save({ restDefault: value }),
          }))}
        />
      </Section>
      <Section title="Weekly goal" hint="Workouts per week">
        <ChoiceRow
          choices={GOALS.map((value) => ({
            label: String(value), spoken: value === 1 ? '1 workout a week' : `${value} workouts a week`, testID: `goal-${value}`,
            selected: value === weeklyGoal, onPress: () => save({ weeklyGoal: value }),
          }))}
        />
      </Section>
      <Section title="Weight step" hint={step < 0 ? `Now ${formatWeight(stepKg, unit)}` : undefined}>
        <ChoiceRow
          choices={STEPS[unit].map((value, index) => ({
            label: `${value} ${unit}`, testID: `step-${index}`,
            selected: index === step, onPress: () => save({ stepKg: toKg(value, unit) }),
          }))}
        />
      </Section>
      <Section title="Sets per muscle and week">
        <SetsFields min={setsMin} max={setsMax} onSave={(min, max) => save({ setsMin: min, setsMax: max })} />
      </Section>
      <BackupSection />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s },
});
