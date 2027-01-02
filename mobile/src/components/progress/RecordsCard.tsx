import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { RECORDS_AT_FIRST, type EmptySection, type RecordsSection } from '@/analytics/sections/types';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { ShortList } from '@/components/progress/ShortList';
import { sectionId, sectionName, type CardProps } from '@/components/progress/shared';
import { useShowAll } from '@/components/progress/useShowAll';
import { AppText, Tap } from '@/components/ui';
import { useOpen } from '@/hooks/useOpen';
import { space, useTheme } from '@/theme';

const ID = sectionId('records');

/** The newest records. A tap opens the workout. */
export const RecordsCard = memo(function RecordsCard({ section, filterText, timeText }: CardProps<RecordsSection | EmptySection>) {
  const theme = useTheme();
  const open = useOpen();
  const { all, showAll, firstNew } = useShowAll();
  const common = { title: sectionName('records'), filter: filterText, testID: ID };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  return (
    <AnalysisCard
      {...common}
      number={section.number}
      detail={timeText}
      more={section.more && !all ? { label: section.more, onPress: showAll } : undefined}
    >
      <ShortList rows={section.rows} atFirst={RECORDS_AT_FIRST} all={all} firstNew={firstNew}>
        {({ key, workoutId, name, text, day, spoken }, ref) => (
          <Tap
            ref={ref}
            testID={`${ID}-${key}`}
            scale={0.98}
            onPress={() => open({ pathname: '/workout/[id]', params: { id: workoutId } })}
            accessibilityRole="button"
            accessibilityLabel={spoken}
            accessibilityHint="Opens the workout"
            style={styles.row}
          >
            <View style={styles.texts}>
              <AppText>{name}</AppText>
              <AppText variant="small" dim>{`${text} · ${day}`}</AppText>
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
  texts: { flex: 1, gap: 2 },
});
