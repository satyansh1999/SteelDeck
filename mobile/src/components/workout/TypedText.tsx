import { createContext, useContext, useEffect, useRef } from 'react';

/** The fields below a provider. Calling all of them saves every text that is typed but not saved yet. */
export type TypedTexts = Set<() => void>;

const TypedTextContext = createContext<TypedTexts | null>(null);
export const TypedTextProvider = TypedTextContext.Provider;

/**
 * Adds a field. A button in the header does not take the focus, so nothing blurs and nothing is
 * saved by itself. Without a provider this does nothing.
 */
export function useTypedText(save: () => void): void {
  const fields = useContext(TypedTextContext);
  const latest = useRef(save);
  useEffect(() => { latest.current = save; });
  useEffect(() => {
    if (!fields) return;
    const run = () => latest.current();
    fields.add(run);
    return () => { fields.delete(run); };
  }, [fields]);
}
