import { Circle, G, Line, Path } from 'react-native-svg';
import { linePath } from '@/components/charts/marks';
import { GROUND, ReadArea, type Point } from '@/components/charts/ReadArea';
import { lineAxis, pointSlots } from '@/components/charts/scale';
import type { Reading } from '@/components/charts/useReading';
import { useTheme } from '@/theme';

type Props = { title: string; points: readonly Point[]; format: (v: number) => string; reading: Reading; testID: string };

/** Half of the largest dot with its ring, so that the first and the last are not cut off. */
const INSET = 8;
/** Closer together than this, dots would hide the line. */
const DOT_SPACING = 10;

/** One line over weeks or months. It does not start at 0, or small progress could not be seen. */
export function TimeLine({ title, points, format, reading, testID }: Props) {
  const theme = useTheme();
  const axis = lineAxis(points.flatMap((p) => (p.value === null ? [] : [p.value])), format);
  return (
    <ReadArea
      title={title} points={points} axis={axis} format={format} reading={reading} testID={testID}
      slotsFor={(width) => pointSlots(points.length, width, INSET)}
    >
      {({ slots, y, at }) => {
        const places = points.flatMap(({ key, value, running }, i) =>
          (value === null ? [] : [{ i, key, running, x: slots.first + i * slots.spacing, y: y(value) }]));
        const read = places.find((p) => p.i === at);
        return (
          <>
            {read ? <Line x1={read.x} x2={read.x} y1={0} y2={GROUND} stroke={theme.textDim} strokeWidth={1} /> : null}
            <Path d={linePath(places)} stroke={theme.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            {places.map((p) => {
              // Hollow: it is not over yet.
              if (p.running) return <Circle key={p.key} cx={p.x} cy={p.y} r={3.5} fill={theme.card} stroke={theme.accent} strokeWidth={2} />;
              if (slots.spacing < DOT_SPACING && places.length > 1) return null;
              return <Circle key={p.key} cx={p.x} cy={p.y} r={3} fill={theme.accent} />;
            })}
            {read ? (
              <G>
                <Circle cx={read.x} cy={read.y} r={8} fill={theme.card} />
                <Circle cx={read.x} cy={read.y} r={6} fill={theme.accent} />
              </G>
            ) : null}
          </>
        );
      }}
    </ReadArea>
  );
}
