import { memo } from 'react';
import type { ChangesSection, EmptySection, MusclesSection } from '@/analytics/sections/types';
import { ChangeRows } from '@/components/charts/ChangeRows';
import { RowBars } from '@/components/charts/RowBars';
import { useReading } from '@/components/charts/useReading';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { AT_REST, noteWith, sectionId, sectionName, useSeeWorkouts, useShown, type CardProps } from '@/components/progress/shared';

/** Sets a week for each muscle. Only a chosen one opens its workouts. */
export const MusclesCard = memo(function MusclesCard({ section, filterText, timeText, rise }: CardProps<MusclesSection | EmptySection> & { rise?: boolean }) {
  const ready = section.state === 'ready' ? section : null;
  const rows = ready?.rows ?? [];
  const reading = useReading(rows.map((r) => r.key));
  const shown = useShown(ready ?? AT_REST, rows, reading, timeText);
  const common = { title: sectionName('muscles'), filter: filterText, testID: sectionId('muscles') };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  const chosen = rows.find((r) => r.key === reading.chosen);
  return (
    <AnalysisCard {...common} {...shown} seeWorkoutsOf={chosen?.name} note={noteWith(section.note, section.range)}>
      <RowBars
        rows={rows}
        range={section.range ?? undefined}
        chosen={reading.chosen}
        onPick={reading.onPick}
        rise={rise}
        testID={`${common.testID}-plot`}
      />
    </AnalysisCard>
  );
});

/** It has a time of its own and nothing to choose: a row opens its workouts. */
export const ChangesCard = memo(function ChangesCard({ section, filterText }: Omit<CardProps<ChangesSection>, 'timeText'>) {
  const see = useSeeWorkouts();
  const common = { title: sectionName('changes'), filter: filterText, testID: sectionId('changes') };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  const press = (key: string) => {
    const row = section.rows.find((r) => r.key === key);
    if (row) see(row.see);
  };
  return (
    <AnalysisCard {...common} detail={section.subtitle}>
      <ChangeRows rows={section.rows} onPress={press} testID={`${common.testID}-plot`} />
    </AnalysisCard>
  );
});
