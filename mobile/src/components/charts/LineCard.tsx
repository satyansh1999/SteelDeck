import { LineChart } from 'react-native-gifted-charts';
import { ChartFrame, PLOT_HEIGHT, TOP, type Info } from '@/components/charts/ChartFrame';
import { lineAxis, pointSlots } from '@/components/charts/scale';
import { useTheme } from '@/theme';

type Props = {
  title: string;
  points: { label: string; value: number }[];
  format: (v: number) => string;
  onPointPress?: (index: number) => void;
  /** A button after the title that explains it. */
  info?: Info;
  testID?: string;
};

/** Half of the largest dot, so that the first and the last are not cut off. */
const INSET = 6;
/** Closer together than this, dots would hide the line. */
const DOT_SPACING = 10;

export function LineCard({ title, points, format, onPointPress, info, testID }: Props) {
  const theme = useTheme();
  const axis = lineAxis(points.map((p) => p.value), format);
  const slotsFor = (width: number) => pointSlots(points.length, width, INSET);
  return (
    <ChartFrame
      title={title} items={points} format={format} axis={axis} slotsFor={slotsFor}
      onPress={onPointPress} info={info} testID={testID}
    >
      {({ width, axisWidth, ticks, selected }) => {
        const { first, spacing } = slotsFor(width);
        const dots = points.length === 1 || spacing >= DOT_SPACING;
        return (
          <LineChart
            // The library starts at 0, so it gets the values above the start of the axis.
            data={points.map((p, i) => ({
              value: p.value - axis.start,
              hideDataPoint: !dots && i !== (selected ?? points.length - 1),
              dataPointRadius: i === selected ? 5 : 3,
            }))}
            maxValue={axis.end - axis.start}
            noOfSections={axis.ticks.length - 1}
            yAxisLabelTexts={ticks}
            yAxisLabelWidth={axisWidth}
            yAxisTextStyle={{ color: theme.textDim, fontSize: 12 }}
            yAxisThickness={0}
            yAxisExtraHeight={TOP}
            height={PLOT_HEIGHT}
            width={width}
            initialSpacing={first}
            // The library ends its drawing at the middle of a single point, which would cut it in half.
            endSpacing={points.length === 1 ? INSET : 0}
            rulesLength={width}
            xAxisLength={width}
            spacing={spacing}
            xAxisLabelsHeight={0}
            xAxisColor={theme.border}
            rulesColor={theme.border}
            rulesType="solid"
            color={theme.accent}
            dataPointsColor={theme.accent}
            thickness={2}
            disableScroll
            isAnimated={false}
          />
        );
      }}
    </ChartFrame>
  );
}
