import { useWindowDimensions } from 'react-native';

/** Above this text size, things that stand beside each other need a line of their own. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale > 1.15;
}
