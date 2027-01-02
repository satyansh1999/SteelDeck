import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The labels of the tabs do not grow further than this. */
export const TAB_TEXT_SCALE = 1.3;

/** Height of the tab bar with the part for the system below it. */
export function useTabBarHeight(): number {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return 64 + 16 * Math.max(0, Math.min(fontScale, TAB_TEXT_SCALE) - 1) + insets.bottom;
}
