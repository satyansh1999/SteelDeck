export type Theme = {
  background: string;
  card: string;
  text: string;
  textDim: string;
  border: string;
  accent: string;
  onAccent: string;
  success: string;
  successSoft: string;
  danger: string;
  /** Behind a selected choice or a marked field. Text on it uses `text`. */
  accentSoft: string;
  /** Edge of fields and unselected choices. */
  outline: string;
  /** Achieved over time: week ring, trophy, streak. Never text, never a button. */
  ember: string;
  emberSoft: string;
  /**
   * For the lines and bars of a chart, in this order: `accent`, `ember` (or a stronger shade of it), then three more.
   * Neighbors in the list look different, also to color-blind people. Never text.
   */
  series: readonly [string, string, string, string, string];
};

export interface ThemeInfo { name: string; hint: string; light: Theme; dark: Theme }

// Done is green and delete is red everywhere. A theme has its own shade only where this one cannot be read on a card,
// or looks too much like `accent` or `ember`.
export const SAME_LIGHT = { success: '#13723A', successSoft: '#E3F4EA', danger: '#BF2B2C' };
export const SAME_DARK = { success: '#4CC38A', successSoft: '#16301F', danger: '#FF7B72' };
