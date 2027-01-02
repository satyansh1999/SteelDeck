import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { env, write } from './appDb.ts';
import { getSetting, setSetting } from './db/rows.ts';
import { DEFAULT_THEME, themeKeyOf, THEMES, type Theme, type ThemeKey } from './themes.ts';

export type { Theme } from './themes.ts';

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const radius = 12;
export const cardRadius = 16;

const SETTING = 'color_theme';

/** Kept here as well as in the database: every component asks for the colors, a query each time is too slow. */
const useChosen = create<{ key: ThemeKey }>(() => ({ key: DEFAULT_THEME }));

/** Call once, after initDatabase() and before the first screen. */
export function loadTheme(): void {
  useChosen.setState({ key: themeKeyOf(getSetting(env.db, SETTING)) });
}

/** Saves the theme and changes the whole app at once. */
export function chooseTheme(key: ThemeKey): void {
  write(({ db }) => setSetting(db, SETTING, key));
  useChosen.setState({ key });
}

export function useThemeKey(): ThemeKey {
  return useChosen((s) => s.key);
}

/** The colors of the chosen theme. The phone decides between light and dark. */
export function useTheme(): Theme {
  const theme = THEMES[useThemeKey()];
  return useColorScheme() === 'dark' ? theme.dark : theme.light;
}
