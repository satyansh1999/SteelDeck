import { useCallback, useState } from 'react';

/** at: the bar that stands out, the one under the finger before the chosen one. */
export interface Reading { at: string | null; chosen: string | null; onRead: (key: string | null) => void; onPick: (key: string) => void }

/** Which bar or row is chosen and which is read. By key, so that a choice outlives a change of time or filter. */
export function useReading(keys: readonly string[]): Reading {
  const [read, setRead] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  // A week that is not shown now is only not seen: it may come back with the time before.
  const shown = (key: string | null) => (key !== null && keys.includes(key) ? key : null);
  const chosen = shown(picked);
  const onPick = useCallback((key: string) => setPicked((now) => (now === key ? null : key)), []);
  return { at: shown(read) ?? chosen, chosen, onRead: setRead, onPick };
}
