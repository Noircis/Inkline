// Metronome lists (2.23): validation, steps, plan for the engine. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LISTS_MAX,
  STEPS_MAX,
  sanitizeList,
  sanitizeLists,
  newStep,
  stepPart,
  stepName,
  refreshCopies,
  moveStep,
  listPlan,
  segmentOf,
  segmentDone,
  listLength,
} from '../js/metro-lists.js';
import { METRO_DEFAULTS, presetPart, sanitizeMetro } from '../js/metronome.js';

const preset = (id, name, tempo) => ({
  id,
  name,
  s: presetPart(sanitizeMetro({ ...METRO_DEFAULTS, tempo })),
});
const A = preset('pa', 'Gammes', 80);
const B = preset('pb', 'Arpèges', 120);

const list = (steps, extra = {}) => ({ id: 'l1', name: 'Matin', steps, pause: 0, end: 'stop', ...extra });

test('sanitizeList: keeps a valid list, fixes bad fields', () => {
  const l = sanitizeList({
    id: 'l1',
    name: '  Matin ',
    pause: 7,
    end: 'forever',
    steps: [
      { preset: 'pa', name: 'Gammes', s: A.s, dur: { kind: 'bars', n: 8 } },
      { preset: 'pb', name: 'Arpèges', s: B.s, dur: { kind: 'bars', n: 7 } },
      { preset: 'pa', name: 'x', s: A.s, dur: { kind: 'min', n: 99 } },
      { preset: 'pa', name: 'x', s: A.s, dur: { kind: 'inf', n: 12 } },
      { preset: 'BAD ID', name: 'x', s: A.s },
      null,
    ],
  });
  assert.equal(l.name, 'Matin');
  assert.equal(l.pause, 0);
  assert.equal(l.end, 'stop');
  assert.deepEqual(
    l.steps.map((x) => x.dur),
    [
      { kind: 'bars', n: 8 },
      { kind: 'bars', n: 16 },
      { kind: 'min', n: 5 },
      { kind: 'inf', n: 0 },
    ],
  );
  assert.equal(l.steps[0].s.tempo, 80);
  assert.equal(sanitizeList({ id: 'l1', name: '' }), null);
  assert.equal(sanitizeList({ id: '../x', name: 'a' }), null);
});

test('sanitizeLists: drops duplicates, caps lists and steps', () => {
  assert.equal(sanitizeLists('nope'), undefined);
  const many = Array.from({ length: LISTS_MAX + 5 }, (_, i) => ({ id: 'l' + i, name: 'L' + i }));
  assert.equal(sanitizeLists(many).length, LISTS_MAX);
  assert.equal(sanitizeLists([many[0], many[0]]).length, 1);
  const steps = Array.from({ length: STEPS_MAX + 3 }, () => newStep(A));
  assert.equal(sanitizeList({ id: 'l1', name: 'a', steps }).steps.length, STEPS_MAX);
});

test('a step follows its preset, and keeps a copy if it is deleted', () => {
  const st = newStep(A, { kind: 'bars', n: 4 });
  const edited = { ...A, name: 'Gammes lentes', s: { ...A.s, tempo: 60 } };
  assert.equal(stepPart(st, [edited]).tempo, 60);
  assert.equal(stepName(st, [edited]), 'Gammes lentes');
  assert.equal(stepPart(st, []).tempo, 80);
  assert.equal(stepName(st, []), 'Gammes');
  const fresh = refreshCopies(list([st]), [edited]);
  assert.equal(fresh.steps[0].s.tempo, 60);
  assert.equal(fresh.steps[0].name, 'Gammes lentes');
  assert.equal(refreshCopies(list([st]), []).steps[0], st);
});

test('moveStep swaps neighbours and ignores the ends', () => {
  const l = list([newStep(A), newStep(B)]);
  assert.deepEqual(
    moveStep(l, 0, 1).steps.map((x) => x.preset),
    ['pb', 'pa'],
  );
  assert.equal(moveStep(l, 0, -1), l);
  assert.equal(moveStep(l, 1, 1), l);
});

test('listPlan: one segment per step, display options kept', () => {
  const l = list([newStep(A, { kind: 'min', n: 2 }), newStep(B, { kind: 'bars', n: 8 })], {
    pause: 5,
    end: 'loop',
  });
  const current = { ...METRO_DEFAULTS, tempo: 200, flash: true };
  const plan = listPlan(l, [A, B], current, 9);
  assert.equal(plan.segs.length, 2);
  assert.equal(plan.segs[0].s.tempo, 80);
  assert.equal(plan.segs[1].s.tempo, 120);
  assert.equal(plan.segs[0].s.flash, current.flash);
  assert.deepEqual([plan.segs[0].seconds, plan.segs[0].bars], [120, null]);
  assert.deepEqual([plan.segs[1].seconds, plan.segs[1].bars], [null, 8]);
  assert.equal(plan.pause, 5);
  assert.equal(plan.loop, true);
  assert.equal(plan.from, 1);
});

test('segmentOf: a timed step keeps going after a ramp that ends with "stop"', () => {
  const s = { ...METRO_DEFAULTS, ramp: { ...METRO_DEFAULTS.ramp, on: true, end: 'stop' } };
  assert.equal(segmentOf(s, { kind: 'min', n: 1 }).s.ramp.end, 'stay');
  assert.equal(segmentOf(s, { kind: 'bars', n: 4 }).s.ramp.end, 'stay');
  assert.equal(segmentOf(s, { kind: 'inf', n: 0 }).s.ramp.end, 'stop');
  const inf = segmentOf(METRO_DEFAULTS, { kind: 'inf', n: 0 });
  assert.deepEqual([inf.bars, inf.seconds], [null, null]);
});

test('segmentDone: bars, seconds, open-ended', () => {
  const bars = { bars: 4, seconds: null };
  assert.equal(segmentDone(bars, 3, 99), false);
  assert.equal(segmentDone(bars, 4, 0), true);
  const secs = { bars: null, seconds: 60 };
  assert.equal(segmentDone(secs, 50, 59.9), false);
  assert.equal(segmentDone(secs, 0, 60), true);
  assert.equal(segmentDone({ bars: null, seconds: null }, 1e6, 1e6), false);
});

test('listLength adds minutes and bars apart', () => {
  const l = list([
    newStep(A, { kind: 'min', n: 5 }),
    newStep(B, { kind: 'min', n: 3 }),
    newStep(A, { kind: 'bars', n: 16 }),
  ]);
  assert.deepEqual(listLength(l), { minutes: 8, bars: 16, inf: false });
  l.steps.push(newStep(B, { kind: 'inf', n: 0 }));
  assert.equal(listLength(l).inf, true);
});
