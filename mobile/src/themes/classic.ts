// The five themes from before version 2.0. Cards have no border any more, so on light pages they are a little darker.
import { SAME_DARK, SAME_LIGHT, type ThemeInfo } from './types.ts';

export const CLASSIC = {
  steel: {
    name: 'Steel and ember',
    hint: 'Bright blue and glowing orange',
    light: {
      ...SAME_LIGHT,
      background: '#FFFFFF', card: '#F3F5F9', text: '#15181C', textDim: '#5B6470', border: '#D4D9E0',
      accent: '#1A69E3', onAccent: '#FFFFFF', accentSoft: '#DCE8FC', outline: '#7F8996', ember: '#E4572E', emberSoft: '#FDEBE4',
      series: ['#1A69E3', '#E4572E', '#028777', '#9179BC', '#81285D'],
    },
    dark: {
      ...SAME_DARK, danger: '#FD8A9E',
      background: '#101214', card: '#1D2025', text: '#F1F3F5', textDim: '#9BA4AF', border: '#2E343C',
      accent: '#6CA6FF', onAccent: '#0B1420', accentSoft: '#1A2A42', outline: '#6B7480', ember: '#FF6B4A', emberSoft: '#3A1E17',
      series: ['#6CA6FF', '#FF6B4A', '#E1C654', '#A761AD', '#40EDE8'],
    },
  },
  ocean: {
    name: 'Ocean',
    hint: 'Sea blue and coral',
    light: {
      ...SAME_LIGHT,
      background: '#F8FCFD', card: '#EAF3F6', text: '#15181C', textDim: '#546670', border: '#CBD5D9',
      accent: '#0B7189', onAccent: '#FFFFFF', accentSoft: '#D5EDF3', outline: '#778B94', ember: '#E0533D', emberSoft: '#FCE9E5',
      series: ['#0B7189', '#E0533D', '#7B4E00', '#727ED8', '#81285D'],
    },
    dark: {
      ...SAME_DARK, danger: '#FA7F91',
      background: '#0C1417', card: '#16242A', text: '#F1F3F5', textDim: '#97A9B0', border: '#233A42',
      accent: '#4CC4DE', onAccent: '#06181D', accentSoft: '#12323B', outline: '#66787F', ember: '#FF702F', emberSoft: '#3B1F1A',
      series: ['#4CC4DE', '#FF702F', '#567DD0', '#E1C654', '#B95B8E'],
    },
  },
  violet: {
    name: 'Violet',
    hint: 'Violet and gold',
    light: {
      ...SAME_LIGHT,
      background: '#FCFAFE', card: '#F2EDF8', text: '#15181C', textDim: '#635D70', border: '#D3CEDC',
      accent: '#6D3FD1', onAccent: '#FFFFFF', accentSoft: '#E9E0FB', outline: '#8A8398', ember: '#B7791F', emberSoft: '#FBF1DC',
      series: ['#6D3FD1', '#B7791F', '#86264D', '#1C9180', '#005581'],
    },
    dark: {
      ...SAME_DARK,
      background: '#131118', card: '#211D2A', text: '#F1F3F5', textDim: '#A7A0B5', border: '#363046',
      accent: '#B294FF', onAccent: '#170D2E', accentSoft: '#2D2250', outline: '#776F87', ember: '#F0B429', emberSoft: '#372A0E',
      series: ['#B294FF', '#F0B429', '#C35A6B', '#67EDC0', '#2D8CB0'],
    },
  },
  copper: {
    name: 'Copper',
    hint: 'Warm copper and teal',
    light: {
      ...SAME_LIGHT,
      background: '#FDFAF7', card: '#F5EDE5', text: '#15181C', textDim: '#6B6057', border: '#DCCFC5',
      accent: '#9A4F14', onAccent: '#FFFFFF', accentSoft: '#F8E6D6', outline: '#92867B', ember: '#0F8A8A', emberSoft: '#DDF2F1',
      series: ['#9A4F14', '#0F8A8A', '#10518E', '#9376C4', '#7C305B'],
    },
    dark: {
      ...SAME_DARK, success: '#57C665',
      background: '#151210', card: '#241E1A', text: '#F1F3F5', textDim: '#B0A59B', border: '#3B332D',
      accent: '#F0A05A', onAccent: '#241203', accentSoft: '#432A14', outline: '#80746A', ember: '#3DBDB8', emberSoft: '#12312F',
      series: ['#F0A05A', '#3DBDB8', '#AF677E', '#D0B9FD', '#778B21'],
    },
  },
  graphite: {
    name: 'Graphite',
    hint: 'Plain gray and glowing orange',
    light: {
      ...SAME_LIGHT,
      background: '#FCFCFC', card: '#F0F0F0', text: '#141414', textDim: '#616161', border: '#D2D2D2',
      accent: '#2B2B2B', onAccent: '#FFFFFF', accentSoft: '#E4E4E4', outline: '#878787', ember: '#E4572E', emberSoft: '#FDEBE4',
      series: ['#2B2B2B', '#E4572E', '#655820', '#00918E', '#605798'],
    },
    dark: {
      ...SAME_DARK, danger: '#FD8A9E',
      background: '#101010', card: '#1F1F1F', text: '#F3F3F3', textDim: '#A6A6A6', border: '#343434',
      accent: '#E8E8E8', onAccent: '#141414', accentSoft: '#333333', outline: '#737373', ember: '#FF6B4A', emberSoft: '#3A1E17',
      series: ['#E8E8E8', '#FF6B4A', '#9F6AA3', '#61A38B', '#A0ACF4'],
    },
  },
} satisfies Record<string, ThemeInfo>;
