// Proposed analysis of chord charts (2.27). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proposeAnalysis, applyAnalysis } from '../js/auto-analysis.js';
import { degreeLabel, keyAt } from '../js/analysis.js';
import { chordInfo } from '../js/chords.js';

/** A chart from text: measures separated by `|`. */
const chart = (key, txt) => ({
  id: 'g',
  type: 'grid',
  key,
  time: '4/4',
  style: 'Medium Swing',
  tempo: 120,
  measures: txt.split('|').map((m) => ({ ch: m.trim().split(/\s+/) })),
});

const LINK = { br: '⌐', ar: '→', sa: '⇢' };

/** Proposes, applies, then reads back: `[area] chord=degree+link` per measure. */
function read(b) {
  applyAnalysis(b, proposeAnalysis(b));
  return b.measures.map(
    (m, i) =>
      (m.ak ? `[${m.ak}] ` : '') +
      m.ch
        .map((c, j) => {
          const a = m.an && m.an[j];
          return a ? degreeLabel(a, c, 'min', keyAt(b, i)) + (a.ln ? LINK[a.ln] : '') : '?';
        })
        .join(' '),
  );
}

test('chordInfo: root and family', () => {
  const k = (c) => chordInfo(c).kind;
  assert.deepEqual(chordInfo('Bb7/D'), { root: 10, kind: 'dom' });
  assert.equal(k('C6'), 'maj');
  assert.equal(k('Cadd9'), 'maj');
  assert.equal(k('C69'), 'maj');
  assert.equal(k('C9'), 'dom');
  assert.equal(k('C7sus4'), 'dom');
  assert.equal(k('Cm7b5'), 'half');
  assert.equal(k('C-7'), 'min');
  assert.equal(k('Cdim7'), 'dim');
  assert.equal(k('C+'), 'aug');
  assert.equal(chordInfo('H7'), null);
});

test('blues: I and IV stay, ii-V of IV, passing diminished, turnaround', () => {
  const b = chart('F', 'F7 | Bb7 | F7 | Cm7 F7 | Bb7 | Bdim7 | F7 | D7 | Gm7 | C7 | F7 D7 | Gm7 C7');
  assert.deepEqual(read(b), [
    'I',
    'IV',
    'I',
    'ii/IV⌐ V/IV→',
    'IV',
    '♯iv°',
    'I',
    'V/ii→',
    'ii⌐',
    'V→',
    'I V/ii→',
    'ii⌐ V',
  ]);
});

test('Autumn Leaves: key areas B♭ and G minor', () => {
  const b = chart('G-', 'Cm7 | F7 | Bbmaj7 | Ebmaj7 | Am7b5 | D7 | Gm6 | Gm6');
  assert.deepEqual(read(b), ['[Bb] ii⌐', 'V→', 'I', 'IV', '[G-] iiø⌐', 'V→', 'i', 'i']);
});

test('All the Things You Are: modulations, an area may start before its ii', () => {
  const b = chart(
    'Ab',
    'Fm7 | Bbm7 | Eb7 | Abmaj7 | Dbmaj7 | G7 | Cmaj7 | Cmaj7 | Cm7 | Fm7 | Bb7 | Ebmaj7 | Abmaj7 | D7 | Gmaj7 | Gmaj7',
  );
  const r = read(b);
  assert.equal(r[0], 'vi');
  assert.equal(r[5], '[C] V→');
  assert.equal(r[8], '[Eb] vi');
  assert.deepEqual(r.slice(9, 12), ['ii⌐', 'V→', 'I']);
  assert.equal(r[13], '[G] V→');
});

test('a key that does not last is no key area: secondary dominant instead', () => {
  const b = chart('C', 'Cmaj7 | A7 | Dm7 | G7 | Cmaj7');
  assert.deepEqual(read(b), ['I', 'V/ii→', 'ii⌐', 'V→', 'I']);
  assert.equal(
    b.measures.some((m) => m.ak),
    false,
  );
});

test('tritone substitutes, ii before a subV, unresolved ii-V', () => {
  const b = chart('C', 'Dm7 Db7 | Cmaj7 | Dm7 G7 | Em7 Ebm7');
  assert.deepEqual(read(b), ['ii⌐ subV⇢', 'I', 'ii⌐ V', 'iii ♭iii']);
  const s = chart('C', 'Cmaj7 Eb7 | Dm7');
  assert.deepEqual(read(s), ['I subV/ii⇢', 'ii']);
});

test('what the user wrote is kept; a second ✨ adds nothing', () => {
  const b = chart('C', 'Dm7 G7 | Cmaj7 | Am7 | D7');
  b.measures[0].an = [{ d: 4 }];
  b.measures[2].ak = 'G';
  const p = proposeAnalysis(b);
  assert.equal(
    p.chords.some((c) => c.m === 0 && c.j === 0),
    false,
  );
  applyAnalysis(b, p);
  assert.deepEqual(b.measures[0].an[0], { d: 4 });
  assert.equal(b.measures[2].ak, 'G');
  assert.equal(keyAt(b, 3), 'G');
  const again = proposeAnalysis(b);
  assert.deepEqual([again.chords.length, again.areas.length], [0, 0]);
});
