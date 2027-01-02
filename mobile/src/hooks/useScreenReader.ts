import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether TalkBack or VoiceOver is on. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let there = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => { if (there) setOn(value); });
    const change = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      there = false;
      change.remove();
    };
  }, []);
  return on;
}
