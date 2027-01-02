import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, type HostInstance, type KeyboardEvent } from 'react-native';

// How much of the view the keyboard covers. It is measured in the window, so it is also right below
// a header, above a tab bar, and if the system already made the window smaller.
export function useKeyboardOverlap() {
  const ref = useRef<HostInstance>(null);
  const keyboardTop = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);

  const measure = useCallback(() => {
    if (keyboardTop.current === null) {
      setOverlap(0);
      return;
    }
    ref.current?.measureInWindow((_x, y, _width, height) => {
      const top = keyboardTop.current;
      setOverlap(top === null ? 0 : Math.max(0, y + height - top));
    });
  }, []);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const onShow = (event: KeyboardEvent) => {
      keyboardTop.current = event.endCoordinates.screenY;
      measure();
    };
    const onHide = () => {
      keyboardTop.current = null;
      measure();
    };
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', onShow);
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', onHide);
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);

  return { ref, overlap, measure };
}
