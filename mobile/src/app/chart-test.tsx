import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { addDays } from '@/analytics/strength';
import { BarCard } from '@/components/charts/BarCard';
import { LineCard } from '@/components/charts/LineCard';
import { WeekRing } from '@/components/charts/WeekRing';
import { AppText, Screen } from '@/components/ui';
import { space } from '@/theme';

// Only for looking at the charts: steeldeck://chart-test. Removed in step 40.
const TODAY = '2027-01-02';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const COUNTS = [0, 1, 2, 30, 200];

const kg = (v: number) => `${Math.round(v * 10) / 10} kg`;

/** Always the same numbers, so that two screenshots can be compared. */
function points(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(TODAY, (i - count + 1) * 2);
    return {
      label: `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`,
      value: 60 + Math.round((i * 30) / Math.max(1, count) + 4 * Math.sin(i)) / 2,
    };
  });
}

const WEEKS = [2, 3, 0, 4, 3, 3, 1, 3, 3, 2, 3, 2].map((value, i, all) => ({
  label: points(1 + (all.length - 1 - i) * 7)[0].label, value, highlight: i === all.length - 1,
}));

export default function ChartTest() {
  return (
    <Screen scroll>
      <View style={styles.rings}>
        {[[0, 3], [2, 3], [5, 3], [1, 1], [4, 7]].map(([count, goal]) => (
          <Fragment key={`${count}-${goal}`}>
            <WeekRing count={count} goal={goal} testID={`ring-${count}-${goal}`} />
            <WeekRing count={count} goal={goal} size={40} />
          </Fragment>
        ))}
      </View>
      {COUNTS.map((count) => (
        <Fragment key={count}>
          <AppText variant="heading">{`${count} points`}</AppText>
          <LineCard testID={`line-${count}`} title="Bench press" points={points(count)} format={kg} />
          <BarCard testID={`bar-${count}`} title="Volume" bars={points(count)} format={kg} />
        </Fragment>
      ))}
      <AppText variant="heading">Special cases</AppText>
      <LineCard testID="line-equal" title="Estimated 1RM" info={{ label: 'About estimated 1RM', onPress: () => {} }} points={points(8).map((p) => ({ ...p, value: 80 }))} format={kg} />
      <LineCard testID="line-negative" title="Added weight" points={points(8).map((p, i) => ({ ...p, value: i * 4 - 20 }))} format={kg} />
      <BarCard testID="bar-weeks" title="Workouts per week" bars={WEEKS} format={String} line={3} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rings: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.m },
});
