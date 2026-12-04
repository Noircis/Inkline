// Chart dictation (2.30). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  DICTATION_KEYS,
  sanitizeDictation,
  sanitizeBest,
  answersWithChords,
  levelVocabulary,
  generateDictation,
  chordSymbol,
  degreeChordLabel,
  sameChord,
  voiceChord,
  dictationNotes,
  checkDictation,
} from '../js/ear-grid.js';
import { mulberry32 } from '../js/exercise.js';
import { chordInfo } from '../js/chords.js';

test('sanitize: defaults, bounds; chords only from level 4', () => {
  assert.deepEqual(sanitizeDictation(null), { level: 1, answer: 'degrees', fixed: true, tempo: 80 });
  assert.deepEqual(sanitizeDictation({ level: 9, answer: 'chords', fixed: false, tempo: 400 }), {
    level: 1,
    answer: 'chords',
    fixed: false,
    tempo: 160,
  });
  assert.equal(answersWithChords(sanitizeDictation({ level: 3 })), false);
  assert.equal(answersWithChords(sanitizeDictation({ level: 4 })), true);
  assert.deepEqual(sanitizeBest({ 1: 4, 2: 9, 7: 1, 3: 'x' }), { 1: 4 });
});

test('symbols in a key, labels of degrees', () => {
  assert.equal(chordSymbol({ deg: 2, q: '-7' }, 'Bb'), 'C-7');
  assert.equal(chordSymbol({ deg: 4, q: '7' }, 'G'), 'B7');
  assert.equal(chordSymbol({ deg: 11, q: 'h7' }, 'D'), 'C#h7');
  assert.equal(chordSymbol({ deg: 3, q: '^7' }, 'Eb'), 'Gb^7');
  assert.equal(degreeChordLabel({ deg: 2, q: '-7' }), 'ii−7');
  assert.equal(degreeChordLabel({ deg: 7, q: '' }), 'V');
  assert.equal(degreeChordLabel({ deg: 11, q: 'h7' }), 'viiø7');
  assert.deepEqual(levelVocabulary(1).map(degreeChordLabel), ['I', 'IV', 'V']);
});

test('every level: its length, real chords, a sensible ending', () => {
  const r = mulberry32(12);
  LEVELS.forEach((l) => {
    for (let i = 0; i < 200; i++) {
      const d = generateDictation(sanitizeDictation({ level: l.id, fixed: false }), r);
      if (l.bars) assert.equal(d.bars.length, l.bars, `level ${l.id}`);
      else assert.ok(d.bars.length >= 2 && d.bars.length <= 8);
      assert.ok(DICTATION_KEYS.includes(d.key));
      d.bars.forEach((bar) => {
        assert.ok(bar.length >= 1 && bar.length <= 2);
        bar.forEach((c) => assert.ok(chordInfo(chordSymbol(c, d.key)), chordSymbol(c, d.key)));
      });
      if (l.id === 6) continue; // a cadence of the catalogue may end anywhere
      const last = d.bars[d.bars.length - 1];
      assert.ok([0, 7].includes(last[last.length - 1].deg), `level ${l.id} ends on I or V`);
      if (l.id <= 2) {
        const vocab = levelVocabulary(l.id);
        d.bars.flat().forEach((c) =>
          assert.ok(
            vocab.some((x) => x.deg === c.deg && x.q === c.q),
            `level ${l.id}: ${degreeChordLabel(c)}`,
          ),
        );
      }
      if (l.id === 4)
        assert.ok(
          d.bars.flat().some((c) => c.q === '7' && c.deg !== 7),
          'a secondary dominant',
        );
    }
  });
});

test('same chord: whatever the spelling of the quality', () => {
  assert.ok(sameChord('C^7', 'Cmaj7'));
  assert.ok(sameChord('D-7', 'Dm7'));
  assert.ok(sameChord('Bh7', 'Bm7b5'));
  assert.ok(!sameChord('C^7', 'C7'));
  assert.ok(!sameChord('C6', 'A-7')); // same notes, another root
  assert.ok(!sameChord(undefined, 'C'));
});

test('sound: bass under the chord, beats of each chord, bass alone for a hint', () => {
  const v = voiceChord({ deg: 9, q: '-7' }, 'C');
  assert.equal(v.bass % 12, 9);
  assert.ok(v.bass < v.upper[0]);
  const d = {
    key: 'C',
    bars: [
      [{ deg: 0, q: '^7' }],
      [
        { deg: 2, q: '-7' },
        { deg: 7, q: '7' },
      ],
    ],
  };
  const ev = dictationNotes(d, 60);
  // Measure 1: bass on 1 and 3, chord; measure 2: two chords of two beats.
  assert.deepEqual(
    ev.map((e) => e.at),
    [0, 2, 0, 4, 4, 6, 6],
  );
  assert.ok(dictationNotes(d, 60, 1, 1, true).every((e) => e.midi.length === 1));
});

test('checking: chord by chord, a measure with the wrong count is wrong', () => {
  const d = {
    key: 'F',
    bars: [
      [
        { deg: 2, q: '-7' },
        { deg: 7, q: '7' },
      ],
      [{ deg: 0, q: '^7' }],
    ],
  };
  assert.deepEqual(checkDictation(d, [['Gm7', 'C7'], ['Fmaj7']]), [[true, true], [true]]);
  assert.deepEqual(checkDictation(d, [['Gm7', 'C7b9'], ['F6']]), [[true, false], [false]]);
  assert.deepEqual(checkDictation(d, [['Gm7'], []]), [[false, false], [false]]);
});
