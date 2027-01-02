import { Appearance, Platform, useColorScheme } from 'react-native';
import { create } from 'zustand';
import { env, write } from './appDb.ts';
import { getSetting, setSetting } from './db/rows.ts';
import { DEFAULT_THEME, modeOf, THEME_KEYS, themeKeyOf, THEMES, type Mode, type Theme, type ThemeInfo, type ThemeKey } from './themes.ts';

export type { Mode, Theme, ThemeKey } from './themes.ts';

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const radius = 12;
export const cardRadius = 16;

const SETTING = 'color_theme';
const MODE_SETTING = 'theme_mode';

/** All themes in the order of the settings, for the list to choose from. */
export const themeList: readonly (ThemeInfo & { key: ThemeKey })[] = THEME_KEYS.map((key) => ({ key, ...THEMES[key] }));

/** Kept here as well as in the database: every component asks for the colors, a query each time is too slow. */
const useChosen = create<{ key: ThemeKey; mode: Mode }>(() => ({ key: DEFAULT_THEME, mode: 'system' }));

/** Alerts, the keyboard and the status bar are drawn by the phone, so it must know the mode as well. */
function tellPhone(mode: Mode): void {
  Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
}

/** Call once, after initDatabase() and before the first screen. */
export function loadTheme(): void {
  const mode = modeOf(getSetting(env.db, MODE_SETTING));
  tellPhone(mode);
  useChosen.setState({ key: themeKeyOf(getSetting(env.db, SETTING)), mode });
}

/** Saves the theme and changes the whole app at once. */
export function chooseTheme(key: ThemeKey): void {
  write(({ db }) => setSetting(db, SETTING, key));
  useChosen.setState({ key });
}

/** Saves the mode and changes the whole app at once. */
export function chooseMode(mode: Mode): void {
  write(({ db }) => setSetting(db, MODE_SETTING, mode));
  tellPhone(mode);
  useChosen.setState({ mode });
}

export function useThemeKey(): ThemeKey {
  return useChosen((s) => s.key);
}

export function useMode(): Mode {
  return useChosen((s) => s.mode);
}

/** Whether the app is light or dark now. */
export function useShade(): 'light' | 'dark' {
  const mode = useMode();
  const phone = useColorScheme() === 'dark' ? 'dark' : 'light';
  // The phone takes over a chosen mode a moment later, so it is asked only when it decides.
  return mode === 'system' ? phone : mode;
}

/**
 * For a text field. Android fills the selection with the color as it is, and text on `accent` can't be
 * read; iOS makes it pale by itself.
 */
export function useCaret(): { selectionColor: string; cursorColor?: string; selectionHandleColor?: string } {
  const { accent, accentSoft } = useTheme();
  return Platform.OS === 'android' ? { selectionColor: accentSoft, cursorColor: accent, selectionHandleColor: accent } : { selectionColor: accent };
}

/** The colors of the chosen theme, light or dark. */
export function useTheme(): Theme {
  return THEMES[useThemeKey()][useShade()];
}
