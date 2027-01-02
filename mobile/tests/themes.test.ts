import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_THEME, THEME_KEYS, THEMES, themeKeyOf, type Theme } from '../src/themes.ts';

const palettes = THEME_KEYS.flatMap((key) => [
  { name: `${key} light`, t: THEMES[key].light as Theme }, { name: `${key} dark`, t: THEMES[key].dark as Theme },
]);

/** Contrast of WCAG 2. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function tooLow(pairs: [keyof Theme, keyof Theme][], least: number): string[] {
  return palettes.flatMap(({ name, t }) => pairs
    .filter(([front, back]) => contrast(t[front], t[back]) < least)
    .map(([front, back]) => `${name}: ${front} on ${back} ${contrast(t[front], t[back]).toFixed(2)}`));
}

test('the contrast is calculated right', () => {
  assert.equal(contrast('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
});

test('five themes with the same complete set of colors', () => {
  assert.deepEqual(THEME_KEYS, ['steel', 'ocean', 'violet', 'copper', 'graphite']);
  const keys = Object.keys(THEMES.steel.light).sort();
  for (const { name, t } of palettes) {
    assert.deepEqual(Object.keys(t).sort(), keys, name);
    assert.deepEqual(Object.values(t).filter((c) => !/^#[0-9A-F]{6}$/.test(c)), [], name);
  }
});

test('the default is as before, also for an unknown value', () => {
  assert.equal(DEFAULT_THEME, 'steel');
  for (const stored of [null, '', 'nonsense', 'Steel', 'toString']) assert.equal(themeKeyOf(stored), 'steel');
  assert.equal(themeKeyOf('violet'), 'violet');
  assert.deepEqual([THEMES.steel.light.accent, THEMES.steel.light.ember, THEMES.steel.light.background], ['#1F6FEB', '#E4572E', '#F6F7F9']);
  assert.deepEqual([THEMES.steel.dark.accent, THEMES.steel.dark.ember, THEMES.steel.dark.background], ['#6CA6FF', '#FF6B4A', '#101214']);
});

test('all text can be read', () => {
  assert.deepEqual(tooLow([
    ['text', 'background'], ['text', 'card'], ['textDim', 'background'], ['textDim', 'card'], ['accent', 'background'], ['accent', 'card'],
    ['danger', 'background'], ['danger', 'card'], ['text', 'accentSoft'], ['text', 'emberSoft'], ['text', 'successSoft'],
    ['textDim', 'accentSoft'], ['onAccent', 'accent'],
    // The default keeps the blue that was chosen before. On cards it reaches 4.5.
  ], 4.5), ['steel light: accent on background 4.32']);
});

test('edges, icons and chart parts can be seen', () => {
  assert.deepEqual(tooLow([
    ['outline', 'background'], ['outline', 'card'], ['ember', 'background'], ['ember', 'card'], ['ember', 'emberSoft'],
    ['success', 'background'], ['success', 'card'],
  ], 3), []);
});

test('done and delete look the same in every theme, and every theme has its own main color', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const name of ['success', 'danger'] as const) assert.equal(new Set(THEME_KEYS.map((k) => THEMES[k][mode][name])).size, 1);
    assert.equal(new Set(THEME_KEYS.map((k) => THEMES[k][mode].accent)).size, THEME_KEYS.length);
  }
});
