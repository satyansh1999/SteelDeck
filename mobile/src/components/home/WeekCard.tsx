import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WeekRing } from '@/components/charts/WeekRing';
import { AppText, Card } from '@/components/ui';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { fromKg, type Unit } from '@/format/format';
import { formatVolume } from '@/format/volume';
import type { ThisWeek } from '@/repo/thisWeek';
import { space } from '@/theme';

const WORDS: Record<Unit, string> = { kg: 'kilograms', lb: 'pounds' };

function detail({ count, goal, usualKg }: ThisWeek, unit: Unit): string {
  if (usualKg !== null) return `Usual week ${formatVolume(usualKg, unit)}`;
  return count >= goal ? 'Goal reached' : `${goal - count} more to reach your goal`;
}

/** "How is my week going?" The first thing on the first tab. */
export const WeekCard = memo(function WeekCard({ week, unit }: { week: ThisWeek; unit: Unit }) {
  // Without any weight, for example only planks, the sets say more than "0 kg".
  const onlySets = week.sets > 0 && week.volumeKg === 0;
  const sets = week.sets === 1 ? 'set' : 'sets';
  const volume = fromKg(week.volumeKg, unit);
  return (
    <Card>
      <View style={styles.row}>
        <WeekRing testID="week-ring" count={week.count} goal={week.goal} />
        <View style={styles.texts}>
          <AppText variant="small" dim>This week</AppText>
          <RollingNumber
            testID="week-number"
            value={onlySets ? week.sets : volume}
            unit={onlySets ? sets : unit}
            spoken={onlySets ? `${week.sets} ${sets}` : `${Math.round(volume).toLocaleString('en')} ${WORDS[unit]} lifted`}
          />
          <AppText variant="small" dim>{detail(week, unit)}</AppText>
        </View>
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  texts: { flex: 1 },
});
