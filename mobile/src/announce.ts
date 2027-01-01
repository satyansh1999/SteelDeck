import { AccessibilityInfo, Platform } from 'react-native';

/** For texts that appear by themselves. Android reads them because of accessibilityLiveRegion, which iOS does not have. */
export function announce(text: string): void {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
}
