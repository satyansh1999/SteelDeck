import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useTheme } from '@/theme';

function tabIcon(name: ComponentProps<typeof Ionicons>['name']) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
  };
}

const icons = {
  workout: tabIcon('barbell'),
  history: tabIcon('time'),
  progress: tabIcon('stats-chart'),
  exercises: tabIcon('list'),
  settings: tabIcon('settings'),
};

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textDim,
        tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Workout', tabBarIcon: icons.workout }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icons.history }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icons.progress }} />
      <Tabs.Screen name="exercises" options={{ title: 'Exercises', tabBarIcon: icons.exercises }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icons.settings }} />
    </Tabs>
  );
}
