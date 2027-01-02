import { createContext, useCallback, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture, type PanGestureActiveEvent, type PanGestureConfig } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { PADDING, sameKeys } from '@/components/ui/dragPlaces';
import { useDrag, type Hand } from '@/components/ui/useDrag';
import { CHANGE_MS, GLIDE, LIFT_SCALE, PRESS_MS } from '@/motion';

/** drags: has a DragHandle in it. All of these lie next to each other, and stay among themselves. */
export interface DragItem { key: string; drags: boolean; node: ReactNode }

export interface DragListRef {
  toTop: () => void;
  /** For an item that gets another place or height just now: the page scrolls just so far that it is in view. */
  keepInView: (key: string) => void;
}

type Props = {
  /** Few enough to be drawn all at once. */
  items: readonly DragItem[];
  /** Called once, at the end of a drag that has changed something. to: the new place among those that can be dragged. */
  onDrop: (key: string, to: number) => void;
  ref?: Ref<DragListRef>;
  testID?: string;
};

/**
 * A page with a list in which some items can be dragged by a handle. Each item lies at a place that is calculated from
 * the order and the heights, so drawing the new order after a drop moves nothing, and every change glides.
 */
export function DragList({ items, onDrop, ref, testID }: Props) {
  const still = useReducedMotion();
  const latest = useRef({ items, onDrop });
  const heights = useRef(new Map<string, number>());
  const [drops, setDrops] = useState(0);

  const dropped = useCallback((key: string, order: readonly string[], began: readonly string[]) => {
    const now = latest.current;
    try {
      // Else the list has changed since, for example by a backup, and the finger has moved an item of the old one.
      if (sameKeys(began, now.items.map((item) => item.key))) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        now.onDrop(key, order.indexOf(key) - now.items.findIndex((item) => item.drags));
      }
    } finally {
      // Whatever came of it: the screen shows the order of `items`.
      setDrops((n) => n + 1);
    }
  }, []);
  const { hand, scroller, page, shape, places, dragging, keepInView } = useDrag(dropped);

  /** Tells the UI thread what there is, as soon as all heights are known. */
  const send = useCallback(() => {
    const now = latest.current.items;
    const sizes: Record<string, number> = {};
    for (const { key } of now) {
      const height = heights.current.get(key);
      if (height === undefined) return;
      sizes[key] = height;
    }
    const first = now.findIndex((item) => item.drags);
    shape.value = {
      keys: now.map((item) => item.key), heights: sizes,
      first: Math.max(0, first), count: now.filter((item) => item.drags).length,
    };
  }, [shape]);
  const onHeight = useCallback((key: string, height: number) => {
    if (heights.current.get(key) === height) return;
    heights.current.set(key, height);
    send();
  }, [send]);

  useLayoutEffect(() => { latest.current = { items, onDrop }; });
  const order = items.map((item) => (item.drags ? `+${item.key}` : item.key)).join(' ');
  useEffect(send, [send, order, drops]);

  useImperativeHandle(ref, () => ({
    toTop: () => scroller.current?.scrollTo({ y: 0, animated: !still }),
    keepInView,
  }), [scroller, still, keepInView]);

  const size = useAnimatedStyle(() => ({ height: places.value?.height ?? 0 }));
  return (
    <Animated.ScrollView
      ref={scroller}
      testID={testID}
      scrollEnabled={!dragging}
      onLayout={(event) => { page.value = event.nativeEvent.layout.height; }}
      contentContainerStyle={styles.page}
    >
      <Animated.View style={size}>
        {items.map(({ key, drags, node }) => <Item key={key} id={key} drags={drags} hand={hand} onHeight={onHeight}>{node}</Item>)}
      </Animated.View>
    </Animated.ScrollView>
  );
}

interface ItemContext { id: string; y: SharedValue<number>; /** 0 to 1 */ lifted: SharedValue<number>; hand: Hand }
const Context = createContext<ItemContext | null>(null);

function useItem(): ItemContext {
  const item = useContext(Context);
  if (item === null) throw new Error('Only in an item of a DragList');
  return item;
}

/** How far the item around it is lifted, 0 to 1, to draw its edge and shadow. */
export const useLifted = (): SharedValue<number> => useItem().lifted;

type ItemProps = { id: string; drags: boolean; hand: Hand; onHeight: (key: string, height: number) => void; children: ReactNode };

function Item({ id, drags, hand, onHeight, children }: ItemProps) {
  const still = useReducedMotion();
  const { places, held, handY } = hand;
  const y = useSharedValue(0);
  const placed = useSharedValue(false);
  const lifted = useSharedValue(0);
  /** Above the others until it has arrived. */
  const front = useSharedValue(0);

  // From one list to the other it passes the others.
  const dragged = useRef(drags);
  useEffect(() => {
    if (dragged.current !== drags) front.value = 1;
    dragged.current = drags;
  }, [drags, front]);

  useAnimatedReaction(
    () => ({ top: places.value?.tops[id] ?? null, inHand: held.value?.key === id ? handY.value : null }),
    (now, before) => {
      const wasInHand = before !== null && before.inHand !== null;
      if (now.inHand !== null) {
        y.value = now.inHand;
        if (!wasInHand) {
          front.value = 1;
          lifted.value = withTiming(1, { duration: PRESS_MS });
        }
        return;
      }
      if (wasInHand) lifted.value = withTiming(0, { duration: PRESS_MS });
      if (now.top === null) return;
      if (!placed.value) {
        y.value = now.top;
        placed.value = true;
      } else if (wasInHand || now.top !== before?.top) {
        y.value = withTiming(now.top, { duration: CHANGE_MS, easing: GLIDE }, (finished) => {
          if (finished) front.value = 0;
        });
      }
    },
  );
  const look = useAnimatedStyle(() => ({
    opacity: placed.value ? 1 : 0,
    zIndex: front.value,
    transform: [{ translateY: y.value }, { scale: still ? 1 : 1 + (LIFT_SCALE - 1) * lifted.value }],
  }));
  const context = useMemo(() => ({ id, y, lifted, hand }), [id, y, lifted, hand]);
  return (
    <Animated.View onLayout={(event) => onHeight(id, event.nativeEvent.layout.height)} style={[styles.item, look]}>
      <Context.Provider value={context}>{children}</Context.Provider>
    </Animated.View>
  );
}

/**
 * Drags the item around it, from the first movement on. Without one it is a tap on what lies below. It must lie at the
 * upper end of the item. Screen readers do not see it: the item needs actions for them.
 */
export function DragHandle({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { id, y, hand } = useItem();
  const { lift, pull, release } = hand;
  const config = useMemo((): PanGestureConfig => ({
    minDistance: 0,
    maxPointers: 1,
    onActivate: (event: PanGestureActiveEvent) => {
      'worklet';
      lift(id, y.value, event.y);
    },
    onUpdate: (event: PanGestureActiveEvent) => {
      'worklet';
      pull(id, event.translationY);
    },
    onFinalize: (event) => {
      'worklet';
      release(id, !event.canceled);
    },
  }), [id, y, lift, pull, release]);
  const pan = usePanGesture(config);
  return (
    <GestureDetector gesture={pan}>
      <View testID={testID} collapsable={false} style={style} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  page: { padding: PADDING },
  item: { position: 'absolute', top: 0, left: 0, right: 0 },
});
