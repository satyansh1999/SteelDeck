import { useWindowDimensions } from 'react-native';
import { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { barPath } from '@/components/charts/marks';
import { GROUND, LABEL_SIZE, ReadArea, type Point } from '@/components/charts/ReadArea';
import { barAxis, barSlots } from '@/components/charts/scale';
import type { Reading } from '@/components/charts/useReading';
import { useTheme } from '@/theme';

type Props = {
  title: string;
  points: readonly Point[];
  format: (v: number) => string;
  reading: Reading;
  /** A dashed line. */
  average?: number;
  /** A line with its number. */
  goal?: number;
  /** A band behind the bars. */
  range?: { min: number; max: number };
  testID: string;
};

const MAX_BAR = 32;
const CORNER = 4;
/** A very small value is still not nothing. */
const LOWEST = 2;
export const PALE = 0.45;
const ASIDE = 0.4;

/** One bar for each week or month, always from 0. */
export function TimeBars({ title, points, format, reading, average, goal, range, testID }: Props) {
  const theme = useTheme();
  const fontScale = Math.min(useWindowDimensions().fontScale, 1.3);
  const most = Math.max(goal ?? 0, range?.max ?? 0);
  const axis = barAxis(points.map((p) => p.value ?? 0), most > 0 ? most : undefined, format);
  return (
    <ReadArea
      title={title} points={points} axis={axis} format={format} reading={reading} testID={testID}
      slotsFor={(width) => barSlots(points.length, width)}
    >
      {({ width, slots, y, at }) => {
        const bar = Math.min(MAX_BAR, slots.spacing * 0.7);
        return (
          <>
            {range ? (
              <>
                <Rect x={0} y={y(range.max)} width={width} height={y(range.min) - y(range.max)} fill={theme.accentSoft} />
                {[range.min, range.max].map((edge) => (
                  <Line key={edge} x1={0} x2={width} y1={y(edge)} y2={y(edge)} stroke={theme.outline} strokeWidth={1} />
                ))}
              </>
            ) : null}
            {points.map(({ key, value, running }, i) => {
              if (!value) return null;
              const top = Math.min(y(value), GROUND - LOWEST);
              // The edge of the running bar lies inside, so that it is as wide as the others.
              const inset = running ? 0.5 : 0;
              return (
                <Path
                  key={key}
                  d={barPath(slots.first + i * slots.spacing - bar / 2 + inset, top + inset, bar - 2 * inset, GROUND - top - inset, CORNER)}
                  fill={theme.accent}
                  fillOpacity={running ? PALE : 1}
                  stroke={running ? theme.accent : undefined}
                  strokeWidth={running ? 1 : 0}
                  opacity={at === null || at === i ? 1 : ASIDE}
                />
              );
            })}
            {average !== undefined ? (
              <Line
                x1={0} x2={width} y1={y(average)} y2={y(average)}
                stroke={theme.textDim} strokeWidth={1.5} strokeDasharray={[6, 4]}
              />
            ) : null}
            {goal !== undefined ? <Goal goal={goal} y={y(goal)} width={width} size={LABEL_SIZE * fontScale} /> : null}
          </>
        );
      }}
    </ReadArea>
  );
}

function Goal({ goal, y, width, size }: { goal: number; y: number; width: number; size: number }) {
  const theme = useTheme();
  const text = `Goal ${goal}`;
  const height = size + 4;
  // Above the line; at the very top of the chart there is only room below it.
  const top = y - height - 2 >= 0 ? y - height - 2 : y + 2;
  const wide = text.length * size * 0.6 + 4;
  return (
    <G>
      <Line x1={0} x2={width} y1={y} y2={y} stroke={theme.ember} strokeWidth={1.5} />
      {/* On a bar the gray text could not be read. */}
      <Rect x={width - wide} y={top} width={wide} height={height} rx={4} fill={theme.card} />
      <SvgText x={width - 2} y={top + size} fontSize={size} fill={theme.textDim} textAnchor="end">{text}</SvgText>
    </G>
  );
}
