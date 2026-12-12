// Tests for rhythm practice (2.3): generating and writing placements.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  combinations,
  placementItems,
  placementSeries,
  seriesMeasure,
  seriesBlock,
  SLOTS,
} from '../js/placements.js';
import { qlen } from '../js/model.js';

const write = (pos) =>
  placementItems(pos)
    .map((it) => (it.r ? 'r' : '') + it.d)
    .join(' ');

test('combinations: number of placements = binomial coefficient', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 8].map((k) => combinations(SLOTS, k).length),
    [1, 8, 28, 56, 70, 56, 1],
  );
  assert.deepEqual(combinations(4, 2), [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ]);
  assert.deepEqual(combinations(3, 4), []);
});

test('one note: the 8 measures of the example', () => {
  assert.deepEqual(combinations(SLOTS, 1).map(write), [
    'q rq rh',
    'r8 8 rq rh',
    'rq q rh',
    'rq r8 8 rh',
    'rh q rq',
    'rh r8 8 rq',
    'rh rq q',
    'rh rq r8 8',
  ]);
});

test('rules: eighths beamed within a beat, no half rest on 2-3', () => {
  assert.equal(write([0, 1]), '8 8 rq rh');
  assert.equal(write([0, 6]), 'q rq rq q'); // beats 2-3 empty: two quarter rests
  assert.equal(write([1, 7]), 'r8 8 rq rq r8 8');
  assert.equal(write([0, 1, 2, 3, 4, 5, 6, 7]), '8 8 8 8 8 8 8 8');
});

test('each generated measure lasts exactly 4 quarter notes', () => {
  for (let k = 1; k <= SLOTS; k++)
    combinations(SLOTS, k).forEach((pos) => {
      const total = placementItems(pos).reduce((s, it) => s + qlen(it), 0);
      assert.equal(total, 4, `positions ${pos}`);
    });
});

test('series: grouped by position of the first note; a single series for one note', () => {
  const all = (notes, m, sub) =>
    placementSeries(notes, m, sub).map((sr) =>
      Array.from({ length: sr.count }, (_, j) => seriesMeasure(sr, notes, j, m, sub)),
    );
  assert.deepEqual(all(1), [[[0], [1], [2], [3], [4], [5], [6], [7]]]);
  const two = all(2);
  assert.deepEqual(
    two.map((s) => s.length),
    [7, 6, 5, 4, 3, 2, 1],
  );
  // Same measures, same order as listing every combination.
  assert.deepEqual(two.flat(), combinations(SLOTS, 2));
  assert.deepEqual(all(5).flat(), combinations(SLOTS, 5));
  assert.equal(placementSeries(8).length, 1);
});

test('seriesBlock: one measure per placement, playback settings carried over', () => {
  const s = [
    [0, 1],
    [0, 2],
    [0, 5],
  ];
  const b = seriesBlock(s, { tempo: 90, swing: true }, 'x');
  assert.equal(
    b.items.reduce((t, it) => t + qlen(it), 0),
    4 * s.length,
  );
  assert.equal(b.tempo, 90);
  assert.equal(b.swing, true);
});

// --- 2.8: every time signature --------------------------------------------
import { METERS, meterOf, slotsOf, startGlyphs, startLabel } from '../js/placements.js';
import { mlen, defaultGroups, meterGroups, groupStarts } from '../js/model.js';
import { beamGroups } from '../js/rhythm.js';

const w = (pos, key) =>
  placementItems(pos, meterOf(key))
    .map((it) => (it.r ? 'r' : '') + it.d + (it.dot ? '.' : ''))
    .join(' ');

test('compound time: the 8 ways to write a beat of 3 eighths', () => {
  const beat = (pos) => w(pos, '6/8').replace(/ rq\.$/, '');
  assert.equal(beat([0]), 'q.');
  assert.equal(beat([1]), 'r8 8 r8');
  assert.equal(beat([2]), 'rq 8');
  assert.equal(beat([0, 1]), '8 q');
  assert.equal(beat([0, 2]), 'q 8');
  assert.equal(beat([1, 2]), 'r8 8 8');
  assert.equal(beat([0, 1, 2]), '8 8 8');
  assert.equal(w([3], '6/8'), 'rq. q.');
});

test('merging rests depending on the time signature', () => {
  assert.equal(w([4], '3/4'), 'rh q'); // 3/4: beats 1-2
  assert.equal(w([0], '3/4'), 'q rh'); // 3/4: beats 2-3 too
  assert.equal(w([0], '5/4'), 'q rq rh rq'); // 5/4: 3-4 only
  assert.equal(w([0], '9/8'), 'q. rh.');
  assert.equal(w([3], '12/8'), 'rq. q. rh.'); // 12/8: never 2-3
  assert.equal(w([9], '12/8'), 'rh. rq. q.');
  assert.equal(w([0], '7/8:2+2+3'), 'q rq rq.'); // odd meter: never
  assert.equal(w([4], '5/8:3+2'), 'rq. r8 8');
});

test('every time signature: each placement fills the measure exactly', () => {
  METERS.forEach((m) => {
    const n = slotsOf(m);
    assert.equal(n, mlen(m.time) * 2, m.key);
    for (let k = 1; k <= n; k++)
      combinations(n, k).forEach((pos) => {
        const total = placementItems(pos, m).reduce((s, it) => s + qlen(it), 0);
        assert.equal(total, mlen(m.time), `${m.key} ${pos}`);
      });
  });
});

test('series and titles in notation', () => {
  const m = meterOf('6/8');
  assert.equal(placementSeries(2, m).length, 5);
  assert.equal(
    placementSeries(6, meterOf('12/8')).reduce((t, s) => t + s.count, 0),
    924,
  );
  assert.equal(startGlyphs(0), '\u{1D160}');
  assert.equal(startGlyphs(5), '\u{1D13C}\u{1D13E}\u{1D160}'); // 3 &: half rest, eighth rest
  assert.equal(startGlyphs(4, m), '\u{1D13D}.\u{1D13E}\u{1D160}'); // dotted quarter rest, eighth rest
  assert.equal(startLabel(3), '2 et');
  assert.equal(startLabel(6, meterOf('7/8:2+3+2')), 'temps 3, 2e croche');
});

test('grouping: default values, blocks and beams', () => {
  assert.deepEqual(defaultGroups('4/4'), [2, 2, 2, 2]);
  assert.deepEqual(defaultGroups('12/8'), [3, 3, 3, 3]);
  assert.deepEqual(defaultGroups('7/8'), [2, 2, 3]);
  assert.deepEqual(defaultGroups('5/8'), [2, 3]);
  assert.deepEqual(meterGroups({ time: '7/8', groups: [3, 2, 2] }), [3, 2, 2]);
  assert.deepEqual(meterGroups({ time: '7/8', groups: [3, 3] }), [2, 2, 3]); // inconsistent: ignored
  assert.deepEqual(groupStarts({ time: '7/8', groups: [2, 3, 2] }), [0, 1, 2.5]);
  // 7 eighths in 7/8: beams 2+3+2 or 3+2+2 depending on the grouping.
  const items = Array.from({ length: 7 }, () => ({ d: '8' }));
  assert.deepEqual(
    beamGroups(items, '7/8', [2, 3, 2]).map((g) => g.length),
    [2, 3, 2],
  );
  assert.deepEqual(
    beamGroups(items, '7/8', [3, 2, 2]).map((g) => g.length),
    [3, 2, 2],
  );
  const b = seriesBlock([[0, 1, 2, 3, 4, 5, 6]], { tempo: 80, swing: true }, 'x', meterOf('7/8:2+3+2'));
  assert.deepEqual(b.groups, [2, 3, 2]);
  assert.equal(b.swing, false); // no swing outside simple time
});

// --- 2.36: sixteenths and triplets ----------------------------------------
import { SUBS, subOk, subFor, gridKey, binom, unrank, swingOk } from '../js/placements.js';
import { tupletGroups } from '../js/rhythm.js';

const w16 = (pos, k = '4/4', sub = '16') =>
  placementItems(pos, meterOf(k), sub)
    .map((it) => (it.r ? 'r' : '') + it.d + (it.dot ? '.' : '') + (it.tup ? 't' : ''))
    .join(' ');

test('binom and unrank: the j-th combination without listing them', () => {
  assert.deepEqual(
    [binom(8, 2), binom(16, 8), binom(20, 10), binom(3, 4), binom(5, 0)],
    [28, 12870, 184756, 0, 1],
  );
  const all = combinations(9, 4);
  all.forEach((c, j) => assert.deepEqual(unrank(9, 4, j), c));
});

test('subdivisions: sixteenths and triplets in simple time only', () => {
  assert.deepEqual([...SUBS], ['8', '16', '3']);
  assert.equal(slotsOf(meterOf('4/4'), '16'), 16);
  assert.equal(slotsOf(meterOf('3/4'), '3'), 9);
  assert.equal(slotsOf(meterOf('6/8'), '16'), 6); // back to eighths
  assert.ok(subOk(meterOf('5/4'), '3') && !subOk(meterOf('7/8:2+2+3'), '16') && !subOk(meterOf('4/4'), 'x'));
  assert.equal(subFor(meterOf('12/8'), '3'), '8');
  assert.deepEqual(
    [gridKey(meterOf('4/4'), '16'), gridKey(meterOf('4/4'), '8'), gridKey(meterOf('6/8'), '3')],
    ['4/4|16', '4/4', '6/8'],
  );
  assert.ok(swingOk(meterOf('4/4')) && !swingOk(meterOf('4/4'), '16') && !swingOk(meterOf('4/4'), '3'));
  assert.equal(seriesBlock([[0]], { tempo: 80, swing: true }, 'x', meterOf('4/4'), '3').swing, false);
});

test('sixteenths: the 15 ways of writing a beat', () => {
  const beat = (key) =>
    w16(
      [...key].flatMap((c, i) => (c === 'x' ? [i] : [])),
      '2/4',
    ).replace(/ rq$/, '');
  assert.deepEqual(['x...', '.x..', '..x.', '...x', 'xx..', 'x.x.', 'x..x', '.xx.'].map(beat), [
    'q',
    'r16 8.',
    'r8 8',
    'r8. 16',
    '16 8.',
    '8 8',
    '8. 16',
    'r16 16 8',
  ]);
  assert.deepEqual(['.x.x', '..xx', 'xxx.', 'xx.x', 'x.xx', '.xxx', 'xxxx'].map(beat), [
    'r16 8 16',
    'r8 16 16',
    '16 16 8',
    '16 8 16',
    '8 16 16',
    'r16 16 16 16',
    '16 16 16 16',
  ]);
  assert.equal(w16([5]), 'rq r16 8. rh'); // empty beats 3-4 merged
  assert.equal(w16([0, 15]), 'q rq rq r8. 16'); // never 2-3
});

test('triplets: one beat in eighth-note triplets, a lone note on the beat as a quarter', () => {
  const t3 = (pos, k = '4/4') => w16(pos, k, '3');
  assert.equal(t3([0]), 'q rq rh');
  assert.equal(t3([1]), 'r8t 8t r8t rq rh');
  assert.equal(t3([2, 3]), 'rqt 8t q rh');
  assert.equal(t3([0, 2, 4, 5]), 'qt 8t r8t 8t 8t rh');
  assert.equal(t3([0, 1, 2], '2/4'), '8t 8t 8t rq');
});

test('sixteenths and triplets: every measure fills its time exactly, triplets complete', () => {
  for (const k of ['2/4', '3/4', '4/4'])
    for (const sub of ['16', '3']) {
      const m = meterOf(k);
      const n = slotsOf(m, sub);
      for (let c = 1; c <= n; c++)
        combinations(n, c).forEach((pos) => {
          const items = placementItems(pos, m, sub);
          assert.ok(
            Math.abs(items.reduce((s, it) => s + qlen(it), 0) - mlen(m.time)) < 1e-9,
            `${k} ${sub} ${pos}`,
          );
          assert.ok(
            tupletGroups(items, m.time).every((g) => g.complete),
            `${k} ${sub} ${pos}`,
          );
        });
    }
});

test('sixteenths and triplets: series, titles and labels', () => {
  const m = meterOf('4/4');
  const s16 = placementSeries(8, m, '16');
  assert.equal(s16.length, 9);
  assert.equal(
    s16.reduce((t, s) => t + s.count, 0),
    12870,
  );
  assert.deepEqual(seriesMeasure(s16[0], 8, 6434, m, '16'), [0, 9, 10, 11, 12, 13, 14, 15]);
  assert.equal(startGlyphs(1, m, '16'), '\u{1D13F}\u{1D161}'); // sixteenth rest, sixteenth
  assert.equal(startGlyphs(3, m, '16'), '\u{1D13E}.\u{1D161}');
  assert.equal(startGlyphs(2, m, '3'), '\u{1D13D}\u{1D160}\u00B3'); // triplet: small 3
  assert.equal(startGlyphs(3, m, '3'), '\u{1D13D}\u{1D160}'); // beat 2
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((p) => startLabel(p, m, '16')),
    ['1', 'temps 1, 2e double', '1 et', 'temps 1, 4e double', '2'],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((p) => startLabel(p, m, '3')),
    ['1', 'temps 1, 2e croche du triolet', 'temps 1, 3e croche du triolet', '2'],
  );
});
