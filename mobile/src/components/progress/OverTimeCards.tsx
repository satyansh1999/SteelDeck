import { memo, type ReactNode } from 'react';
import { axisText } from '@/analytics/sections/texts';
import type { EmptySection, LengthSection, Range, Reading, SectionKey, SectionPoint, SetsSection, VolumeSection, WorkoutsSection } from '@/analytics/sections/types';
import { TimeBars } from '@/components/charts/TimeBars';
import { useReading } from '@/components/charts/useReading';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { AT_REST, chartTitle, noteWith, sectionId, sectionName, useShown, type CardProps, type Kind } from '@/components/progress/shared';

/** What the sections with a bar for each week or month can have. */
type Bars = EmptySection | (Reading & {
  state: 'ready'; points: SectionPoint[]; average: number | null;
  goal?: number | null; note?: string | null; range?: Range | null;
});

type Common = { kind: Kind; rise?: boolean };
type Props = CardProps<Bars> & Common & {
  id: SectionKey; head?: ReactNode; chartName?: string;
  /** Of a number at the axis. */
  format?: (value: number) => string;
};

const plain = (value: number) => axisText(value);

/** The choice lives here, also while the section is empty, so a drag draws only this card again. */
export function OverTimeCard({ id, section, kind, filterText, timeText, head, chartName = sectionName(id), format = plain, rise }: Props) {
  const ready = section.state === 'ready' ? section : null;
  const points = ready?.points ?? [];
  // A gap can't be read, as in the line of Strength.
  const readable = points.filter((p) => p.value !== null);
  const reading = useReading(readable.map((p) => p.key));
  const shown = useShown(ready ?? AT_REST, readable, reading, timeText);
  const common = { title: sectionName(id), filter: filterText, head, testID: sectionId(id) };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  return (
    <AnalysisCard {...common} {...shown} note={noteWith(section.note, section.range)}>
      <TimeBars
        title={chartTitle(chartName, points.length, kind)}
        points={points}
        format={format}
        reading={reading}
        average={section.average ?? undefined}
        goal={section.goal ?? undefined}
        range={section.range ?? undefined}
        rise={rise}
        testID={sectionId(id)}
      />
    </AnalysisCard>
  );
}

export const WorkoutsCard = memo(function WorkoutsCard(props: CardProps<WorkoutsSection | EmptySection> & Common) {
  return <OverTimeCard id="workouts" {...props} />;
});

export const VolumeCard = memo(function VolumeCard(props: CardProps<VolumeSection | EmptySection> & Common) {
  return <OverTimeCard id="volume" {...props} />;
});

export const SetsCard = memo(function SetsCard(props: CardProps<SetsSection | EmptySection> & Common) {
  return <OverTimeCard id="sets" {...props} />;
});

const minutes = (value: number) => `${axisText(value)} min`;

export const LengthCard = memo(function LengthCard(props: CardProps<LengthSection | EmptySection> & Common) {
  return <OverTimeCard id="length" format={minutes} {...props} />;
});
