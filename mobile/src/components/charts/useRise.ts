import { useEffect, useRef } from 'react';

/** True only while a chart is drawn for the first time: what comes later must be readable at once. */
export function useRise(rise: boolean): boolean {
  const drawn = useRef(false);
  useEffect(() => { drawn.current = true; }, []);
  return rise && !drawn.current;
}
