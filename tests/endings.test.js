// Tests for 1st and 2nd endings on staves (2.37).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segmentMeasures } from '../js/rhythm.js';
import { scoreMeasures, scorePlayOrder, endingSpans, shareBarline } from '../js/score.js';
import { layout, bandAt } from '../js/layout.js';
import { staffSvg } from '../js/render-staff.js';
import { sanitizeBlock } from '../js/sanitize.js';
import { normalizeStaff } from '../js/measure-fit.js';

/** A whole note at position s, with extra fields. */
const w = (extra = {}) => ({ d: 'w', s: 4, ...extra });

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

/** |: A | B |1 C :|2 D || E */
const AABA = () =>
  block([w({ rs: true }), w(), w({ end: 1, bar: 'rep' }), w({ end: 2, bar: 'double' }), w()]);

test('an ending opens a new measure and is carried by it', () => {
  const ms = segmentMeasures(
    [
      { d: 'h', s: 4 },
      { d: 'h', s: 4, end: 1 },
      { d: 'h', s: 4 },
    ],
    '4/4',
  );
  assert.equal(ms.length, 2);
  assert.deepEqual(ms[0].idx, [0]);
  assert.equal(ms[0].full, true);
  assert.equal(ms[1].end, 1);
  assert.equal(ms[0].end, undefined);
});

test('play order: the 2nd pass jumps from the 1st ending to the 2nd', () => {
  assert.deepEqual(scorePlayOrder(scoreMeasures(AABA())), [0, 1, 2, 0, 1, 3, 4]);
  // Without a 2nd ending, the 1st one is played again.
  const lone = block([w({ rs: true }), w({ end: 1, bar: 'rep' }), w()]);
  assert.deepEqual(scorePlayOrder(scoreMeasures(lone)), [0, 1, 0, 1, 2]);
  // Plain repeats keep their old order.
  const two = block([w({ bar: 'rep' }), w({ rs: true }), w({ bar: 'rep' })]);
  assert.deepEqual(scorePlayOrder(scoreMeasures(two)), [0, 0, 1, 2, 1, 2]);
  // A later section starts afresh: its own 1st ending is played on its 1st pass.
  const b = block([
    w({ rs: true }),
    w({ end: 1, bar: 'rep' }),
    w({ end: 2 }),
    w({ rs: true }),
    w({ end: 1, bar: 'rep' }),
    w({ end: 2, bar: 'final' }),
  ]);
  assert.deepEqual(scorePlayOrder(scoreMeasures(b)), [0, 1, 0, 2, 3, 4, 3, 5]);
});

test('ending spans: until a strong barline, a 2nd ending as long as the 1st', () => {
  assert.deepEqual(endingSpans(scoreMeasures(AABA())), [
    { n: 1, from: 2, to: 2, closed: true },
    { n: 2, from: 3, to: 3, closed: false },
  ]);
  // Two-measure 1st ending; the 2nd ending (single barlines after it) takes two measures too.
  const b = block([w({ rs: true }), w({ end: 1 }), w({ bar: 'rep' }), w({ end: 2 }), w(), w(), w()]);
  assert.deepEqual(endingSpans(scoreMeasures(b)), [
    { n: 1, from: 1, to: 2, closed: true },
    { n: 2, from: 3, to: 4, closed: false },
  ]);
  // A 2nd ending closed by an end repeat gets the right hook.
  const c = block([w({ rs: true }), w({ end: 1, bar: 'rep' }), w({ end: 2, bar: 'rep' })]);
  assert.equal(endingSpans(scoreMeasures(c))[1].closed, true);
});

test('layout: room above the staff only when there are endings, brackets cut at line breaks', () => {
  const plain = layout(block([w(), w()]), 360);
  const L = layout(AABA(), 360);
  assert.equal(L.SH - plain.SH, 18);
  assert.equal(L.parts[0].off, 18);
  assert.equal(plain.voltas.length, 0);
  assert.equal(L.voltas.length, 2);
  assert.deepEqual(
    L.voltas.map((v) => [v.n, v.first, v.close]),
    [
      [1, true, true],
      [2, true, false],
    ],
  );
  // The bracket room belongs to the first staff for hit testing.
  assert.equal(bandAt(L, 2).k, 0);
  // A long ending crossing a line break: two pieces, the number on the first one only.
  const long = block([w({ end: 1 }), w(), w(), w(), w(), w(), w(), w({ bar: 'rep' })]);
  const LL = layout(long, 360);
  assert.ok(LL.voltas.length >= 2);
  assert.equal(LL.voltas.filter((v) => v.first).length, 1);
  assert.equal(LL.voltas.filter((v) => v.close).length, 1);
  assert.equal(LL.voltas[LL.voltas.length - 1].close, true);
  const { svg } = staffSvg(AABA(), 360);
  assert.equal((svg.match(/class="volt"/g) || []).length, 2);
});

test('sanitize keeps 1 and 2 only; refit keeps the ending on the first piece', () => {
  const b = sanitizeBlock(block([w({ end: 1 }), w({ end: 3 }), w({ end: 'x' })]));
  assert.deepEqual(
    b.items.map((it) => it.end),
    [1, undefined, undefined],
  );
  // A dotted half then a half with the ending: the ending starts a new measure, nothing is split.
  const items = [
    { d: 'h', dot: true, s: 4 },
    { d: 'h', s: 4, end: 2 },
  ];
  const out = normalizeStaff(items, '4/4').items;
  assert.equal(out.length, 2);
  assert.equal(out[1].end, 2);
});

test('shareBarline copies the ending to the other staves', () => {
  const b = block([w({ end: 1 }), w()], [{ clef: 'bass', items: [w(), w()] }]);
  shareBarline(b, 0, 0);
  assert.equal(b.more[0].items[0].end, 1);
  delete b.items[0].end;
  shareBarline(b, 0, 0);
  assert.equal(b.more[0].items[0].end, undefined);
});
