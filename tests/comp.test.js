// Tests for chord symbols played under a staff (2.39).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreEvents, chordTimeline } from '../js/score.js';
import { sanitizeBlock } from '../js/sanitize.js';

/** A one-staff 4/4 block. */
const block = (items, more) => ({
  id: 'b',
  type: 'staff',
  clef: 'treble',
  time: '4/4',
  tempo: 100,
  swing: false,
  items,
  ...(more ? { more } : {}),
});

const spans = (b) => {
  const { events, total } = scoreEvents(b);
  return chordTimeline(b, events, total).map((s) => [s.name, s.start, s.end]);
};

test('each chord symbol sounds until the next one', () => {
  const b = block([
    { d: 'h', s: 4, c: 'Cm7' },
    { d: 'h', s: 4, c: 'F7' },
    { d: 'q', r: true },
    { d: 'q', s: 2 },
    { d: 'h', s: 2, c: 'BbMaj7' },
  ]);
  assert.deepEqual(spans(b), [
    ['Cm7', 0, 2],
    ['F7', 2, 6], // a rest does not stop it
    ['BbMaj7', 6, 8],
  ]);
});

test('repeats replay the chords; a tied note does not restart one', () => {
  const b = block([
    { d: 'h', s: 4, c: 'C', tie: true },
    { d: 'h', s: 4, c: 'C', bar: 'rep' },
  ]);
  assert.deepEqual(spans(b), [
    ['C', 0, 4],
    ['C', 4, 8],
  ]);
});

test('two staves: one chord per time, the first staff wins', () => {
  const b = block([{ d: 'w', s: 4, c: 'G7' }], [{ clef: 'bass', items: [{ d: 'w', s: 4, c: 'Db7' }] }]);
  assert.deepEqual(spans(b), [['G7', 0, 4]]);
  const c = block([{ d: 'w', s: 4 }], [{ clef: 'bass', items: [{ d: 'w', s: 4, c: 'Db7' }] }]);
  assert.deepEqual(spans(c), [['Db7', 0, 4]]);
});

test('noComp is kept only when true', () => {
  assert.equal(sanitizeBlock(block([], undefined)).noComp, undefined);
  assert.equal(sanitizeBlock({ ...block([]), noComp: true }).noComp, true);
  assert.equal(sanitizeBlock({ ...block([]), noComp: 1 }).noComp, undefined);
});
