import { useColorScheme } from 'react-native';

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

const light: Theme = {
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

const dark: Theme = {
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

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const radius = 12;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
