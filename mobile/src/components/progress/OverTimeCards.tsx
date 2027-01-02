import { memo, type ReactNode } from 'react';
import { axisText } from '@/analytics/sections/texts';
import type { EmptySection, Range, Reading, SectionKey, SectionPoint, VolumeSection, WorkoutsSection } from '@/analytics/sections/types';
import { TimeBars } from '@/components/charts/TimeBars';
import { useReading } from '@/components/charts/useReading';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { AT_REST, chartTitle, noteWith, sectionId, sectionName, useShown, type CardProps, type Kind } from '@/components/progress/shared';

/** What the sections with a bar for each week or month can have. */
type Bars = EmptySection | (Reading & {
  state: 'ready'; points: SectionPoint[]; average: number | null;
  goal?: number | null; note?: string | null; range?: Range | null;
});

type Props = CardProps<Bars> & { id: SectionKey; kind: Kind; head?: ReactNode; chartName?: string };

/** The choice lives here, also while the section is empty, so a drag draws only this card again. */
export function OverTimeCard({ id, section, kind, filterText, timeText, head, chartName = sectionName(id) }: Props) {
  const ready = section.state === 'ready' ? section : null;
  const points = ready?.points ?? [];
  const reading = useReading(points.map((p) => p.key));
  const shown = useShown(ready ?? AT_REST, points, reading, timeText);
  const common = { title: sectionName(id), filter: filterText, head, testID: sectionId(id) };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  return (
    <AnalysisCard {...common} {...shown} note={noteWith(section.note, section.range)}>
      <TimeBars
        title={chartTitle(chartName, points.length, kind)}
        points={points}
        format={(value) => axisText(value)}
        reading={reading}
        average={section.average ?? undefined}
        goal={section.goal ?? undefined}
        range={section.range ?? undefined}
        testID={sectionId(id)}
      />
    </AnalysisCard>
  );
}

export const WorkoutsCard = memo(function WorkoutsCard(props: CardProps<WorkoutsSection | EmptySection> & { kind: Kind }) {
  return <OverTimeCard id="workouts" {...props} />;
});

export const VolumeCard = memo(function VolumeCard(props: CardProps<VolumeSection | EmptySection> & { kind: Kind }) {
  return <OverTimeCard id="volume" {...props} />;
});
