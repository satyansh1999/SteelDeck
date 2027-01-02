import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { axisText, textOf } from '@/analytics/sections/texts';
import type { EmptySection, StrengthRow, StrengthSection } from '@/analytics/sections/types';
import { RowGround } from '@/components/charts/RowGround';
import { TimeLine } from '@/components/charts/TimeLine';
import { useReading } from '@/components/charts/useReading';
import { AnalysisCard } from '@/components/progress/AnalysisCard';
import { AT_REST, chartTitle, sectionId, sectionName, useShown, type CardProps, type Kind } from '@/components/progress/shared';
import { AppText, Tap } from '@/components/ui';
import { useOpen } from '@/hooks/useOpen';
import { space, useTheme } from '@/theme';

type Props = CardProps<StrengthSection | EmptySection> & { kind: Kind; onExercise: (id: string) => void };

const ID = sectionId('strength');

/** The line of one exercise. The names below it draw another one: different exercises have no common scale. */
export const StrengthCard = memo(function StrengthCard({ section, kind, filterText, timeText, onExercise }: Props) {
  const open = useOpen();
  const drawn = section.state === 'ready' ? section.rows.find((r) => r.key === section.drawn) : undefined;
  // A gap can't be read. A choice that falls into one comes back with another exercise.
  const points = drawn?.line ? drawn.points.filter((p) => p.value !== null) : [];
  const reading = useReading(points.map((p) => p.key));
  const rest = drawn ? { number: drawn.number ?? AT_REST.number, detail: drawn.detail, see: drawn.see } : AT_REST;
  const shown = useShown(rest, points, reading, `${drawn?.name ?? ''}, ${timeText}`);
  const common = { title: sectionName('strength'), filter: filterText, testID: ID };
  if (section.state === 'empty') return <AnalysisCard {...common} empty={section.text} />;
  if (!drawn) return null;
  return (
    <AnalysisCard
      {...common}
      {...shown}
      number={drawn.number ? shown.number : undefined}
      more={{ label: 'Open exercise', onPress: () => open({ pathname: '/exercise/[id]', params: { id: drawn.key } }) }}
    >
      {drawn.line ? (
        <TimeLine
          title={chartTitle(drawn.name, drawn.points.length, kind)}
          points={drawn.points}
          format={(value) => axisText(value, drawn.measure)}
          reading={reading}
          testID={ID}
        />
      ) : null}
      <View accessibilityRole="radiogroup" style={drawn.line ? styles.list : null}>
        {section.rows.map((row) => <Name key={row.key} row={row} drawn={row === drawn} onPress={() => onExercise(row.key)} />)}
      </View>
    </AnalysisCard>
  );
});

function Name({ row, drawn, onPress }: { row: StrengthRow; drawn: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Tap
      testID={`${ID}-${row.key}`}
      scale={0.98}
      onPress={() => { if (!drawn) onPress(); }}
      accessibilityRole="radio"
      accessibilityLabel={row.spoken}
      accessibilityState={{ checked: drawn }}
      style={styles.row}
    >
      <RowGround shown={drawn} />
      <View style={styles.texts}>
        <AppText style={drawn && styles.chosen}>{row.name}</AppText>
        {/* On the ground of a chosen row only `text` can be read. */}
        <AppText variant="small" dim={!drawn}>{[row.number && textOf(row.number), row.detail].filter(Boolean).join(' · ')}</AppText>
      </View>
      {drawn ? <Ionicons name="checkmark" size={20} color={theme.text} /> : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: space.m },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: space.s },
  texts: { flex: 1, gap: 2 },
  chosen: { fontWeight: '600' },
});
