// Dial of the metronome (2.42): geometry of the ring, clicks of the subdivision, SVG.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROW_MAX,
  barRows,
  METRO_DEFAULTS,
  clickAt,
  dialSvg,
  neighbours,
  pulseArc,
  pulseFill,
  sanitizeMetro,
} from '../js/metronome.js';

const S = (p) => sanitizeMetro({ ...METRO_DEFAULTS, ...p });
const LABELS = { pulse: (n, l) => `Pulse ${n} <${l}>`, zone: 'Tempo', poly: 'Hits' };

test('pulses follow one another around the ring, the first one at the top', () => {
  for (const den of [4, 8])
    for (let num = 1; num <= 32; num++) {
      const s = S({ num, den, groups: null, levels: null });
      const arcs = Array.from({ length: num }, (_, i) => pulseArc(s, i));
      assert.ok(Math.abs(arcs[0].a0 + arcs[0].a1) < 0.03);
      arcs.forEach((a, i) => {
        assert.ok(a.a1 - a.a0 > 0.1, `${num}/${den}: pulse ${i} is a line`);
        if (i) assert.ok(a.a0 > arcs[i - 1].a1);
      });
      assert.ok(arcs.at(-1).a1 < arcs[0].a0 + 2 * Math.PI);
    }
});

test('the gap is wider between two groups', () => {
  const s = S({ num: 7, den: 8, groups: [2, 2, 3], levels: null });
  const gap = (i) => pulseArc(s, i).a0 - pulseArc(s, i - 1).a1;
  assert.ok(gap(2) > 2 * gap(1));
  assert.ok(gap(4) > 2 * gap(5));
});

test('click sounding in a pulse: triplets, swing', () => {
  assert.equal(clickAt(S({}), 0.9), 0);
  const tri = S({ subdiv: '3', subLevels: null });
  assert.deepEqual(
    [0, 0.3, 0.34, 0.66, 0.67, 0.99].map((f) => clickAt(tri, f)),
    [0, 0, 1, 1, 2, 2],
  );
  const swing = S({ subdiv: '8', swing: 67, subLevels: null });
  assert.deepEqual(
    [0, 0.5, 0.66, 0.68].map((f) => clickAt(swing, f)),
    [0, 0, 0, 1],
  );
});

test('a silent pulse has no fill; tempos above and below stay in bounds', () => {
  assert.equal(pulseFill(S({}), 0, 0), '');
  assert.match(pulseFill(S({}), 0, 2), /^M[^N]+Z$/);
  assert.deepEqual(neighbours(120), { up: 125, down: 115 });
  assert.deepEqual(neighbours(398), { up: 400, down: 393 });
  assert.deepEqual(neighbours(21), { up: 26, down: 20 });
});

test('drawing: one piece per pulse, click and hit, no bad number, names escaped', () => {
  for (const p of [
    {},
    { num: 1 },
    { num: 32, den: 4, subdiv: '7' },
    { num: 12, den: 8 },
    { subdiv: '16', jazz: '24', poly: { on: true, n: 5, bars: 2 } },
  ]) {
    const s = S({ ...p, groups: null, levels: null, subLevels: null });
    const svg = dialSvg(s, LABELS);
    const clicks = { none: 0, 16: 4, 7: 7 }[s.subdiv] * s.num;
    assert.equal(svg.match(/data-mbar=/g).length, s.num);
    assert.equal((svg.match(/data-click=/g) || []).length, clicks);
    assert.equal((svg.match(/mpoly-dot/g) || []).length, s.poly.on ? s.poly.n : 0);
    assert.ok(!/NaN|undefined|Infinity/.test(svg));
    assert.ok(svg.includes('&lt;') && !/<\d/.test(svg));
  }
});

test('rows of level bars: every pulse once, in order, few enough for a finger, groups kept whole', () => {
  for (const den of [4, 8])
    for (let num = 1; num <= 32; num++) {
      const rows = barRows(S({ num, den, groups: null, levels: null }));
      assert.deepEqual(
        rows.flat(2),
        Array.from({ length: num }, (_, i) => i),
      );
      for (const r of rows) assert.ok(r.flat().length <= ROW_MAX);
    }
  assert.deepEqual(
    barRows(S({ num: 7, den: 8, groups: [2, 2, 3], levels: null })).map((r) => r.map((g) => g.length)),
    [[2, 2, 3]],
  );
  // 10/4: twice 5 rather than 7 and 3. A group of 9 is cut.
  assert.deepEqual(
    barRows(S({ num: 10, den: 4, groups: null, levels: null })).map((r) => r.flat().length),
    [5, 5],
  );
  assert.deepEqual(
    barRows(S({ num: 9, den: 8, groups: [9], levels: null })).map((r) => r.flat().length),
    [7, 2],
  );
});
