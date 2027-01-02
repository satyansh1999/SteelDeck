// Which sections the tab Progress shows, in which order. No React in here, so that Node can test it.
import { SECTIONS, type SectionKey } from './types.ts';

/** The keys of the sections that are shown, in the order of the user. All others are hidden. */
export type ProgressLayout = readonly SectionKey[];

/** The key in the settings. */
export const LAYOUT_SETTING = 'progress_sections';

export const DEFAULT_LAYOUT: ProgressLayout = SECTIONS.filter((s) => s.atFirst).map((s) => s.key);

const ALL: readonly SectionKey[] = SECTIONS.map((s) => s.key);

/** Those that this version knows, each where it is first. */
function knownKeys(text: string): SectionKey[] {
  const keys = new Set(text.split(',').map((part) => ALL.find((key) => key === part.trim())));
  return [...keys].filter((key) => key !== undefined);
}

/** Never fails. `text` is from writeLayout: "" = everything is hidden, null = nothing was chosen. */
export function parseLayout(text: string | null): ProgressLayout {
  if (text === null) return DEFAULT_LAYOUT;
  if (text === '') return [];
  const keys = knownKeys(text);
  return keys.length === 0 ? DEFAULT_LAYOUT : keys;
}

export const writeLayout = (layout: ProgressLayout): string => layout.join(',');

/** How this layout would be stored without unknown and double keys. null if it is none: nothing in it is known. */
export function knownLayout(text: string): string | null {
  if (text === '') return '';
  return writeLayout(knownKeys(text)) || null;
}

/** Always in the default order. */
export const hiddenOf = (layout: ProgressLayout): SectionKey[] => ALL.filter((key) => !layout.includes(key));

export const isDefault = (layout: ProgressLayout): boolean => writeLayout(layout) === writeLayout(DEFAULT_LAYOUT);

/** Puts a hidden section at the end. One that is shown stays where it is. */
export const show = (layout: ProgressLayout, key: SectionKey): ProgressLayout =>
  layout.includes(key) ? layout : [...layout, key];

export const hide = (layout: ProgressLayout, key: SectionKey): ProgressLayout =>
  layout.includes(key) ? layout.filter((k) => k !== key) : layout;

/** `to`: the place that it has afterwards. A place that does not exist changes nothing. */
export function move(layout: ProgressLayout, from: number, to: number): ProgressLayout {
  const key = layout[from];
  if (key === undefined || layout[to] === undefined || from === to) return layout;
  const keys = layout.filter((k) => k !== key);
  keys.splice(to, 0, key);
  return keys;
}
