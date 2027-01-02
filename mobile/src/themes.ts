// The colors of all themes: src/themes/*.ts, and nowhere else. No React in here, so that Node can test them (tests/themes.test.ts).
import { CLASSIC } from './themes/classic.ts';
import { KAKEI } from './themes/kakei.ts';
import type { ThemeInfo } from './themes/types.ts';

export type { Theme, ThemeInfo } from './themes/types.ts';

/** In the order of the settings. The keys are stored on the phones: never rename one. */
export const THEMES = { ...KAKEI, ...CLASSIC } satisfies Record<string, ThemeInfo>;

export type ThemeKey = keyof typeof THEMES;
export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[];
export const DEFAULT_THEME: ThemeKey = 'navy';

/** The stored text as a key. Anything unknown is the default, so that an old app survives a newer value. */
export function themeKeyOf(stored: string | null): ThemeKey {
  return THEME_KEYS.find((key) => key === stored) ?? DEFAULT_THEME;
}

/** Who decides between light and dark: the phone, or the user for this app only. */
export type Mode = 'system' | 'light' | 'dark';
export const MODES: readonly Mode[] = ['system', 'light', 'dark'];

export function modeOf(stored: string | null): Mode {
  return MODES.find((mode) => mode === stored) ?? 'system';
}
