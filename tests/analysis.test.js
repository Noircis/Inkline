// Harmonic analysis of chord charts (2.26). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AREA_KEYS,
  sanitizeChordAnalysis,
  sanitizeMeasureAnalysis,
  degreeText,
  degreeLabel,
  keyAt,
  nextChord,
  prevChord,
  chordFrom,
  hasAnalysis,
  linkShapes,
} from '../js/analysis.js';
import { KEYS, gridHtml, gridSvg, gridLinks } from '../js/grid.js';
import { sanitizeBlock } from '../js/sanitize.js';

const grid = (measures, key = 'F') => ({
  id: 'g',
  type: 'grid',
  time: '4/4',
  key,
  style: 'Medium Swing',
  tempo: 120,
  measures,
});

// | Gm7 C7 | Fmaj7 | Cm7 F7 | Bbmaj7 |
const sample = () =>
  grid([
    {
      ch: ['Gm7', 'C7'],
      an: [
        { d: 2, ln: 'br' },
        { d: 5, ln: 'ar' },
      ],
    },
    { ch: ['Fmaj7'], an: [{ d: 1 }] },
    {
      ch: ['Cm7', 'F7'],
      an: [
        { d: 2, ln: 'br' },
        { d: 5, of: 4, ln: 'ar' },
      ],
    },
    { ch: ['Bbmaj7'], an: [{ d: 4 }] },
  ]);

test('the keys of a key area are the keys of a chart', () => {
  assert.deepEqual(AREA_KEYS, [...KEYS, ...KEYS.map((k) => k + '-')]);
});

test('sanitize: degrees, accidentals, targets, substitutes, links', () => {
  assert.deepEqual(sanitizeChordAnalysis({ d: 7, a: -1, ln: 'ar' }), { d: 7, a: -1, ln: 'ar' });
  assert.deepEqual(sanitizeChordAnalysis({ d: 2, sub: true, a: 1, of: 2 }), { d: 5, of: 2, sub: true });
  assert.equal(sanitizeChordAnalysis({ d: 8 }), null);
  assert.equal(sanitizeChordAnalysis('V'), null);
  assert.deepEqual(sanitizeChordAnalysis({ d: 5, of: 1, ln: 'zz' }), { d: 5 });
  assert.deepEqual(sanitizeMeasureAnalysis([{ d: 2 }, null, { d: 9 }], 2), [{ d: 2 }]);
  assert.equal(sanitizeMeasureAnalysis([null, null], 2), undefined);
  assert.equal(sanitizeMeasureAnalysis([{ d: 1 }, { d: 5 }], 1).length, 1);
});

test('a chart keeps its analysis through validation', () => {
  const b = sanitizeBlock({
    ...sample(),
    measures: [{ ch: ['Gm7', 'C7'], an: [{ d: 2 }, { d: 5 }], ak: 'Bb' }],
  });
  assert.deepEqual(b.measures[0].an, [{ d: 2 }, { d: 5 }]);
  assert.equal(b.measures[0].ak, 'Bb');
  const bad = sanitizeBlock({ ...sample(), measures: [{ ch: ['C'], an: 'x', ak: 'H' }] });
  assert.equal(bad.measures[0].an, undefined);
  assert.equal(bad.measures[0].ak, undefined);
});

test('minimal writing: case from the chord, ø and °, target from the key', () => {
  const w = (an, c, key = 'F') => degreeLabel(an, c, 'min', key);
  assert.equal(w({ d: 2 }, 'Gm7'), 'ii');
  assert.equal(w({ d: 5 }, 'C7'), 'V');
  assert.equal(w({ d: 1 }, 'Fmaj7'), 'I');
  assert.equal(w({ d: 7 }, 'Em7b5'), 'viiø');
  assert.equal(w({ d: 7, a: 1 }, 'F#dim7'), '♯vii°');
  assert.equal(w({ d: 7, a: -1 }, 'Eb7'), '♭VII');
  assert.equal(w({ d: 5, of: 2 }, 'D7'), 'V/ii');
  assert.equal(w({ d: 5, of: 4 }, 'F7', 'Bb'), 'V/IV');
  assert.equal(w({ d: 5, of: 4 }, 'C7', 'G-'), 'V/iv'); // in a minor key
  assert.equal(w({ d: 5, sub: true, of: 2 }, 'Ab7'), 'subV/ii');
});

test('writing with the quality: uppercase and the quality of the chart', () => {
  const w = (an, c) => degreeText(an, c, 'full', 'F');
  assert.deepEqual(w({ d: 2 }, 'Gm7'), { main: 'II', sup: '−7', of: '' });
  assert.deepEqual(w({ d: 1 }, 'Fmaj7'), { main: 'I', sup: 'Δ7', of: '' });
  assert.deepEqual(w({ d: 5, of: 2 }, 'D7b9'), { main: 'V', sup: '7♭9', of: '/II' });
  assert.deepEqual(w({ d: 5, sub: true }, 'Gb7'), { main: 'subV', sup: '7', of: '' });
});

test('key in force, next and previous chords', () => {
  const b = grid([{ ch: ['Gm7', ''] }, { ch: ['n'] }, { ch: ['C7', 'F'], ak: 'Bb' }, { ch: ['%'] }]);
  assert.equal(keyAt(b, 1), 'F');
  assert.equal(keyAt(b, 3), 'Bb');
  assert.deepEqual(nextChord(b, 0, 0), { m: 2, j: 0 }); // skips '/', N.C.
  assert.deepEqual(nextChord(b, 2, 1), null); // % is not a chord
  assert.deepEqual(prevChord(b, 2, 0), { m: 0, j: 0 });
  assert.deepEqual(chordFrom(b, 1), { m: 2, j: 0 });
  assert.equal(hasAnalysis(b), true);
  assert.equal(hasAnalysis(grid([{ ch: ['C'] }])), false);
});

test('links: from an analyzed chord to the next chord shown', () => {
  const b = sample();
  assert.deepEqual(
    gridLinks(b).map((l) => `${l.kind} ${l.from.m}:${l.from.j}>${l.to.m}:${l.to.j}`),
    ['br 0:0>0:1', 'ar 0:1>1:0', 'br 2:0>2:1', 'ar 2:1>3:0'],
  );
  assert.equal(gridLinks(b, 1).length, 1); // collapsed: only what is shown
});

test('linkShapes: bracket and arrow on a line, split across two lines', () => {
  const a = { x0: 10, x1: 20, y: 50 };
  const z = { x0: 60, x1: 70, y: 50 };
  const br = linkShapes('br', a, z, 0, 300);
  assert.equal(br.length, 1);
  assert.equal(br[0].d, 'M10 50V54H70V50');
  const ar = linkShapes('ar', a, z, 0, 300);
  assert.equal(ar[0].d, 'M22 54H58');
  assert.equal(ar[0].dashed, false);
  assert.equal(linkShapes('sa', a, z, 0, 300)[0].dashed, true);
  const next = { x0: 8, x1: 18, y: 120 };
  const split = linkShapes('ar', { x0: 250, x1: 260, y: 50 }, next, 0, 300);
  assert.equal(split.length, 3);
  assert.equal(split[0].d, 'M262 54H300');
  assert.match(split[1].d, /^M0 124H/);
});

test('gridHtml: degrees under the chords, key area, selection, layer for the links', () => {
  const b = sample();
  b.measures[2].ak = 'Bb';
  const html = gridHtml(b, null, null, 0, { style: 'min', sel: { m: 0, j: 1 } });
  assert.match(html, /class="grid an"/);
  assert.match(html, /data-a="0:0">ii</);
  assert.match(html, /class="gc asel" data-j="1"/);
  assert.match(html, /class="gak">B♭</);
  assert.match(html, /class="glinks"/);
  // No analysis, or no view: the chart as before.
  assert.doesNotMatch(gridHtml(grid([{ ch: ['C'] }]), null, null, 0, { style: 'min' }), /ga|glinks/);
  assert.doesNotMatch(gridHtml(b, null, null), /data-a=/);
});

test('gridSvg: taller lines, degrees and links with the analysis', () => {
  const b = sample();
  const plain = gridSvg(b, 400);
  const an = gridSvg(b, 400, { style: 'full' });
  assert.ok(an.height > plain.height);
  assert.doesNotMatch(plain.svg, /gan|glk/);
  assert.equal((an.svg.match(/class="gan"/g) || []).length, 6);
  assert.equal((an.svg.match(/class="glk/g) || []).length, 6); // 2 brackets, 2 arrows (line + head)
  assert.match(an.svg, />II<tspan[^>]*>−7</);
});
