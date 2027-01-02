import { BarChart } from 'react-native-gifted-charts';
import { ChartFrame, PLOT_HEIGHT, TOP } from '@/components/charts/ChartFrame';
import { barAxis, barSlots } from '@/components/charts/scale';
import { useTheme } from '@/theme';

type Props = {
  title: string;
  bars: { label: string; value: number; highlight?: boolean }[];
  format: (v: number) => string;
  /** A dashed line, for example the weekly goal. */
  line?: number;
  testID?: string;
};

const MAX_BAR = 32;
/** In narrower columns gaps would only blur the bars. */
const MIN_COLUMN = 4;

export function BarCard({ title, bars, format, line, testID }: Props) {
  const theme = useTheme();
  const axis = barAxis(bars.map((b) => b.value), line, format);
  const slotsFor = (width: number) => barSlots(bars.length, width);
  const someHighlight = bars.some((b) => b.highlight);
  return (
    <ChartFrame title={title} items={bars} format={format} axis={axis} slotsFor={slotsFor} testID={testID}>
      {({ width, axisWidth, ticks, selected }) => {
        const slot = slotsFor(width).spacing;
        const barWidth = slot < MIN_COLUMN ? slot : Math.min(MAX_BAR, slot * 0.7);
        const strong = (i: number) => (selected !== null ? i === selected : !someHighlight || bars[i].highlight === true);
        return (
          <BarChart
            data={bars.map((b, i) => ({ value: b.value, frontColor: strong(i) ? theme.accent : theme.outline }))}
            barWidth={barWidth}
            spacing={slot - barWidth}
            initialSpacing={(slot - barWidth) / 2}
            endSpacing={0}
            barBorderTopLeftRadius={Math.min(3, barWidth / 2)}
            barBorderTopRightRadius={Math.min(3, barWidth / 2)}
            maxValue={axis.end}
            noOfSections={axis.ticks.length - 1}
            yAxisLabelTexts={ticks}
            yAxisLabelWidth={axisWidth}
            yAxisTextStyle={{ color: theme.textDim, fontSize: 12 }}
            yAxisThickness={0}
            yAxisExtraHeight={TOP}
            height={PLOT_HEIGHT}
            width={width}
            xAxisLabelsHeight={0}
            xAxisColor={theme.border}
            rulesColor={theme.border}
            rulesType="solid"
            showReferenceLine1={line !== undefined}
            referenceLine1Position={line ?? 0}
            referenceLine1Config={{ color: theme.textDim, type: 'dashed', dashWidth: 6, dashGap: 4, thickness: 1.5, width }}
            disablePress
            disableScroll
            isAnimated={false}
          />
        );
      }}
    </ChartFrame>
  );
}
