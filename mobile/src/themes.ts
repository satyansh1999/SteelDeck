// The colors of all themes. No React in here, so that Node can test them (tests/themes.test.ts).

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
};

interface ThemeInfo { name: string; light: Theme; dark: Theme }

const steelLight: Theme = {
  background: '#F6F7F9',
  card: '#FFFFFF',
  text: '#15181C',
  textDim: '#5B6470',
  border: '#DDE1E6',
  accent: '#1F6FEB',
  onAccent: '#FFFFFF',
  success: '#1A7F4B',
  successSoft: '#E3F4EA',
  danger: '#C62F2F',
  accentSoft: '#DCE8FC',
  outline: '#7F8996',
  ember: '#E4572E',
  emberSoft: '#FDEBE4',
};

const steelDark: Theme = {
  background: '#101214',
  card: '#1A1D21',
  text: '#F1F3F5',
  textDim: '#9BA4AF',
  border: '#2C3137',
  accent: '#6CA6FF',
  onAccent: '#0B1420',
  success: '#4CC38A',
  successSoft: '#16301F',
  danger: '#FF7B72',
  accentSoft: '#1A2A42',
  outline: '#6B7480',
  ember: '#FF6B4A',
  emberSoft: '#3A1E17',
};

// `success` and `danger` stay the same everywhere: done and delete must not change their meaning.
export const THEMES = {
  steel: { name: 'Steel and ember', light: steelLight, dark: steelDark },
  ocean: {
    name: 'Ocean',
    light: {
      ...steelLight, background: '#F3F8FA', textDim: '#546670', border: '#D6E2E7', accent: '#0B7189', accentSoft: '#D5EDF3',
      outline: '#778B94', ember: '#E0533D', emberSoft: '#FCE9E5',
    },
    dark: {
      ...steelDark, background: '#0C1417', card: '#142024', textDim: '#97A9B0', border: '#26363C', accent: '#4CC4DE',
      onAccent: '#06181D', accentSoft: '#12323B', outline: '#66787F', ember: '#FF7A66', emberSoft: '#3B1F1A',
    },
  },
  violet: {
    name: 'Violet',
    light: {
      ...steelLight, background: '#F8F6FB', textDim: '#635D70', border: '#E2DDEA', accent: '#6D3FD1', accentSoft: '#E9E0FB',
      outline: '#8A8398', ember: '#B7791F', emberSoft: '#FBF1DC',
    },
    dark: {
      ...steelDark, background: '#131118', card: '#1D1A25', textDim: '#A7A0B5', border: '#332E40', accent: '#B294FF',
      onAccent: '#170D2E', accentSoft: '#2D2250', outline: '#776F87', ember: '#F0B429', emberSoft: '#372A0E',
    },
  },
  copper: {
    name: 'Copper',
    light: {
      ...steelLight, background: '#FAF7F4', textDim: '#6B6057', border: '#E8DFD7', accent: '#9A4F14', accentSoft: '#F8E6D6',
      outline: '#92867B', ember: '#0F8A8A', emberSoft: '#DDF2F1',
    },
    dark: {
      ...steelDark, background: '#151210', card: '#201B18', textDim: '#B0A59B', border: '#38302A', accent: '#F0A05A',
      onAccent: '#241203', accentSoft: '#432A14', outline: '#80746A', ember: '#3DBDB8', emberSoft: '#12312F',
    },
  },
  graphite: {
    name: 'Graphite',
    light: {
      ...steelLight, background: '#F6F6F6', text: '#141414', textDim: '#616161', border: '#DFDFDF', accent: '#2B2B2B',
      accentSoft: '#E4E4E4', outline: '#878787',
    },
    dark: {
      ...steelDark, background: '#101010', card: '#1B1B1B', text: '#F3F3F3', textDim: '#A6A6A6', border: '#303030',
      accent: '#E8E8E8', onAccent: '#141414', accentSoft: '#333333', outline: '#737373',
    },
  },
} satisfies Record<string, ThemeInfo>;

export type ThemeKey = keyof typeof THEMES;
export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[];
export const DEFAULT_THEME: ThemeKey = 'steel';

/** The stored text as a key. Anything unknown is the default, so that an old app survives a newer value. */
export function themeKeyOf(stored: string | null): ThemeKey {
  return THEME_KEYS.find((key) => key === stored) ?? DEFAULT_THEME;
}
