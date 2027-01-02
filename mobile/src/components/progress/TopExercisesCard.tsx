import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { TOP_AT_FIRST, type EmptySection, type TopExercisesSection } from '@/analytics/sections/types';
import { RowBar } from '@/components/charts/RowBar';
import { useRise } from '@/components/charts/useRise';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { ShortList } from '@/components/progress/ShortList';
import { sectionId, sectionName, useSeeWorkouts, type CardProps } from '@/components/progress/shared';
import { useShowAll } from '@/components/progress/useShowAll';
import { AppText, Tap } from '@/components/ui';
import { useOpen } from '@/hooks/useOpen';
import { space, useTheme } from '@/theme';

type Props = CardProps<TopExercisesSection | EmptySection> & { rise?: boolean };

const ID = sectionId('top_exercises');
const BAR_ROW = 20;

/** The exercises with the most sets. A tap opens the exercise; names can be long, so the bar is below. */
export const TopExercisesCard = memo(function TopExercisesCard({ section, filterText, rise = false }: Props) {
  const theme = useTheme();
  const open = useOpen();
  const see = useSeeWorkouts();
  const { all, showAll, firstNew } = useShowAll();
  const rising = useRise(rise);
  const common = { title: sectionName('top_exercises'), filter: filterText, testID: ID };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  const { rows, more, number, detail, see: target } = section;
  return (
    <AnalysisCard
      {...common}
      number={number}
      detail={detail ?? undefined}
      onSeeWorkouts={target ? () => see(target) : undefined}
      seeWorkoutsOf={detail ?? undefined}
      more={more && !all ? { label: more, onPress: showAll } : undefined}
    >
      <ShortList rows={rows} atFirst={TOP_AT_FIRST} all={all} firstNew={firstNew}>
        {({ key, name, value, text, spoken }, ref) => (
          <Tap
            ref={ref}
            testID={`${ID}-${key}`}
            scale={0.98}
            onPress={() => open({ pathname: '/exercise/[id]', params: { id: key } })}
            accessibilityRole="button"
            accessibilityLabel={spoken}
            accessibilityHint="Opens the exercise"
            style={styles.row}
          >
            <View style={styles.content}>
              <View style={styles.texts}>
                <AppText style={styles.name}>{name}</AppText>
                <AppText style={styles.value}>{text}</AppText>
              </View>
              <RowBar value={value} most={rows[0].value} height={BAR_ROW} rise={rising} />
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.textDim} />
          </Tap>
        )}
      </ShortList>
    </AnalysisCard>
  );
});

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: space.s },
  content: { flex: 1, gap: space.xs },
  texts: { flexDirection: 'row', alignItems: 'baseline', gap: space.s },
  name: { flex: 1 },
  value: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
