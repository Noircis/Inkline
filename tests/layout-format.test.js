// Layout format (2.24): note spacing and measures per line. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, formatOf, DEFAULT_FORMAT } from '../js/layout.js';

const staff = (items) => ({
  id: 't',
  type: 'staff',
  clef: 'treble',
  time: '4/4',
  tempo: 120,
  swing: false,
  items,
});
const eighths = (bars) => Array.from({ length: bars * 8 }, (_, i) => ({ d: '8', s: i % 8 }));
const perLineCounts = (L) => L.systems.map((s) => s.ms.length);

test('formatOf: stored settings, defaults otherwise', () => {
  assert.deepEqual(formatOf({}), { spacing: 1, perLine: 0 });
  assert.deepEqual(formatOf({ staffSpacing: 'tight', perLine: 4 }), { spacing: 0.8, perLine: 4 });
  assert.deepEqual(formatOf({ staffSpacing: 'wide', perLine: 5 }), DEFAULT_FORMAT);
});

test('spacing: tighter notes, more measures on a line', () => {
  const b = staff(eighths(12));
  const normal = layout(b, 360);
  const tight = layout(b, 360, false, null, 0, { spacing: 0.55, perLine: 0 });
  const loose = layout(b, 360, false, null, 0, { spacing: 1.25, perLine: 0 });
  assert.ok(tight.systems.length < normal.systems.length);
  assert.ok(loose.systems.length >= normal.systems.length);
  assert.ok(perLineCounts(tight)[0] > perLineCounts(normal)[0]);
});

const quarters = (bars) => Array.from({ length: bars * 4 }, (_, i) => ({ d: 'q', s: i % 8 }));
const tight = (perLine) => ({ spacing: 0.6, perLine });

test('perLine: a new line every n measures, each line fills the width', () => {
  const W = 480;
  const L = layout(staff(quarters(10)), W, false, null, 0, tight(4));
  assert.deepEqual(perLineCounts(L), [4, 4, 2]);
  const end = (si) => Math.max(...L.bars.filter((x) => x.sys === si).map((x) => x.x));
  // Full lines reach the right edge, the last line with 2 measures out of 4
  // takes about half the width.
  assert.ok(Math.abs(end(0) - (W - 4)) < 2, `line 1 ends at ${end(0)}`);
  assert.ok(Math.abs(end(1) - (W - 4)) < 2);
  const s = L.systems[2].start;
  assert.ok(Math.abs(end(2) - (s + (W - 4 - s) / 2)) < 2, `last line ends at ${end(2)}`);
});

test('perLine never squeezes: a measure that does not fit goes to the next line', () => {
  const L = layout(staff(eighths(8)), 360, false, null, 0, { spacing: 1, perLine: 4 });
  const counts = perLineCounts(L);
  assert.ok(counts.every((n) => n <= 4));
  assert.ok(counts.length > 2);
  L.systems.forEach((sys) => assert.ok(sys.used <= 360 - sys.start - 4 || sys.ms.length === 1));
});

test('perLine: two measures stretch beyond the usual cap', () => {
  const b = staff([
    { d: 'w', s: 4 },
    { d: 'w', s: 4 },
    { d: 'w', s: 4 },
  ]);
  const L = layout(b, 600, false, null, 0, { spacing: 1, perLine: 2 });
  assert.deepEqual(perLineCounts(L), [2, 1]);
  const end0 = Math.max(...L.bars.filter((x) => x.sys === 0).map((x) => x.x));
  assert.ok(Math.abs(end0 - 596) < 2);
});

test('perLine while editing: the add zone opens a new line after a full one', () => {
  const b = staff(quarters(4));
  const L = layout(b, 480, true, null, 0, tight(4));
  assert.equal(L.systems.length, 2);
  assert.equal(L.appendSys, 1);
});
