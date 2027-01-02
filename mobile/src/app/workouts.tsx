import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { env } from '@/appDb';
import { readFilterParams, type FilterParams } from '@/components/filter/routeFilter';
import { HistoryList } from '@/components/HistoryList';
import { Screen } from '@/components/ui';
import { filterOptions } from '@/repo/filterRepo';

/** What is behind a number in Progress. It has its own filter: the one of the tab History stays as it is. */
export default function WorkoutsScreen() {
  const params = useLocalSearchParams<FilterParams>();
  const [filter, setFilter] = useState(() => readFilterParams(params, filterOptions(env.db)));
  const [search, setSearch] = useState('');
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Workouts' }} />
      <HistoryList filter={filter} onFilter={setFilter} search={search} onSearch={setSearch} />
    </Screen>
  );
}
