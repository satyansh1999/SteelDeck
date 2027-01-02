import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_THEME, modeOf, THEME_KEYS, THEMES, themeKeyOf, type Theme } from '../src/themes.ts';

const palettes = THEME_KEYS.flatMap((key) => [
  { name: `${key} light`, t: THEMES[key].light as Theme }, { name: `${key} dark`, t: THEMES[key].dark as Theme },
]);

/** Red, green and blue as amounts of light, from 0 to 1. */
const linear = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const times = (rows: number[][], v: number[]) => rows.map((row) => row.reduce((sum, x, i) => sum + x * v[i], 0));

/** Contrast of WCAG 2. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => times([[0.2126, 0.7152, 0.0722]], linear(hex))[0];
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** How people see who cannot tell red from green (Machado, Oliveira and Fernandes 2009). */
const BLIND = {
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
};

/** Lightness, green to red, blue to yellow, each times 100 (OKLab). */
function look(hex: string, blind?: keyof typeof BLIND): number[] {
  const light = blind ? times(BLIND[blind], linear(hex)).map((v) => Math.min(1, Math.max(0, v))) : linear(hex);
  const eye = times([
    [0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005],
  ], light).map(Math.cbrt);
  return times([
    [21.04542553, 79.3617785, -0.40720468], [197.79984951, -242.8592205, 45.05937099], [2.59040371, 78.27717662, -80.8675766],
  ], eye);
}
function difference(a: string, b: string, blind?: keyof typeof BLIND): number {
  const [x, y] = [look(a, blind), look(b, blind)];
  return Math.hypot(...x.map((v, i) => v - y[i]));
}

type Role = Exclude<keyof Theme, 'series'>;
function tooLow(pairs: [Role, Role][], least: number): string[] {
  return palettes.flatMap(({ name, t }) => pairs
    .filter(([front, back]) => contrast(t[front], t[back]) < least)
    .map(([front, back]) => `${name}: ${front} on ${back} ${contrast(t[front], t[back]).toFixed(2)}`));
}

test('the contrast is calculated right', () => {
  assert.equal(contrast('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
});

test('thirteen themes with the same complete set of colors', () => {
  assert.deepEqual(THEME_KEYS, [
    'navy', 'indigo', 'nord', 'solarized', 'gruvbox', 'catppuccin', 'rose_pine', 'dracula',
    'steel', 'ocean', 'violet', 'copper', 'graphite',
  ]);
  const keys = Object.keys(THEMES.steel.light).sort();
  for (const { name, t } of palettes) {
    assert.deepEqual(Object.keys(t).sort(), keys, name);
    assert.deepEqual(Object.values(t).flat().filter((c) => !/^#[0-9A-F]{6}$/.test(c)), [], name);
  }
});

test('every theme has its own name and a short hint', () => {
  for (const what of ['name', 'hint'] as const) assert.equal(new Set(THEME_KEYS.map((k) => THEMES[k][what])).size, THEME_KEYS.length);
  assert.deepEqual(THEME_KEYS.filter((k) => !/^[A-Z][a-z ]{5,34}$/.test(THEMES[k].hint)), []);
});

test('the default is Navy, also for an unknown value, and an old choice stays', () => {
  assert.equal(DEFAULT_THEME, 'navy');
  for (const stored of [null, '', ' ', 'nonsense', 'Steel', 'steel ', 'null', '0', 'toString', '__proto__']) assert.equal(themeKeyOf(stored), 'navy');
  for (const key of THEME_KEYS) assert.equal(themeKeyOf(key), key);
  for (const old of ['steel', 'ocean', 'violet', 'copper', 'graphite']) assert.equal(themeKeyOf(old), old);
  assert.deepEqual([THEMES.navy.light.accent, THEMES.navy.light.card, THEMES.navy.light.background], ['#274468', '#EAEFF5', '#F6F8FB']);
  assert.deepEqual([THEMES.navy.dark.accent, THEMES.navy.dark.card, THEMES.navy.dark.background], ['#A9BFAF', '#263B4E', '#1B2A41']);
  assert.deepEqual([THEMES.steel.light.accent, THEMES.steel.light.ember], ['#1A69E3', '#E4572E']);
  assert.deepEqual([THEMES.steel.dark.accent, THEMES.steel.dark.ember], ['#6CA6FF', '#FF6B4A']);
});

test('the phone decides between light and dark unless the user did', () => {
  for (const stored of [null, '', ' ', 'system', 'Dark', 'dark ', 'auto', 'null', '1', 'toString', '__proto__']) assert.equal(modeOf(stored), 'system');
  assert.deepEqual([modeOf('light'), modeOf('dark')], ['light', 'dark']);
});

test('all text can be read', () => {
  assert.deepEqual(tooLow([
    ['text', 'background'], ['text', 'card'], ['textDim', 'background'], ['textDim', 'card'], ['accent', 'background'], ['accent', 'card'],
    ['danger', 'background'], ['danger', 'card'],
    ['success', 'background'], ['success', 'card'], ['text', 'accentSoft'], ['text', 'emberSoft'], ['text', 'successSoft'],
    ['textDim', 'accentSoft'], ['onAccent', 'accent'], ['onAccent', 'danger'],
  ], 4.5), []);
});

test('edges, icons and chart parts can be seen', () => {
  assert.deepEqual(tooLow([
    ['outline', 'background'], ['outline', 'card'], ['ember', 'background'], ['ember', 'card'], ['ember', 'emberSoft'],
    ['onAccent', 'success'],
  ], 3), []);
});

test('a card without a border can be told from the page', () => {
  // The weakest of Kakei is Catppuccin with 1.076.
  assert.deepEqual(tooLow([['card', 'background']], 1.07), []);
  // On a light page a card is darker, on a dark one it is lighter.
  for (const { name, t } of palettes) assert.equal(look(t.card)[0] > look(t.background)[0], name.endsWith('dark'), name);
});

test('the parts of a chart can be seen and told from their neighbors', () => {
  const bad: string[] = [];
  for (const { name, t } of palettes) {
    assert.deepEqual(t.series.slice(0, 2), [t.accent, name === 'navy dark' ? '#FFBD51' : t.ember], name);
    t.series.forEach((color, i) => {
      if (contrast(color, t.card) < 3) bad.push(`${name}: ${color} on card`);
      if (i === 0) return;
      const before = t.series[i - 1];
      const check = (what: string, value: number, least: number) => {
        if (value < least) bad.push(`${name}: ${before} and ${color}, ${what} ${value.toFixed(1)}`);
      };
      check('difference', difference(before, color), 15);
      for (const blind of ['deutan', 'protan'] as const) check(blind, difference(before, color, blind), 8);
      // The first two belong to the theme. The others also differ in lightness, for a print in gray.
      if (i > 1) check('lightness', Math.abs(look(before)[0] - look(color)[0]), 5);
    });
    // Not only neighbors: lines cross each other.
    t.series.forEach((a, i) => t.series.slice(i + 1).forEach((b) => {
      if (difference(a, b) < 10) bad.push(`${name}: ${a} and ${b} are too similar`);
    }));
  }
  assert.deepEqual(bad, []);
});

test('done and delete are not mistaken for the colors of the theme', () => {
  const pairs: [Role, Role, number][] = [
    ['success', 'accent', 12], ['success', 'ember', 12], ['success', 'accentSoft', 12], ['success', 'danger', 12],
    // Some themes have a red-orange `ember`. Delete always has a word or a picture with it.
    ['danger', 'ember', 10],
  ];
  assert.deepEqual(palettes.flatMap(({ name, t }) => pairs
    .filter(([a, b, least]) => difference(t[a], t[b]) < least)
    .map(([a, b]) => `${name}: ${a} and ${b} ${difference(t[a], t[b]).toFixed(1)}`)), []);
});

test('done stays green and delete red, and every theme has its own main color', () => {
  for (const mode of ['light', 'dark'] as const) {
    const all = THEME_KEYS.map((key) => THEMES[key][mode]);
    for (const t of all) {
      const [, doneRed, doneYellow] = look(t.success);
      const [, deleteRed] = look(t.danger);
      assert.ok(doneRed < -8 && doneYellow > 0, `${t.success} is not green`);
      assert.ok(deleteRed > 12, `${t.danger} is not red`);
      // The same color with small changes, not another one.
      for (const what of ['success', 'danger'] as const) assert.ok(difference(t[what], THEMES.indigo[mode][what]) < 6, `${t[what]} of ${what}`);
    }
    assert.equal(new Set(all.map((t) => t.accent)).size, THEME_KEYS.length);
  }
});
