// Tests for random exercises (2.8): reproducible draw and respect of the settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, newSeed, generateExercise, countMeasures, measureClasses } from '../js/exercise.js';
import { meterOf, slotsOf, METERS } from '../js/placements.js';

const base = { meter: meterOf('4/4'), measures: 4, min: 2, max: 3, starts: [], seed: 42 };

test('mulberry32: same seed, same sequence; values in [0, 1)', () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  const xs = Array.from({ length: 50 }, () => a());
  assert.deepEqual(
    xs,
    Array.from({ length: 50 }, () => b()),
  );
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  assert.notDeepEqual(xs, Array.from({ length: 50 }, mulberry32(8)));
  const s = newSeed(() => 0.5);
  assert.ok(Number.isInteger(s) && s >= 1 && s <= 9999);
});

test('same number, same exercise', () => {
  assert.deepEqual(generateExercise(base), generateExercise({ ...base }));
  assert.notDeepEqual(generateExercise(base), generateExercise({ ...base, seed: 43 }));
});

test('settings respected, on every time signature and many numbers', () => {
  METERS.forEach((m) => {
    const n = slotsOf(m);
    for (let seed = 1; seed <= 60; seed++) {
      const min = 1 + (seed % n);
      const max = Math.min(n, min + (seed % 3));
      const starts = [0, 1, 3].filter((p) => p < n);
      const ex = generateExercise({ meter: m, measures: 4, min, max, starts, seed });
      assert.equal(ex.length, 4);
      ex.forEach((pos) => {
        assert.ok(pos.length <= max, `${m.key} trop de notes`);
        assert.ok(new Set(pos).size === pos.length && pos.every((p) => p >= 0 && p < n));
        assert.deepEqual(
          pos,
          pos.slice().sort((a, b) => a - b),
        );
        assert.ok(starts.includes(pos[0]), `${m.key} départ ${pos[0]}`);
        // Fewer notes than the minimum only if room runs out.
        if (pos.length < min) assert.equal(pos.length, n - pos[0]);
      });
    }
  });
});

test('note range: every requested note count is drawn', () => {
  const ex = generateExercise({ ...base, measures: 4, min: 1, max: 4, seed: 3 });
  const counts = new Set();
  for (let seed = 1; seed < 40; seed++)
    generateExercise({ ...base, measures: 4, min: 1, max: 4, seed }).forEach((p) => counts.add(p.length));
  assert.deepEqual([...counts].sort(), [1, 2, 3, 4]);
  assert.ok(ex.every((p) => p.length >= 1 && p.length <= 4));
});

test('never the same measure twice in an exercise (2.8.1)', () => {
  METERS.forEach((m) => {
    const n = slotsOf(m);
    for (let seed = 1; seed <= 300; seed++) {
      const min = 1 + (seed % Math.min(3, n));
      const s = { meter: m, measures: 4, min, max: Math.min(n, min + 1), starts: [], seed };
      const keys = generateExercise(s).map((p) => p.join());
      // All different, unless the settings do not offer 4 measures (3/8 with 3 notes: only one).
      const expected = Math.min(keys.length, countMeasures(s));
      assert.equal(new Set(keys).size, expected, `${m.key} n° ${seed} : ${keys.join(' | ')}`);
    }
  });
});

test('settings too narrow: repetition only when no new measure is left', () => {
  // One note, start on 1 or 2: only 2 possible measures.
  const s = { ...base, min: 1, max: 1, starts: [0, 2], measures: 4, seed: 9 };
  assert.equal(countMeasures(s), 2);
  const ex = generateExercise(s);
  assert.equal(ex.length, 4);
  assert.equal(new Set(ex.slice(0, 2).map((p) => p.join())).size, 2); // both of them first
});

test('count of measures: every allowed measure, no duplicate', () => {
  assert.equal(countMeasures({ ...base, min: 2, max: 2 }), 28); // C(8, 2)
  assert.equal(countMeasures({ ...base, min: 1, max: 8 }), 255); // all except the empty measure
  assert.equal(countMeasures({ ...base, meter: meterOf('12/8'), min: 6, max: 6 }), 924);
  // Start on the last eighth, 3 notes requested: the measure shrinks.
  assert.deepEqual(measureClasses({ ...base, min: 3, max: 3, starts: [7] }), [{ len: 1, p: 7, size: 1 }]);
  // Shrunk measure already counted in its own class (2 notes from 6).
  assert.equal(countMeasures({ ...base, min: 2, max: 4, starts: [6] }), 1);
  // 5/4 sixteenths: 2^20 − 1 measures, counted without listing them.
  assert.equal(countMeasures({ ...base, meter: meterOf('5/4'), sub: '16', min: 1, max: 20 }), 2 ** 20 - 1);
});

test('same draws as before 2.36 for the same number (eighths)', () => {
  const ex = (k, min, max, starts, seed) =>
    generateExercise({ meter: meterOf(k), measures: 4, min, max, starts, seed });
  assert.deepEqual(ex('4/4', 2, 3, [], 42), [
    [2, 5, 7],
    [1, 3, 6],
    [4, 7],
    [1, 7],
  ]);
  assert.deepEqual(ex('7/8:2+3+2', 1, 4, [0, 2], 4821), [[0], [0, 2], [2, 6], [0, 2, 3, 5]]);
  assert.deepEqual(ex('12/8', 3, 6, [1, 5], 77), [
    [1, 4, 9, 11],
    [1, 5, 10, 11],
    [5, 6, 7, 8, 9, 10],
    [5, 7, 11],
  ]);
});

test('sixteenths and triplets (2.36): settings respected, all different', () => {
  for (const [k, sub] of [
    ['4/4', '16'],
    ['5/4', '16'],
    ['3/4', '3'],
    ['4/4', '3'],
  ]) {
    const m = meterOf(k);
    const n = slotsOf(m, sub);
    for (let seed = 1; seed <= 80; seed++) {
      const min = 1 + (seed % 6);
      const s = { meter: m, sub, measures: 4, min, max: min + 2, starts: [0, 1, 5], seed };
      const ex = generateExercise(s);
      assert.equal(new Set(ex.map((p) => p.join())).size, 4, `${k} ${sub} ${seed}`);
      ex.forEach((pos) => {
        assert.ok(pos.length >= min && pos.length <= min + 2);
        assert.ok([0, 1, 5].includes(pos[0]) && pos.every((p) => p < n));
        assert.deepEqual(
          pos,
          [...new Set(pos)].sort((a, b) => a - b),
        );
      });
    }
  }
  // In 6/8 the subdivision falls back to eighths.
  assert.equal(countMeasures({ ...base, meter: meterOf('6/8'), sub: '16', min: 1, max: 6 }), 63);
});
