// Axiom A28: one set of colors, sizes, corners and shadows, readable in both themes. See AXIOMS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, filesIn, read } from './code.js';

const BASE = 'css/base.css';
const SHEETS = filesIn('css').filter((p) => p.endsWith('.css') && !p.endsWith('fonts.css'));
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Sizes that belong to the music: chords, measure numbers, marks of a chart, the tempo and its unit, the 3 of a triplet, the bar of a phrase. */
const MUSIC = {
  'css/staff.css': 4,
  'css/grid.css': 11,
  'css/practice.css': 4,
  'css/metronome.css': 8,
};

/** Declarations of a property in a stylesheet. */
const values = (css, prop) =>
  [...css.matchAll(new RegExp(`[\\s;{]${prop}:\\s*([^;}]+)`, 'g'))].map((m) => m[1]);

test('A28: no color, corner or floating shadow outside the tokens', () => {
  const bad = [];
  for (const p of SHEETS) {
    let css = strip(read(p));
    if (p === BASE) css = css.replace(/^(\s*)--[\w-]+:[^;]+;/gm, '');
    // Black with some transparency is allowed for veils, masks and nothing else.
    const colors = css.match(/#[0-9a-f]{3,8}\b(?=[^{}]*[;}])|rgba?\([^)]*\)/gi) || [];
    bad.push(...colors.filter((c) => c !== '#000' && !/^rgb\(0 0 0 \//.test(c)).map((c) => `${p}: ${c}`));
    bad.push(
      ...values(css, 'border-radius')
        .filter(
          (v) =>
            /\d/.test(v.replace(/var\([^)]*\)( - 2px)?/g, '')) &&
            !/^(50%|0)$|^var\(--r-l\) var\(--r-l\) 0 0$/.test(v),
        )
        .map((v) => `${p}: radius ${v}`),
    );
    bad.push(
      ...values(css, 'box-shadow')
        .filter((v) => v.includes('rgb'))
        .map((v) => `${p}: shadow ${v}`),
    );
  }
  assert.deepEqual(bad, []);
});

test('A28: text sizes come from the scale, except those of the music', () => {
  const left = {};
  for (const p of SHEETS) {
    const n = values(strip(read(p)), 'font-size').filter((v) => /px$/.test(v)).length;
    if (n) left[p] = n;
  }
  assert.deepEqual(left, MUSIC);
});

test('A28: every token used is defined', () => {
  const text = [...SHEETS.map(read), read('index.html'), ...[...MODULES.values()].map((m) => m.code)].join(
    '\n',
  );
  const defined = new Set([...text.matchAll(/(--[a-z][\w-]*)['"]?\s*[:,]/g)].map((m) => m[1]));
  const used = new Set([...text.matchAll(/var\((--[a-z][\w-]*)\)/g)].map((m) => m[1]));
  assert.deepEqual(
    [...used].filter((v) => !defined.has(v)),
    [],
  );
});

test('A28: text can be read on its backgrounds, in both themes', () => {
  const css = strip(read(BASE));
  const tokens = (block) =>
    Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const blocks = css
    .split('}')
    .filter((b) => /--bg: #/.test(b))
    .map(tokens);
  assert.equal(blocks.length, 3);
  assert.deepEqual(blocks[1], blocks[2], 'the two dark themes are the same');
  const lum = (hex) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const PAIRS = [
    ...['ink', 'muted', 'accent', 'danger'].flatMap((c) => [
      [c, 'bg'],
      [c, 'surface'],
    ]),
    ['ink', 'fill'],
    ['muted', 'fill'],
    ['ink', 'accent-soft'],
    ['muted', 'accent-soft'],
    ['accent', 'accent-soft'],
    ['surface', 'accent'],
    ['surface', 'danger'],
  ];
  const bad = blocks
    .slice(0, 2)
    .flatMap((b, i) =>
      PAIRS.map(([a, c]) => [`${i ? 'dark' : 'light'}: ${a} on ${c}`, ratio(b[a], b[c])]).filter(
        ([, r]) => r < 4.5,
      ),
    );
  assert.deepEqual(bad, []);
});
