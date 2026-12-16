// Tests for ABC import (2.37).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAbc, readKey, readMeter, readTempo, looksLikeAbc } from '../js/abc.js';
import { tuneToBlocks, respell, splitDuration } from '../js/abc-staff.js';
import { resolveMidis } from '../js/pitch.js';
import { scoreMeasures, scorePlayOrder, endingSpans } from '../js/score.js';

/** Blocks of the first tune of a text. */
const blocksOf = (abc) => tuneToBlocks(parseAbc(abc)[0]).blocks;

/** Items of the first staff, keeping only the given fields. */
const pick = (items, keys) =>
  items.map((it) => Object.fromEntries(keys.filter((k) => it[k] !== undefined).map((k) => [k, it[k]])));

test('header fields: key, meter, tempo', () => {
  assert.deepEqual(readKey('Gm'), { ks: -2, name: 'Gm', clef: null });
  assert.deepEqual(readKey('Bb'), { ks: -2, name: 'Bb', clef: null });
  assert.equal(readKey('D dor').ks, 0);
  assert.equal(readKey('F#m').ks, 3);
  assert.equal(readKey('A mix').ks, 2);
  assert.equal(readKey('C clef=bass').clef, 'bass');
  assert.equal(readKey('none').ks, 0);
  assert.deepEqual(readMeter('C'), { num: 4, den: 4 });
  assert.deepEqual(readMeter('2+2+3/8'), { num: 7, den: 8 });
  assert.equal(readMeter('none'), null);
  assert.equal(readTempo('1/4=132', 0.5), 132);
  assert.equal(readTempo('"Allegro" 3/8=80', 0.5), 120);
  assert.equal(readTempo('100', 0.5), 50);
  assert.ok(looksLikeAbc('X:1\nK:C\nCDE'));
  assert.ok(!looksLikeAbc('irealb://...'));
});

test('a tunebook gives one tune per X:, with title and composer', () => {
  const tunes = parseAbc(
    '%comment\nX:1\nT:One\nT:Subtitle\nC:Monk\nK:C\nCDEF|\n\nX:2\nT:Two\nK:G\nGABc|\nX:3\nT:No music\nK:C\n',
  );
  assert.equal(tunes.length, 2);
  assert.equal(tunes[0].title, 'One');
  assert.equal(tunes[0].composer, 'Monk');
  assert.equal(tunes[1].key, 'G');
  // A tune without X: but with a K: line.
  assert.equal(parseAbc('T:Lone\nK:C\nCDE').length, 1);
});

test('pitches: octaves, key signature, accidentals holding in the measure', () => {
  // G major: F is sharp. ^ in the measure holds for the same note only, not past the barline.
  const [b] = blocksOf("X:1\nL:1/4\nK:G\nC c c' B, | F =F F ^c | c F2 z |");
  assert.equal(b.ks, 1);
  const midis = resolveMidis(b);
  assert.deepEqual(midis.slice(0, 4), [60, 72, 84, 59]);
  assert.deepEqual(midis.slice(4, 8), [66, 65, 65, 73]);
  assert.deepEqual(midis.slice(8, 10), [72, 66]);
  // Double accidentals are spelled on the next letter.
  assert.deepEqual(respell(3, 2), { dia: 4, alt: 0 }); // F𝄪 = G
  assert.deepEqual(respell(2, 2), { dia: 3, alt: 1 }); // E𝄪 = F♯
  assert.deepEqual(respell(6, -2), { dia: 5, alt: 0 }); // B𝄫 = A
});

test('lengths, broken rhythm, triplets, ties and odd durations', () => {
  const [b] = blocksOf('X:1\nM:4/4\nL:1/8\nK:C\nA>B c2 (3cde f/g/ | a5 z3 |');
  assert.deepEqual(pick(b.items, ['d', 'dot', 'tup', 'tie', 'r']), [
    { d: '8', dot: true },
    { d: '16' },
    { d: 'q' },
    { d: '8', tup: 3 },
    { d: '8', tup: 3 },
    { d: '8', tup: 3 },
    { d: '16' },
    { d: '16' },
    { d: 'h', tie: true },
    { d: '8' },
    { d: 'q', dot: true, r: true },
  ]);
  assert.deepEqual(splitDuration(2.5).values, [{ d: 'h' }, { d: '8' }]);
  assert.equal(splitDuration(0.125).short, true);
});

test('chords, chord symbols and annotations', () => {
  const [b] = blocksOf('X:1\nL:1/4\nK:C\n"Cmaj7"[CEGB] "^intro""G7"z "Dm7;G7"D2 |');
  assert.equal(b.items[0].c, 'Cmaj7');
  assert.equal(b.items[0].s, -2);
  assert.deepEqual(
    b.items[0].x.map((h) => h.s),
    [0, 2, 4],
  );
  assert.equal(b.items[1].c, 'G7');
  assert.equal(b.items[2].c, 'Dm7');
});

test('barlines, repeats and endings', () => {
  const [b] = blocksOf('X:1\nL:1/1\nK:C\n|: C | D |1 E :|2 F || G |]');
  const ms = scoreMeasures(b);
  assert.deepEqual(
    ms.map((m) => [m.type || '', !!m.rs, m.end || 0]),
    [
      ['single', true, 0],
      ['single', false, 0],
      ['rep', false, 1],
      ['double', false, 2],
      ['final', false, 0],
    ],
  );
  assert.deepEqual(scorePlayOrder(ms), [0, 1, 2, 0, 1, 3, 4]);
  assert.equal(endingSpans(ms).length, 2);
  // "::" ends a repeat and starts the next one.
  const [c] = blocksOf('X:1\nL:1/1\nK:C\nC :: D :|');
  assert.equal(c.items[0].bar, 'rep');
  assert.equal(c.items[1].rs, true);
});

test('pickup and free meter keep the measures of the file', () => {
  const [b] = blocksOf('X:1\nM:4/4\nL:1/4\nK:C\nG | c2 c2 | c4 |]');
  assert.equal(b.items[0].bar, 'single'); // the pickup closes its measure
  assert.equal(b.items[2].bar, undefined); // a full measure needs no explicit barline
  assert.equal(scoreMeasures(b).length, 3);
});

test('voices become staves, clefs written or guessed, key changes split blocks', () => {
  const abc =
    'X:1\nM:3/4\nL:1/4\nK:F\nV:1\nc d e|\nV:2\nC, D, E,|\n[V:1] [K:G] f g a|\n[V:2] [K:G] F, G, A,|';
  const blocks = blocksOf(abc);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].time, '3/4');
  assert.equal(blocks[0].ks, -1);
  assert.equal(blocks[0].clef, 'treble');
  assert.equal(blocks[0].more.length, 1);
  assert.equal(blocks[0].more[0].clef, 'bass');
  assert.equal(blocks[1].ks, 1);
  assert.equal(blocks[1].more[0].ks, 1);
  // Five voices: the fifth is dropped and counted.
  const five = 'X:1\nK:C\n' + [1, 2, 3, 4, 5].map((v) => `V:${v}\nC|`).join('\n');
  const t = parseAbc(five)[0];
  assert.equal(t.voices.length, 4);
  assert.equal(t.ignored.voices, 1);
});

test('what cannot be shown is counted', () => {
  const t = parseAbc('X:1\nM:6/4\nL:1/4\nK:C\n!trill!c ~d {g}e (5cdefg c//c// |\nw: la la\n')[0];
  const { ignored } = tuneToBlocks(t);
  assert.equal(ignored.lyrics, 1);
  assert.equal(ignored.deco, 2);
  assert.equal(ignored.grace, 1);
  assert.equal(ignored.tuplets, 1);
  assert.equal(ignored.meter, 1);
  assert.equal(ignored.short, 5); // the quintuplet notes, shorter than a sixteenth
});
