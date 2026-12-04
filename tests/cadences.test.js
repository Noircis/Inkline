// Catalogue of cadences (2.31). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FAMILIES,
  CADENCES,
  KEYS12,
  cadenceOf,
  cadenceBars,
  parseChart,
  nextKey,
  sanitizeCadenceSettings,
  sanitizeCadenceQuiz,
  nextCadenceQuestion,
} from '../js/cadences.js';
import { chordOk, chordInfo } from '../js/chords.js';
import { generateDictation, sanitizeDictation, chordSymbol, sameChord } from '../js/ear-grid.js';
import { mulberry32 } from '../js/exercise.js';
import fr from '../js/locales/fr.js';
import en from '../js/locales/en.js';

test('the catalogue: every family has cadences, names in both languages', () => {
  assert.equal(FAMILIES.length, 8);
  FAMILIES.forEach((f) => {
    assert.ok(
      CADENCES.some((c) => c.family === f.id),
      f.id,
    );
    for (const L of [fr, en]) assert.ok(L.cad.families[f.id], f.id);
  });
  CADENCES.forEach((c) => {
    for (const L of [fr, en]) assert.ok(L.cad.items[c.id] && L.cad.short[c.id], c.id);
  });
  assert.equal(new Set(CADENCES.map((c) => c.id)).size, CADENCES.length);
});

test('charts: `/` between measures, two chords may share one', () => {
  assert.deepEqual(parseChart('D-7 Bb7 / C^7'), [['D-7', 'Bb7'], ['C^7']]);
  assert.deepEqual(cadenceOf('coltrane').chart.split('/').length, 4);
});

test('every cadence in every key: real chords, the same intervals as in C', () => {
  CADENCES.forEach((c) => {
    const inC = cadenceBars(c, 'C').flat();
    KEYS12.forEach((k, semis) => {
      const bars = cadenceBars(c, k).flat();
      assert.equal(bars.length, inC.length);
      bars.forEach((sym, i) => {
        assert.ok(chordOk(sym), `${c.id} in ${k}: ${sym}`);
        assert.equal(chordInfo(sym).root, (chordInfo(inC[i]).root + semis) % 12, `${c.id} in ${k}`);
      });
    });
  });
  assert.deepEqual(cadenceBars(cadenceOf('major'), 'Bb'), [['C-7'], ['F7'], ['Bb^7']]);
  assert.deepEqual(cadenceBars(cadenceOf('phrygian'), 'E'), [['F^7'], ['E^7']]);
});

test('chaining the keys: down a fifth, chromatic, random never the same', () => {
  assert.equal(nextKey('C', 'fourths'), 'F');
  assert.equal(nextKey('F', 'fourths'), 'Bb');
  assert.equal(nextKey('B', 'chromatic'), 'C');
  assert.equal(nextKey('D', 'none'), 'D');
  const r = mulberry32(2);
  for (let i = 0; i < 50; i++) assert.notEqual(nextKey('Eb', 'random', r), 'Eb');
});

test('settings and quiz questions', () => {
  assert.deepEqual(sanitizeCadenceSettings({ key: 'H', chain: 'x', tempo: 999, analysis: 1 }), {
    key: 'C',
    chain: 'none',
    tempo: 240,
    analysis: false,
  });
  assert.deepEqual(sanitizeCadenceQuiz({ set: ['coltrane'] }).set, ['major', 'minor', 'mixed']);
  const s = sanitizeCadenceQuiz({ set: ['ladybird', 'coltrane'], fixed: false });
  const r = mulberry32(8);
  for (let i = 0; i < 40; i++) {
    const q = nextCadenceQuestion(s, {}, r);
    assert.ok(s.set.includes(q.answer));
    assert.deepEqual(q.bars, cadenceBars(cadenceOf(q.answer), q.key));
  }
});

test('dictation level 6: a cadence of the catalogue, the same chords', () => {
  const r = mulberry32(21);
  for (let i = 0; i < 100; i++) {
    const d = generateDictation(sanitizeDictation({ level: 6, fixed: false }), r);
    const flat = d.bars.flat().map((c) => chordSymbol(c, d.key));
    const match = CADENCES.some((c) => {
      const bars = cadenceBars(c, d.key).flat();
      return bars.length === flat.length && bars.every((sym, k) => sameChord(sym, flat[k]));
    });
    assert.ok(match, `${d.key}: ${flat.join(' ')}`);
  }
});
