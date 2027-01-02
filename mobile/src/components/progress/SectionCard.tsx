import { memo } from 'react';
import type { Analysis, SectionKey } from '@/analytics/sections/types';
import { useRise } from '@/components/charts/useRise';
import { ChangesCard, MusclesCard } from '@/components/progress/MuscleCards';
import { MuscleTimeCard } from '@/components/progress/MuscleTimeCard';
import { LengthCard, SetsCard, VolumeCard, WorkoutsCard } from '@/components/progress/OverTimeCards';
import { PartsCard } from '@/components/progress/PartsCard';
import { RecordsCard } from '@/components/progress/RecordsCard';
import { StrengthCard } from '@/components/progress/StrengthCard';
import { TopExercisesCard } from '@/components/progress/TopExercisesCard';

type Props = {
  id: SectionKey;
  analysis: Extract<Analysis, { state: 'ready' }>;
  filterText: string;
  onExercise: (id: string) => void;
  onMuscle: (muscle: string) => void;
  /** The bars grow from 0 once, when the card is drawn for the first time. */
  rise?: boolean;
};

/** The card of any section, so that the tab only needs the keys and their order. */
export const SectionCard = memo(function SectionCard({ id, analysis, filterText, onExercise, onMuscle, rise = false }: Props) {
  // Not again when a filter emptied the card and it comes back.
  const rising = useRise(rise);
  const { sections, kind, timeText } = analysis;
  const common = { filterText, timeText };
  const bars = { kind, rise: rising, ...common };
  switch (id) {
    case 'workouts': return <WorkoutsCard section={sections.workouts} {...bars} />;
    case 'volume': return <VolumeCard section={sections.volume} {...bars} />;
    case 'strength': return <StrengthCard section={sections.strength} kind={kind} onExercise={onExercise} {...common} />;
    case 'records': return <RecordsCard section={sections.records} {...common} />;
    case 'muscles': return <MusclesCard section={sections.muscles} rise={rising} {...common} />;
    case 'muscle_time': return <MuscleTimeCard section={sections.muscle_time} onMuscle={onMuscle} {...bars} />;
    case 'changes': return <ChangesCard section={sections.changes} filterText={filterText} />;
    case 'rep_ranges':
    case 'weekdays':
    case 'balance': return <PartsCard id={id} section={sections[id]} rise={rising} {...common} />;
    case 'top_exercises': return <TopExercisesCard section={sections.top_exercises} rise={rising} {...common} />;
    case 'sets': return <SetsCard section={sections.sets} {...bars} />;
    case 'length': return <LengthCard section={sections.length} {...bars} />;
  }
});
