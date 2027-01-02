import { memo } from 'react';
import type { EmptySection, PartsSection, SectionKey } from '@/analytics/sections/types';
import { RowBars } from '@/components/charts/RowBars';
import { useReading } from '@/components/charts/useReading';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { AT_REST, sectionId, sectionName, useShown, type CardProps } from '@/components/progress/shared';

type Props = CardProps<PartsSection | EmptySection> & { id: SectionKey; rise?: boolean };

/** Ranges of reps, days of the week, groups of muscles: a row for each part. At rest the part with the most. */
export const PartsCard = memo(function PartsCard({ id, section, filterText, timeText, rise }: Props) {
  const ready = section.state === 'ready' ? section : null;
  const rows = ready?.rows ?? [];
  const reading = useReading(rows.map((r) => r.key));
  const shown = useShown(ready ?? AT_REST, rows, reading, timeText);
  const common = { title: sectionName(id), filter: filterText, testID: sectionId(id) };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  const chosen = rows.find((r) => r.key === reading.chosen);
  return (
    <AnalysisCard {...common} {...shown} seeWorkoutsOf={chosen?.name} note={section.note ?? undefined}>
      <RowBars rows={rows} chosen={reading.chosen} onPick={reading.onPick} rise={rise} testID={`${common.testID}-plot`} />
    </AnalysisCard>
  );
});
