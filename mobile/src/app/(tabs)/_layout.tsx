import { Tabs } from 'expo-router';
import { Platform, StyleSheet, Text } from 'react-native';
import { useDbQuery } from '@/appDb';
import { PILL, TabIcon } from '@/components/TabIcon';
import { SettingsGear, type IconName } from '@/components/ui';
import { TAB_TEXT_SCALE, useTabBarHeight } from '@/hooks/useTabBarHeight';
import { activeWorkoutId } from '@/repo/workoutRepo';
import { useTheme } from '@/theme';

const TABS: { name: string; title: string; icon: IconName; outline: IconName }[] = [
  { name: 'index', title: 'Workout', icon: 'barbell', outline: 'barbell-outline' },
  { name: 'history', title: 'History', icon: 'time', outline: 'time-outline' },
  { name: 'progress', title: 'Progress', icon: 'stats-chart', outline: 'stats-chart-outline' },
  { name: 'exercises', title: 'Exercises', icon: 'list', outline: 'list-outline' },
];

function TabLabel({ focused, title }: { focused: boolean; title: string }) {
  const theme = useTheme();
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={TAB_TEXT_SCALE}
      style={[styles.label, { color: focused ? theme.text : theme.textDim }, focused && styles.chosen]}
    >
      {title}
    </Text>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  const height = useTabBarHeight();
  const training = useDbQuery(activeWorkoutId) !== null;
  return (
    <Tabs
      screenOptions={{
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: styles.title,
        // A screen with more buttons sets its own headerRight, with the gear as the last one.
        headerRight: () => <SettingsGear />,
        tabBarStyle: { height, backgroundColor: theme.background, borderTopWidth: 0, elevation: 0 },
        tabBarItemStyle: styles.item,
        tabBarIconStyle: PILL,
        tabBarLabelPosition: 'below-icon',
      }}
    >
      {TABS.map(({ name, title, icon, outline }, i) => {
        const dot = training && name === 'index';
        const spoken = dot ? `${title}, a workout is open` : title;
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused }) => <TabIcon icon={focused ? icon : outline} filled={focused} dot={dot} />,
              tabBarLabel: ({ focused }) => <TabLabel focused={focused} title={title} />,
              // On iOS a tab is a button for the screen reader, so the rest is said in words.
              tabBarAccessibilityLabel: Platform.OS === 'ios' ? `${spoken}, tab, ${i + 1} of ${TABS.length}` : spoken,
            }}
          />
        );
      })}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '600' },
  item: { paddingTop: 4 },
  label: { fontSize: 12, marginTop: 3 },
  chosen: { fontWeight: '700' },
});
