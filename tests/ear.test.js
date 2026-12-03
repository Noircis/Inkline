// Ear training, intervals (2.28). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIMPLE,
  INTERVALS,
  LOW,
  HIGH,
  EAR_DEFAULTS,
  sanitizeEar,
  sanitizeEarStats,
  nextQuestion,
  questionNotes,
  recordAnswer,
  successOf,
  weightOf,
} from '../js/ear.js';
import fr from '../js/locales/fr.js';
import en from '../js/locales/en.js';

/** Seeded random numbers (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('sanitize: defaults, at least two intervals, unknown values dropped', () => {
  assert.deepEqual(sanitizeEar(null), { ...EAR_DEFAULTS, set: SIMPLE.slice() });
  assert.deepEqual(sanitizeEar({ set: [7], play: 'x', fixed: 'no', series: 7 }).set, SIMPLE.slice());
  const s = sanitizeEar({ set: [21, 3, 99, 4], play: 'harm', fixed: false, series: 0 });
  assert.deepEqual(s, { set: [3, 4, 21], play: 'harm', fixed: false, series: 0 });
  assert.deepEqual(sanitizeEarStats({ 4: { asked: 3, right: 5 }, 30: { asked: 1, right: 1 }, 5: 'x' }), {
    4: { asked: 3, right: 3 },
  });
});

test('every interval has a short and a full name in both languages', () => {
  INTERVALS.forEach((n) => {
    for (const L of [fr, en]) {
      assert.ok(L.ear.short[n], `short ${n}`);
      assert.ok(L.ear.names[n], `name ${n}`);
    }
  });
});

test('questions: asked intervals only, notes in range, the right direction', () => {
  const r = rng(7);
  for (const play of ['up', 'down', 'harm', 'mix']) {
    const s = sanitizeEar({ set: [1, 7, 12, 21], play, fixed: false, series: 10 });
    for (let i = 0; i < 300; i++) {
      const q = nextQuestion(s, {}, r);
      assert.ok(s.set.includes(q.semis));
      assert.equal(Math.abs(q.second - q.first), q.semis);
      if (play !== 'mix') assert.equal(q.play, play);
      assert.ok(q.second < q.first === (q.play === 'down'));
      for (const m of [q.first, q.second]) assert.ok(m >= LOW && m <= HIGH, `${m} out of range`);
    }
  }
});

test('fixed start: always C4; never the same interval twice in a row', () => {
  const r = rng(3);
  const s = sanitizeEar({ set: [3, 4], play: 'up', fixed: true });
  let last = null;
  for (let i = 0; i < 50; i++) {
    const q = nextQuestion(s, {}, r, last);
    assert.equal(q.first, 60);
    assert.notEqual(q.semis, last);
    last = q.semis;
  }
});

test('adaptive draw: an interval often missed comes back more often', () => {
  assert.equal(weightOf({}, 4), 1);
  assert.equal(weightOf({ 4: { asked: 10, right: 10 } }, 4), 0.5);
  assert.equal(weightOf({ 4: { asked: 10, right: 0 } }, 4), 3);
  const stats = { 3: { asked: 20, right: 2 }, 4: { asked: 20, right: 20 } };
  const s = sanitizeEar({ set: [3, 4], play: 'up' });
  const r = rng(11);
  let minor = 0;
  for (let i = 0; i < 2000; i++) if (nextQuestion(s, stats, r).semis === 3) minor++;
  assert.ok(minor > 1500, `minor third drawn ${minor} times`);
});

test('notes played, answers recorded, success rate', () => {
  assert.deepEqual(questionNotes({ semis: 7, play: 'harm', first: 60, second: 67 }), [
    { at: 0, midi: [60, 67], dur: 1.6 },
  ]);
  assert.equal(questionNotes({ semis: 7, play: 'down', first: 67, second: 60 })[1].midi[0], 60);
  let st = recordAnswer({}, 4, true);
  st = recordAnswer(st, 4, false);
  assert.deepEqual(st, { 4: { asked: 2, right: 1 } });
  assert.equal(successOf(st, 4), 50);
  assert.equal(successOf(st, 5), null);
});
