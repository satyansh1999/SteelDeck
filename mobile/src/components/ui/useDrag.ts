import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  scrollTo, useAnimatedReaction, useAnimatedRef, useFrameCallback, useReducedMotion, useScrollOffset, useSharedValue,
  type FrameInfo,
} from 'react-native-reanimated';
import type Animated from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { dragTo, edgeSpeed, intoView, PADDING, placesOf, sameKeys, scrollOn, type DragShape, type Places } from '@/components/ui/dragPlaces';

/** The item in the hand. y, offset: its place and that of the page when it was lifted. finger: from the upper end of the page. */
interface Held { key: string; y: number; offset: number; finger: number }

/** So long the new heights and the new end of the page take to arrive. */
const SETTLED_MS = 100;
/** After a frame that took long the page must not jump. */
const MOST_SECONDS = 0.05;

const ignore = () => {};
const felt = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore); };
const feltStep = () => { Haptics.selectionAsync().catch(ignore); };

/**
 * What a DragList does while a finger drags. All of it happens on the UI thread; React hears of it when the item is
 * lifted and when it is dropped. A drag that does not end with a lifted finger leaves the old order.
 * @param onDrop gets the order that the drag began with as well: meanwhile the list can have changed
 */
export function useDrag(onDrop: (key: string, order: readonly string[], began: readonly string[]) => void) {
  const still = useReducedMotion();
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const scrolled = useScrollOffset(scroller);
  const page = useSharedValue(0);
  const shape = useSharedValue<DragShape | null>(null);
  /** During a drag the one on screen, else that of `shape`. */
  const order = useSharedValue<readonly string[]>([]);
  const places = useSharedValue<Places | null>(null);
  const held = useSharedValue<Held | null>(null);
  const handY = useSharedValue(0);
  const pulled = useSharedValue(0);
  /** Of the page during a drag. The list hears of its own scrolling only later. */
  const offset = useSharedValue(0);
  const [dragging, setDragging] = useState(false);

  useAnimatedReaction(() => shape.value, (now, before) => {
    if (now === null || now === before) return;
    const same = before !== null && sameKeys(now.keys, before.keys) && now.first === before.first && now.count === before.count;
    if (held.value === null || !same) {
      // Another order, from a backup or a tap: what the finger was doing belongs to the old one.
      if (held.value !== null) {
        held.value = null;
        scheduleOnRN(setDragging, false);
      }
      order.value = now.keys;
    }
    places.value = placesOf(order.value, now.heights);
  });

  const follow = useCallback(() => {
    'worklet';
    const [hand, now] = [held.value, shape.value];
    if (hand === null || now === null) return;
    const at = dragTo(now, order.value, hand.key, hand.y + pulled.value + offset.value - hand.offset);
    handY.value = at.y;
    if (at.order === order.value) return;
    order.value = at.order;
    places.value = placesOf(at.order, now.heights);
    scheduleOnRN(feltStep);
  }, [handY, held, offset, order, places, pulled, shape]);

  /** touch: where on the item the finger is. */
  const lift = useCallback((key: string, y: number, touch: number) => {
    'worklet';
    // A second finger on another handle does nothing.
    if (held.value !== null || shape.value === null) return;
    pulled.value = 0;
    offset.value = scrolled.value;
    handY.value = y;
    held.value = { key, y, offset: scrolled.value, finger: PADDING + y + touch - scrolled.value };
    scheduleOnRN(setDragging, true);
    scheduleOnRN(felt);
  }, [handY, held, offset, pulled, scrolled, shape]);

  const pull = useCallback((key: string, by: number) => {
    'worklet';
    if (held.value?.key !== key) return;
    pulled.value = by;
    follow();
  }, [follow, held, pulled]);

  /** dropped: false if the gesture was taken away. Without a key: whatever is in the hand. */
  const release = useCallback((key: string | null, dropped: boolean) => {
    'worklet';
    const [hand, now] = [held.value, shape.value];
    if (hand === null || now === null || (key !== null && hand.key !== key)) return;
    held.value = null;
    scheduleOnRN(setDragging, false);
    if (sameKeys(order.value, now.keys)) return;
    if (dropped) {
      scheduleOnRN(onDrop, hand.key, order.value, now.keys);
      return;
    }
    order.value = now.keys;
    places.value = placesOf(now.keys, now.heights);
  }, [held, onDrop, order, places, shape]);

  const frame = useFrameCallback(useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    'worklet';
    const [hand, now] = [held.value, shape.value];
    if (hand === null || now === null) return;
    const speed = edgeSpeed(hand.finger + pulled.value, page.value);
    const seconds = Math.min((timeSincePreviousFrame ?? 0) / 1000, MOST_SECONDS);
    const next = speed === 0 ? offset.value : scrollOn(now, offset.value, speed, seconds, page.value);
    if (next === offset.value) return;
    offset.value = next;
    scrollTo(scroller, 0, next, false);
    follow();
  }, [follow, held, offset, page, pulled, scroller, shape]), false);

  const show = useCallback((key: string) => {
    'worklet';
    const top = places.value?.tops[key];
    const height = shape.value?.heights[key];
    if (held.value !== null || top === undefined || height === undefined) return;
    const target = intoView(top, height, scrolled.value, page.value);
    if (target !== scrolled.value) scrollTo(scroller, 0, target, !still);
  }, [held, page, places, scrolled, scroller, shape, still]);
  const showing = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Scrolls just so far that this item is in view, when its new place or height is known. */
  const keepInView = useCallback((key: string) => {
    clearTimeout(showing.current);
    showing.current = setTimeout(() => scheduleOnUI(show, key), SETTLED_MS);
  }, [show]);
  useEffect(() => () => clearTimeout(showing.current), []);

  useEffect(() => { frame.setActive(dragging); }, [frame, dragging]);

  useEffect(() => {
    if (!dragging) return;
    const state = AppState.addEventListener('change', (now) => { if (now !== 'active') scheduleOnUI(release, null, false); });
    return () => state.remove();
  }, [dragging, release]);

  // Stays the same object, so that no row is drawn again because of a drag.
  const hand = useRef({ places, held, handY, lift, pull, release }).current;
  return { hand, scroller, page, shape, places, dragging, keepInView };
}

export type Hand = ReturnType<typeof useDrag>['hand'];
