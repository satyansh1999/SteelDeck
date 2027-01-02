// The themes of Kakei, with its colors. Some are a little lighter, darker or stronger than there: text on a card
// must be readable, and `ember` must look different from `accent`, because they are next to each other in a chart.
// In Gruvbox `ember` is the orange of that palette: the green of Kakei looks like `success`.
import { SAME_DARK, SAME_LIGHT, type ThemeInfo } from './types.ts';

export const KAKEI = {
  navy: {
    name: 'Navy',
    hint: 'Deep blue and sage green',
    light: {
      ...SAME_LIGHT,
      background: '#F6F8FB', card: '#EAEFF5', text: '#1B2A41', textDim: '#4A5870', border: '#C3CCD9',
      accent: '#274468', onAccent: '#FFFFFF', accentSoft: '#D5E3DA', outline: '#6F7D93', ember: '#7A5A21', emberSoft: '#FBE3B9',
      series: ['#274468', '#7A5A21', '#288D97', '#735287', '#B77461'],
    },
    dark: {
      ...SAME_DARK, success: '#49C285',
      background: '#1B2A41', card: '#263B4E', text: '#D8D5E8', textDim: '#B7BBCE', border: '#45566C',
      accent: '#A9BFAF', onAccent: '#0F1A29', accentSoft: '#384D6A', outline: '#8A97AB', ember: '#E3C08D', emberSoft: '#5C4723',
      // A stronger shade of `ember`: next to the pale green, the tan of Kakei is hard to tell apart in a chart.
      series: ['#A9BFAF', '#FFBD51', '#B9737B', '#EFBDF3', '#3D97AD'],
    },
  },
  indigo: {
    name: 'Indigo',
    hint: 'Ink blue and brick red',
    light: {
      ...SAME_LIGHT,
      background: '#FFF8F5', card: '#FCEAE3', text: '#201A18', textDim: '#52443D', border: '#D8C2BA',
      accent: '#3A3D5C', onAccent: '#FFFFFF', accentSoft: '#DFE0FF', outline: '#85736C', ember: '#7A5732', emberSoft: '#FFDDB8',
      series: ['#3A3D5C', '#7A5732', '#2F8BA0', '#7B4F7F', '#778646'],
    },
    dark: {
      ...SAME_DARK,
      background: '#15161F', card: '#21222C', text: '#E5E1E9', textDim: '#C6C5D0', border: '#45464F',
      accent: '#BFC1EA', onAccent: '#282A4C', accentSoft: '#3F4163', outline: '#90909A', ember: '#F6BB80', emberSoft: '#5F411D',
      series: ['#BFC1EA', '#F6BB80', '#AF6972', '#96A665', '#3C8BAA'],
    },
  },
  nord: {
    name: 'Nord',
    hint: 'Cool arctic blues',
    light: {
      ...SAME_LIGHT,
      background: '#ECEFF4', card: '#E0E3E8', text: '#2E3440', textDim: '#4C566A', border: '#C2C6CC',
      accent: '#476489', onAccent: '#FFFFFF', accentSoft: '#CDD7E4', outline: '#777D88', ember: '#A27299', emberSoft: '#E6E0EA',
      series: ['#476489', '#A27299', '#555306', '#658964', '#83424B'],
    },
    dark: {
      ...SAME_DARK, danger: '#FF8E7C',
      background: '#2E3440', card: '#3B4252', text: '#ECEFF4', textDim: '#D8DEE9', border: '#585D68',
      accent: '#88C0D0', onAccent: '#2E3440', accentSoft: '#4B616E', outline: '#90949C', ember: '#B387AB', emberSoft: '#4E455A',
      series: ['#88C0D0', '#B387AB', '#FDC495', '#A49450', '#D7C8F7'],
    },
  },
  solarized: {
    name: 'Solarized',
    hint: 'Calm cream and deep teal',
    light: {
      ...SAME_LIGHT,
      background: '#FDF6E3', card: '#EEE8D5', text: '#073642', textDim: '#51666C', border: '#C7CCC0',
      accent: '#1D6AA0', onAccent: '#FFFFFF', accentSoft: '#D2E1E2', outline: '#718781', ember: '#009685', emberSoft: '#D7EEDA',
      series: ['#1D6AA0', '#009685', '#555305', '#B16A27', '#7D2F5B'],
    },
    dark: {
      ...SAME_DARK,
      background: '#002B36', card: '#073642', text: '#C1C9C9', textDim: '#99A7A9', border: '#20454E',
      accent: '#4AA1DE', onAccent: '#002B36', accentSoft: '#41352C', outline: '#59828A', ember: '#089080', emberSoft: '#003E42',
      series: ['#4AA1DE', '#089080', '#A8BD5F', '#B56C26', '#E6C0FE'],
    },
  },
  gruvbox: {
    name: 'Gruvbox',
    hint: 'Warm retro earth tones',
    light: {
      ...SAME_LIGHT,
      background: '#FBF1C7', card: '#F2E5BC', text: '#3C3836', textDim: '#504945', border: '#D1C8A7',
      accent: '#85570F', onAccent: '#FFFFFF', accentSoft: '#ECD6A0', outline: '#847C62', ember: '#D65D0E', emberSoft: '#FCDFB9',
      series: ['#85570F', '#D65D0E', '#0659A1', '#1C9180', '#7B2C6B'],
    },
    dark: {
      ...SAME_DARK, danger: '#FF7C88',
      background: '#282828', card: '#32302F', text: '#F1E5C8', textDim: '#D5C4A1', border: '#534F46',
      accent: '#FABD2F', onAccent: '#282828', accentSoft: '#65501C', outline: '#8A826E', ember: '#FE7B21', emberSoft: '#6C4423',
      series: ['#FABD2F', '#FE7B21', '#51EED4', '#4088B6', '#CF98F0'],
    },
  },
  catppuccin: {
    name: 'Catppuccin',
    hint: 'Soft pastels',
    light: {
      ...SAME_LIGHT, success: '#147236',
      background: '#EFF1F5', card: '#E6E9EF', text: '#3A3C50', textDim: '#55586E', border: '#CBCDD6',
      accent: '#7F2BEE', onAccent: '#FFFFFF', accentSoft: '#D8C9F4', outline: '#7B7E92', ember: '#158389', emberSoft: '#BFDCE1',
      series: ['#7F2BEE', '#158389', '#7D5C01', '#81285D', '#CB664B'],
    },
    dark: {
      ...SAME_DARK,
      background: '#1E1E2E', card: '#24273A', text: '#DCE2F7', textDim: '#BAC2DE', border: '#44465A',
      accent: '#CBA6F7', onAccent: '#1E1E2E', accentSoft: '#554A6E', outline: '#777B91', ember: '#94E2D5', emberSoft: '#445D63',
      series: ['#CBA6F7', '#94E2D5', '#B4637D', '#C8A251', '#4392C5'],
    },
  },
  rose_pine: {
    name: 'Rosé Pine',
    hint: 'Muted rose and pine',
    light: {
      ...SAME_LIGHT,
      background: '#FAF4ED', card: '#F2E9E1', text: '#44405F', textDim: '#605C76', border: '#D6D0D3',
      accent: '#735B8D', onAccent: '#FFFFFF', accentSoft: '#E3D9DE', outline: '#887E94', ember: '#005069', emberSoft: '#CCD5D6',
      series: ['#735B8D', '#005069', '#AA6D4D', '#5F4F00', '#328F80'],
    },
    dark: {
      ...SAME_DARK,
      background: '#191724', card: '#21202E', text: '#E0DEF4', textDim: '#ABA8BF', border: '#454352',
      accent: '#C4A7E7', onAccent: '#191724', accentSoft: '#463A5A', outline: '#737182', ember: '#91DDE7', emberSoft: '#43525E',
      series: ['#C4A7E7', '#91DDE7', '#B26964', '#CFAD69', '#5483B8'],
    },
  },
  dracula: {
    name: 'Dracula',
    hint: 'Vivid purple and pink',
    light: {
      ...SAME_LIGHT,
      background: '#FFFBEB', card: '#F0EDDE', text: '#1F1F1F', textDim: '#696349', border: '#CECBBE',
      accent: '#644AC9', onAccent: '#FFFFFF', accentSoft: '#E3DCE9', outline: '#87847A', ember: '#006B94', emberSoft: '#C8DBD8',
      series: ['#644AC9', '#006B94', '#BC6D77', '#774000', '#6B7F00'],
    },
    dark: {
      ...SAME_DARK,
      background: '#282A36', card: '#343641', text: '#F8F8F2', textDim: '#BCC2CD', border: '#56575F',
      accent: '#BD93F9', onAccent: '#282A36', accentSoft: '#554A70', outline: '#86878B', ember: '#8BE9FD', emberSoft: '#486776',
      series: ['#BD93F9', '#8BE9FD', '#BD707A', '#F9C788', '#93A942'],
    },
  },
} satisfies Record<string, ThemeInfo>;
