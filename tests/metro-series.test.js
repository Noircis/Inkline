// Series of time signatures of the metronome (2.54): lines, tempo, equivalence, changes, clicks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LINES_MAX,
  addLine,
  applyPreset,
  barSeconds,
  chunkEvents,
  cycleEvents,
  fromBlock,
  gapByClick,
  groupingBars,
  groupingBlock,
  groupingNotes,
  hasSeries,
  lineView,
  meterLabel,
  moveLine,
  nextPlace,
  placeIn,
  placeOf,
  planBar,
  presetPart,
  pulseSeconds,
  removeLine,
  sameAsStored,
  sanitizeMetro,
  seriesBars,
  seriesLines,
  sharedSubdiv,
  soundPieces,
  spiralSvg,
  startSeries,
  stopSeries,
  streams,
  unitGlyph,
  withEq,
  withGrouping,
  withLineBars,
  withMeter,
  withPoly,
  withSharedSubdiv,
  withView,
} from '../js/metronome.js';
import { listPlan, newStep } from '../js/metro-lists.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-9, `${msg} ${a} instead of ${b}`);
/** 4 × 4/4 then 4 × 3/4 at ♩ = 120. */
const example = () => {
  const s = startSeries(sanitizeMetro({}));
  return withView(s, 1, withMeter(lineView(s, 1), 3, 4));
};
const sigs = (s) => seriesLines(s).map((l) => `${l.bars}x${l.num}/${l.den}`);

test('4 × 4/4 then 4 × 3/4: switched on, second line changed, played in a loop', () => {
  const s = example();
  assert.deepEqual(sigs(s), ['4x4/4', '4x3/4']);
  assert.equal(meterLabel(s), '4 × 4/4, 4 × 3/4');
  assert.ok(streams(s));
  const { duration, marks } = cycleEvents(s);
  near(duration, 4 * 2 + 4 * 1.5);
  assert.equal(marks.length, 16 + 12);
  assert.deepEqual(
    marks.filter((m) => m.beat === 0).map((m) => [m.line, m.lineBar, m.t]),
    [0, 2, 4, 6].map((t, i) => [0, i, t]).concat([8, 9.5, 11, 12.5].map((t, i) => [1, i, t])),
  );
  assert.deepEqual(placeOf(s, 13), { line: 1, bar: 1 });
  assert.deepEqual(nextPlace(s, { line: 1, bar: 3 }), { line: 0, bar: 0 });
});

test('settings without a series are unchanged, and hold no new field', () => {
  const old = sanitizeMetro({ tempo: 90, num: 7, den: 8 });
  assert.ok(!('seq' in old) && !('seq' in presetPart(old)));
  assert.equal(lineView(old, 3), old);
  assert.ok(sameAsStored(old, presetPart(old)));
  for (const bad of [null, 3, {}, { on: true, more: [] }, { on: true, more: [null] }])
    assert.ok(!('seq' in sanitizeMetro({ seq: bad })));
});

test('equivalence: a note lasts the same by default; ♩ = ♩. makes 3/4 last two quarters', () => {
  const s = example();
  near(pulseSeconds(lineView(s, 1)), 0.5);
  const eq = withEq(s, 1, 4, 6);
  near(3 * pulseSeconds(lineView(eq, 1)), 1, 'the bar of 3/4');
  near(pulseSeconds(lineView(eq, 0)), 0.5, 'the first line');
  near(pulseSeconds(lineView(withEq(s, 1, 6, 4), 1)), 0.75, '♩. = ♩');
  // The same note, or two too far apart: no equivalence.
  assert.ok(!('eq' in withEq(eq, 1, 4, 4).seq.more[0]));
  assert.ok(!('eq' in withEq(eq, 1, 1, 12).seq.more[0]));
  // From 4/4 to 7/8, the eighth; to 6/8 with ♩ = ♩., the beat.
  const seven = withView(s, 1, withMeter(lineView(s, 1), 7, 8));
  near(pulseSeconds(lineView(seven, 1)), 0.25);
  const six = withEq(withView(s, 1, withMeter(lineView(s, 1), 6, 8)), 1, 4, 6);
  near(3 * pulseSeconds(lineView(six, 1)), 0.5);
});

test('moving or removing a line changes the speed of no other, nor the tempo', () => {
  let s = addLine(withEq(example(), 1, 4, 6));
  s = withView(s, 2, withMeter(lineView(s, 2), 7, 8));
  const speeds = (x) =>
    seriesLines(x)
      .map((l, i) => `${l.num}/${l.den} ${pulseSeconds(lineView(x, i)).toFixed(9)}`)
      .sort();
  const before = speeds(s);
  for (const moved of [moveLine(s, 0, 1), moveLine(s, 2, -1), moveLine(moveLine(s, 0, 1), 1, 1)]) {
    assert.deepEqual(speeds(moved), before);
    assert.equal(moved.tempo, s.tempo);
    assert.equal(unitGlyph(moved), unitGlyph(s));
  }
  assert.equal(moveLine(s, 0, -1), s);
  assert.deepEqual(sigs(removeLine(s, 0)), ['4x3/4', '4x7/8']);
  assert.equal(removeLine(example(), 0).seq.more.length, 1);
});

test('switched off, the first line goes on at the same speed; switched on again, the lines are back', () => {
  let s = example();
  s = withView(s, 0, withMeter(lineView(s, 0), 7, 8));
  const pulse = pulseSeconds(lineView(s, 0));
  const off = stopSeries(s);
  assert.ok(!hasSeries(off) && !streams(off));
  near(pulseSeconds(off), pulse);
  assert.equal(off.tempo, 240);
  assert.deepEqual(sigs(startSeries(off)), sigs(s));
  // Dotted quarters in 6/8.
  const six = sanitizeMetro({ num: 6, den: 8, groups: [3, 3], unit: 'group', tempo: 80 });
  assert.equal(unitGlyph(startSeries(six)), '♩.');
  near(pulseSeconds(lineView(startSeries(six), 0)), pulseSeconds(six));
  assert.equal(stopSeries(startSeries(six)).tempo, 80);
});

test('bounds: lines, bars', () => {
  let s = example();
  for (let i = 0; i < 30; i++) s = addLine(s);
  assert.equal(seriesLines(s).length, LINES_MAX);
  assert.equal(withLineBars(s, 1, 0).seq.more[0].bars, 1);
  assert.equal(withLineBars(s, 0, 999).seq.bars, 64);
  assert.equal(seriesBars(withLineBars(example(), 0, 1)), 5);
});

test('a line has its levels, groups and beats played; the rest is shared', () => {
  const s = example();
  const v = lineView(s, 1);
  const next = withView(s, 1, sanitizeMetro({ ...v, levels: [4, -3, 1], sound: 'wood' }));
  assert.deepEqual(next.levels, s.levels);
  assert.deepEqual(next.seq.more[0].levels, [4, -3, 1]);
  assert.equal(lineView(next, 0).sound, 'wood');
  assert.ok(!('pace' in next) && !('round' in next));
});

test('subdivision: the same on every line in /2 and /4, none in /8, found again after /8', () => {
  let s = addLine(example());
  s = withView(s, 0, withMeter(lineView(s, 0), 7, 8));
  s = withSharedSubdiv(s, '3');
  assert.deepEqual(
    seriesLines(s).map((l) => l.subdiv),
    ['none', '3', '3'],
  );
  assert.equal(sharedSubdiv(s), '3');
  s = withView(s, 0, withMeter(lineView(s, 0), 4, 4));
  assert.equal(s.subdiv, '3');
  assert.equal(s.subLevels.length, 8);
});

test('silences and ramp count the bars without starting again; clicks cut on the lines that have some', () => {
  const s = { ...example(), gap: { ...example().gap, mode: 'bars', on: 3, off: 2 } };
  const muted = Array.from({ length: 16 }, (_, i) => !!planBar(s, i, 0, 0).mute);
  assert.deepEqual(
    muted,
    muted.map((_, i) => i % 5 >= 3),
  );
  assert.equal(planBar(s, 4, 0, 0).mute.length, 3);
  const ramp = { ...s, ramp: { on: true, to: 140, step: 5, every: 3, end: 'stay' } };
  assert.deepEqual(
    [0, 3, 6, 9, 12, 15].map((i) => planBar(ramp, i, 0, 0).tempo),
    [120, 125, 130, 135, 140, 140],
  );
  near(barSeconds(ramp, planBar(ramp, 6, 0, 0)), (3 * 60) / 130);
  let cut = withSharedSubdiv(withView(s, 0, withMeter(lineView(s, 0), 7, 8)), '8');
  cut = { ...cut, gap: { ...cut.gap, mode: 'random', per: 'click' } };
  assert.ok(gapByClick(cut));
  assert.equal(planBar(cut, 0, 0, 1).cut, undefined);
  assert.equal(planBar(cut, 4, 0, 1).cut.length, 6);
});

test('polyrhythm: starts again with each line', () => {
  const s = withPoly(withLineBars(example(), 0, 3), { on: true, n: 3, bars: 2 });
  const { polys } = cycleEvents(s);
  // 2 hits, 1 hit, 2 hits, then the line of 3/4: 2, 1, 2, 1.
  assert.deepEqual(
    polys.map((p) => p.hit),
    [0, 1, 2, 0, 1, 0, 1, 2, 0, 1, 2],
  );
});

test('grouping: goes over the barlines and the changes, starts again with each round', () => {
  const s = withGrouping(withLineBars(withLineBars(example(), 0, 1), 1, 1), { on: true, value: 'e', n: 5 });
  const v = lineView(s, 0);
  assert.equal(groupingBars(v), 2);
  // 14 eighths in the round: groups start on 0, 5 and 10.
  const starts = [0, 1].flatMap((bar) =>
    groupingNotes(lineView(s, bar), bar)
      .filter((n) => n.i === 0 && !n.held)
      .map((n) => n.k),
  );
  assert.deepEqual(starts, [0, 5, 10]);
  const heard = chunkEvents(
    s,
    [0, 1, 2].map((i) => planBar(s, i, 0, 0)),
  ).events.filter((e) => e.kind === 'group');
  assert.deepEqual(
    heard.map((e) => Math.round(e.t * 1000)),
    [0, 1250, 2500, 3500, 4750],
  );
  assert.equal(groupingBlock(v), null);
  assert.match(spiralSvg(lineView(s, 1), 1, 1 / 3), /data-gk/);
  assert.doesNotMatch(spiralSvg(lineView(s, 1), 1), /NaN/);
});

test('presets, blocks, lists: a series is kept whole, and leaves with the preset that has none', () => {
  const s = withEq(example(), 1, 4, 6);
  assert.deepEqual(sanitizeMetro(JSON.parse(JSON.stringify(s))), s);
  const plain = sanitizeMetro({});
  const p = { id: 'p1', name: 'x', s: presetPart(s) };
  assert.ok(sameAsStored(applyPreset(plain, p), s));
  assert.ok(!('seq' in applyPreset(s, { id: 'p2', name: 'y', s: presetPart(plain) })));
  assert.ok(!('seq' in fromBlock(s, { type: 'staff', time: '3/4', tempo: 100 })));
  const list = { id: 'l', name: 'x', steps: [newStep(p, { kind: 'bars', n: 16 })], pause: 0, end: 'loop' };
  assert.ok(hasSeries(listPlan(/** @type {any} */ (list), [], plain).segs[0].s));
});

test('changed while it plays: the place is kept, or the nearest one', () => {
  const s = example();
  assert.deepEqual(placeIn(withLineBars(s, 0, 9), { line: 1, bar: 2 }), { line: 1, bar: 2 });
  assert.deepEqual(placeIn(withLineBars(s, 1, 2), { line: 1, bar: 3 }), { line: 1, bar: 1 });
  assert.deepEqual(placeIn(s, { line: 5, bar: 0 }), { line: 1, bar: 0 });
});

test('a very slow bar is rendered in pieces, without a click lost', () => {
  const s = sanitizeMetro({ tempo: 20, num: 32, den: 4 });
  const ch = chunkEvents(s, [planBar(s, 0, 0, 0)]);
  const pieces = soundPieces(ch);
  assert.ok(pieces.length > 1 && pieces.every((p) => p.duration <= 10));
  const back = pieces.flatMap((p) => p.events.map((e) => ({ ...e, t: e.t + p.t })));
  assert.equal(back.length, ch.events.length);
  back.forEach((e, i) => near(e.t, ch.events[i].t));
  assert.equal(soundPieces(chunkEvents(sanitizeMetro({}), [planBar(sanitizeMetro({}), 0, 0, 0)])).length, 1);
});
