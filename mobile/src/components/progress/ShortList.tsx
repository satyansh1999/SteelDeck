import { Fragment, type ReactNode, type Ref } from 'react';
import { View, type HostInstance } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig } from 'react-native-reanimated';
import { APPEAR_MS } from '@/motion';

const APPEAR = FadeIn.duration(APPEAR_MS);

type Props<Row> = {
  rows: readonly Row[];
  /** How many are there before "Show all". */
  atFirst: number;
  all: boolean;
  firstNew: Ref<HostInstance>;
  /** ref: only for the first new row, to move the focus there. */
  children: (row: Row, ref?: Ref<HostInstance>) => ReactNode;
};

/** The first rows, and after "Show all" the others, which fade in together: one movement, however many there are. */
export function ShortList<Row extends { key: string }>({ rows, atFirst, all, firstNew, children }: Props<Row>) {
  const more = all ? rows.slice(atFirst) : [];
  return (
    <LayoutAnimationConfig skipEntering>
      <View>
        {rows.slice(0, atFirst).map((row) => <Fragment key={row.key}>{children(row)}</Fragment>)}
        {more.length > 0 ? (
          <Animated.View entering={APPEAR}>
            {more.map((row, i) => <Fragment key={row.key}>{children(row, i === 0 ? firstNew : undefined)}</Fragment>)}
          </Animated.View>
        ) : null}
      </View>
    </LayoutAnimationConfig>
  );
}
