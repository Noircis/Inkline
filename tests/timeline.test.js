// Timeline of a transcription: ruler, lanes, times as text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulerSteps, lanesOf, clockText, cleanScale, SCALE_MIN, SCALE_MAX } from '../js/timeline.js';
import { forAll, transcription } from './axioms/gen.js';

test('ruler: written times have room at every scale, and the small marks fall on them', () => {
  for (let s = SCALE_MIN; s <= SCALE_MAX; s *= 1.1) {
    const { major, minor } = rulerSteps(s);
    assert.ok(major * s >= 60, `${s}`);
    assert.equal(major % minor, 0);
  }
  assert.equal(cleanScale(99), SCALE_MAX);
  assert.equal(cleanScale(0), SCALE_MIN);
});

test('lanes: two regions of a lane never overlap, and no lane is left empty', () => {
  forAll('lanes', transcription, ({ regions }) => {
    const lanes = lanesOf(regions);
    regions.forEach((g, i) =>
      regions.forEach((h, j) => {
        if (i < j && lanes[i] === lanes[j]) assert.ok(g.b <= h.a);
      }),
    );
    const used = new Set(lanes);
    assert.equal(used.size, regions.length ? Math.max(...lanes) + 1 : 0);
    assert.ok(lanesOf(regions, 2).every((l) => l === 0 || l === 1));
  });
});

test('clock: rounded down, hours only when there are some', () => {
  assert.equal(clockText(64299, ','), '1:04,2');
  assert.equal(clockText(59999), '0:59');
  assert.equal(clockText(3723000, '.'), '1:02:03.0');
  assert.equal(clockText(-5, '.'), '0:00.0');
});
