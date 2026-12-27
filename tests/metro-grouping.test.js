// Grouping (2.45): placement of the notes over the bars, phrase, graduation, settings, spiral.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GROUP_SIZES,
  GROUP_VALUES,
  METRO_DEFAULTS,
  applyPreset,
  beatsMuted,
  chunkEvents,
  cycleBars,
  cycleEvents,
  dialSvg,
  firstNotes,
  groupingBars,
  groupingBlock,
  groupingCycle,
  groupingMarks,
  groupingNoteAt,
  groupingNotes,
  groupingRestarts,
  heardLevels,
  planBar,
  presetPart,
  sameAsStored,
  sanitizeMetro,
  spiralSvg,
  streams,
  toggleGroupNote,
  wheelSvg,
  withGrouping,
  withPoly,
  writtenAt,
} from '../js/metronome.js';
import { qlen } from '../js/model.js';
import { METERS, placementItems, slotsOf } from '../js/placements.js';
import { newItem, sanitizeProgram } from '../js/practice.js';
import { listPlan, newStep, sanitizeList } from '../js/metro-lists.js';

/** Length of each value in quarter notes, written apart from the code. */
const QUARTERS = { h: 2, ht: 4 / 3, q: 1, qt: 2 / 3, e: 1 / 2, et: 1 / 3, s: 1 / 4, st: 1 / 6 };
const S = (g, p = {}) => sanitizeMetro({ ...METRO_DEFAULTS, tempo: 60, ...p, grouping: { on: true, ...g } });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg || ''} ${a} ≠ ${b}`);
const starts = (s, bar) =>
  groupingNotes(s, bar)
    .filter((n) => n.level && !n.held)
    .map((n) => Math.round(n.a * s.num * 1000) / 1000);
const plans = (s, n) => Array.from({ length: n }, (_, i) => planBar(s, i, 0, 0));

test('the eight values, every size, one note to all: each note is where it should be, up to beat one', () => {
  assert.deepEqual([...GROUP_VALUES].sort(), Object.keys(QUARTERS).sort());
  for (const [num, den] of [[4, 4], [3, 4], [7, 4], [2, 2], [7, 8], [6, 8], [5, 16]]) // prettier-ignore
    for (const value of GROUP_VALUES)
      for (const n of GROUP_SIZES)
        for (let count = 1; count <= n; count++) {
          const s = S({ value, n, heard: firstNotes(n, count), pulses: false }, { num, den });
          const bars = groupingCycle(s);
          const bar = (num * 4) / den;
          const q = QUARTERS[value];
          // At 60, a pulse lasts a second: seconds back to quarter notes.
          const { events } = chunkEvents(s, plans(s, 2 * bars));
          const want = [];
          for (let k = 0; k * q < 2 * bars * bar - 1e-6; k++) if (k % n < count) want.push(k * q);
          const label = `${num}/${den} ${count} of ${n} ${value}`;
          assert.equal(events.length, want.length, label);
          events.forEach((e, i) => near((e.t * 4) / den, want[i], label));
          // Back on beat one after the cycle, and not before.
          for (let b = 1; b <= bars; b++) {
            const back = Math.abs((b * bar) / (q * n) - Math.round((b * bar) / (q * n))) < 1e-6;
            assert.equal(back, b === bars, `${label}, bar ${b}`);
          }
        }
});

test('five eighths, three of them, bar after bar in 4/4', () => {
  const s = S({ value: 'e', n: 5, heard: firstNotes(5, 3) });
  assert.equal(groupingBars(s), 5);
  assert.deepEqual(starts(s, 0), [0, 0.5, 1, 2.5, 3, 3.5]);
  assert.deepEqual(starts(s, 1), [1, 1.5, 2, 3.5]);
  assert.deepEqual(starts(s, 2), [0, 0.5, 2, 2.5, 3]);
  assert.deepEqual(starts(s, 5), starts(s, 0));
});

test('half notes and their triplets go over the barline', () => {
  const s = S({ value: 'ht', n: 5, heard: firstNotes(5, 5) });
  const [last] = groupingNotes(s, 0).slice(-1);
  assert.equal(last.cut, false); // three in the time of two: they fill the bar
  const three = S({ value: 'h', n: 3, heard: firstNotes(3, 3) }, { num: 3 });
  assert.equal(groupingNotes(three, 0).at(-1).cut, true);
  assert.deepEqual([groupingNotes(three, 1)[0].held, groupingNotes(three, 1)[0].k], [true, 1]);
  assert.deepEqual(starts(three, 1), [1]);
});

test('a number of bars chosen: the last group is cut, the phrase starts again on beat one', () => {
  for (const bars of [1, 2, 4, 8, 12, 64]) {
    const s = S({ value: 'e', n: 5, heard: firstNotes(5, 5), bars });
    assert.equal(groupingBars(s), bars);
    const first = groupingNotes(s, bars)[0];
    assert.deepEqual([first.k, first.i, first.held, first.level], [0, 0, false, 4]);
    assert.equal(groupingNotes(s, bars - 1).at(-1).k, bars * 8 - 1);
  }
});

test('any note of the group can be the one that sounds; the accent goes to the first one', () => {
  const s = S({ value: 'e', n: 3, heard: [false, true, true] });
  assert.deepEqual(starts(s, 0), [0.5, 1, 2, 2.5, 3.5]);
  assert.deepEqual(
    groupingNotes(s, 0).map((n) => n.level),
    [0, 4, 3, 0, 4, 3, 0, 4],
  );
  const flat = withGrouping(s, { stress: false });
  assert.deepEqual([...new Set(groupingNotes(flat, 0).map((n) => n.level))], [0, 3]);
});

test('swing moves the offbeats of eighths only', () => {
  const g = { value: 'e', n: 3, heard: firstNotes(3, 3) };
  const s = S(g, { swing: 67 });
  assert.deepEqual(starts(s, 0), [0, 0.67, 1, 1.67, 2, 2.67, 3, 3.67]);
  assert.deepEqual(starts(S(g, { swing: 67, num: 6, den: 8 }), 0), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(starts(S({ ...g, value: 'q' }, { swing: 67 }), 0), [0, 1, 2, 3]);
});

test('note under way at a place of the bar', () => {
  const s = S({ value: 'e', n: 5 });
  assert.deepEqual([0, 0.124, 0.125, 0.99].map((f) => groupingNoteAt(s, 0, f)), [0, 0, 1, 7]); // prettier-ignore
  assert.equal(groupingNoteAt(s, 1, 0), 8);
  assert.equal(groupingNoteAt(S({ value: 'h', n: 3 }, { num: 3 }), 1, 0), 1); // held
});

test('graduation: the value of the group, a quarter note at most, every note on a mark', () => {
  const count = (value, p) => groupingMarks(S({ value, n: 5 }, p), 0).length;
  // Quarter note triplets: 6 steps, two of them on beats 1 and 3.
  assert.deepEqual(['h', 'q', 'e', 's', 'ht', 'qt', 'et', 'st'].map((v) => count(v)), [4, 4, 8, 16, 8, 8, 12, 24]); // prettier-ignore
  assert.equal(count('q', { num: 7, den: 8 }), 7);
  for (const value of GROUP_VALUES)
    for (const [num, den] of [[4, 4], [7, 8], [5, 16]]) // prettier-ignore
      for (let bar = 0; bar < 9; bar++) {
        const s = S({ value, n: 5 }, { num, den, swing: 60 });
        const marks = groupingMarks(s, bar);
        for (const n of groupingNotes(s, bar))
          if (!n.held) assert.ok(marks.some((m) => Math.abs(m.f - n.a) < 1e-6), `${value} ${num}/${den}`); // prettier-ignore
      }
});

test('the subdivision and the polyrhythm are silent; the beats can be too', () => {
  const s = S({ value: 'e', n: 3 }, { subdiv: '16', poly: { on: true, n: 3, bars: 1 } });
  assert.equal(s.poly.on, false);
  assert.equal(s.subdiv, '16'); // kept for later
  const kinds = (x) => [...new Set(cycleEvents(x).events.map((e) => e.kind))].sort();
  assert.deepEqual(kinds(s), ['group', 'pulse']);
  const alone = withGrouping(s, { pulses: false });
  assert.ok(beatsMuted(alone));
  assert.deepEqual(heardLevels(alone), [0, 0, 0, 0]);
  assert.deepEqual(kinds(alone), ['group']);
  assert.deepEqual(kinds(withGrouping(alone, { on: false })), ['pulse', 'sub']);
  assert.equal(withPoly(s, { on: true }).grouping.on, false);
  assert.equal(withGrouping(withPoly(s, { on: true }), { on: true }).poly.on, false);
});

test('silences: the group is silent too, and goes on counting', () => {
  const g = { value: 'e', n: 5, heard: firstNotes(5, 1) };
  const s = S(g, { gap: { mode: 'bars', on: 1, off: 1 } });
  assert.equal(cycleBars(s), 10);
  const times = (x) => cycleEvents(x).events.filter((e) => e.kind === 'group').map((e) => e.t); // prettier-ignore
  const all = [...times(S(g)), ...times(S(g)).map((t) => t + 20)];
  const heard = all.filter((t) => Math.floor(t / 4) % 2 === 0);
  times(s).forEach((t, i) => near(t, heard[i]));
  assert.equal(times(s).length, heard.length);
});

test('tempo ramp: the group keeps its place in the beats', () => {
  const s = S({ value: 'e', n: 5 }, { ramp: { on: true, to: 90, step: 30, every: 1, end: 'stay' } });
  const { events, marks } = chunkEvents(s, plans(s, 5));
  const beats = (t) => {
    const i = marks.findLastIndex((m) => m.t <= t + 1e-9);
    return i + ((t - marks[i].t) * marks[i].tempo) / 60;
  };
  events.filter((e) => e.kind === 'group').forEach((e, k) => near(beats(e.t), k * 2.5));
});

test('a stream in two chunks plays what one does, from where the grouping started', () => {
  const s = S({ value: 'et', n: 7, bars: 12 }, { num: 5 });
  assert.ok(streams(s));
  const p = plans(s, 24);
  const whole = chunkEvents(s, p);
  const a = chunkEvents(s, p.slice(0, 7), 30, 0);
  const b = chunkEvents(s, p.slice(7), 37, 7);
  const both = [...a.events, ...b.events.map((e) => ({ ...e, t: e.t + a.duration }))];
  assert.equal(both.length, whole.events.length);
  both.forEach((e, i) => near(e.t, whole.events[i].t));
  assert.deepEqual([b.marks[0].bar, b.marks[0].phrase], [37, 7]);
});

test('a short phrase is a loop, a long one a stream, whatever the tempo', () => {
  for (const tempo of [20, 400]) {
    assert.equal(streams(S({ value: 'e', n: 5 }, { tempo })), false);
    assert.equal(streams(S({ value: 'e', n: 5, bars: 64 }, { tempo })), true);
  }
});

test('what makes the phrase start again', () => {
  const s = S({ value: 'e', n: 5 });
  assert.equal(groupingRestarts(s, { ...s, tempo: 90 }), false);
  assert.equal(groupingRestarts(s, toggleGroupNote(s, 2)), false);
  assert.equal(groupingRestarts(s, withGrouping(s, { bars: 8 })), true);
  assert.equal(groupingRestarts(s, withGrouping(s, { on: false })), true);
});

test('settings: old ones load without grouping, wrong ones fall back, one note always sounds', () => {
  assert.deepEqual(sanitizeMetro({ tempo: 90 }).grouping, METRO_DEFAULTS.grouping);
  assert.deepEqual(
    sanitizeMetro({ grouping: { on: 1, value: 'x', n: 8, heard: [true], bars: 65, sound: 'x' } }).grouping,
    METRO_DEFAULTS.grouping,
  );
  assert.deepEqual(S({ n: 5, heard: Array(5).fill(false) }).grouping.heard, firstNotes(5, 1));
  const s = S({ n: 5, heard: [false, true, false, true, false] });
  assert.deepEqual(withGrouping(s, { n: 3 }).grouping.heard, [false, true, false]);
  assert.deepEqual(withGrouping(s, { n: 7 }).grouping.heard, [false, true, false, true, false, false, false]);
  const one = S({ n: 3 });
  assert.deepEqual(toggleGroupNote(one, 0).grouping.heard, [true, false, false]);
  assert.deepEqual(toggleGroupNote(one, 2).grouping.heard, [true, false, true]);
});

test('presets, notes and lists keep the grouping', () => {
  const s = S({ value: 'st', n: 7, heard: [true, false, true, false, false, false, true], bars: 12 });
  const p = { id: 'p1', name: 'Seven', s: presetPart(s) };
  assert.deepEqual(applyPreset(sanitizeMetro({}), p).grouping, s.grouping);
  assert.ok(sameAsStored(s, JSON.parse(JSON.stringify(presetPart(s)))));
  assert.ok(!sameAsStored(withGrouping(s, { bars: 0 }), presetPart(s)));
  const old = presetPart(sanitizeMetro({}));
  delete old.grouping;
  assert.ok(sameAsStored(sanitizeMetro({}), old)); // a note saved before 2.45
  const list = sanitizeList({ id: 'l1', name: 'L', steps: [newStep(p)] });
  assert.deepEqual(listPlan(list, [], sanitizeMetro({})).segs[0].s.grouping, s.grouping);
});

test('dial: the spiral in place of the tempos around, three turns, notes to light', () => {
  const labels = { pulse: (n) => `P${n}`, zone: 'T', poly: 'H' };
  const s = S({ value: 'e', n: 5, heard: firstNotes(5, 3) });
  const svg = dialSvg(s, labels);
  assert.match(svg, /id="mSpiral"/);
  assert.doesNotMatch(svg, /id="mUp"|class="cv"|data-click/);
  assert.match(dialSvg(withGrouping(s, { on: false }), labels), /id="mUp"/);
  const bar2 = spiralSvg(s, 1);
  assert.deepEqual([...bar2.matchAll(/data-gk="(\d+)"/g)].map((m) => Number(m[1])).reverse(), [8, 9, 10, 11, 12, 13, 14, 15]); // prettier-ignore
  assert.equal(bar2.match(/class="gn t2/g).length, 8);
  assert.doesNotMatch(bar2 + svg + wheelSvg(s), /NaN|undefined/);
  assert.match(wheelSvg(withGrouping(s, { on: false, bars: 8 })), /1\/8</);
});

test('spiral: it starts at the beat played, a whole bar ahead, no note cut', () => {
  const s = S({ value: 'e', n: 5, heard: firstNotes(5, 3) });
  const lit = (bar, at) => [...spiralSvg(s, bar, at).matchAll(/data-gk="(\d+)"/g)].map((m) => +m[1]).sort((a, b) => a - b); // prettier-ignore
  assert.deepEqual(lit(1, 0.75), [14, 15, 16, 17, 18, 19, 20, 21]);
  // At the end of the phrase, what comes is its start.
  assert.deepEqual(lit(4, 0.5), [0, 1, 2, 3, 36, 37, 38, 39]);
  for (const value of GROUP_VALUES)
    for (const [num, den] of [[4, 4], [7, 8], [5, 16], [2, 2]]) // prettier-ignore
      for (const bars of [0, 1, 3])
        for (let bar = 0; bar < 4; bar++)
          for (let beat = 0; beat < num; beat++) {
            const x = S({ value, n: 3, bars }, { num, den, swing: 62 });
            const svg = spiralSvg(x, bar, beat / num);
            assert.doesNotMatch(svg, /NaN|undefined|t3|t-1/);
            // Every note under way during the beat can be lit.
            for (const f of [0, 0.4, 0.99]) {
              const k = groupingNoteAt(x, bar, (beat + f) / num);
              assert.ok(svg.includes(`data-gk="${k}"`), `${value} ${num}/${den} ${bars} ${bar}.${beat}`);
            }
          }
});

const text = (items) => items.map((it) => (it.r ? 'r' : '') + it.d + (it.dot ? '.' : '') + (it.tup ? 't' : '')).join(' '); // prettier-ignore

test('written: the rules of the practice screen "Placements", bar by bar', () => {
  const step = { e: 0.5, s: 0.25, et: 1 / 3 };
  const sub = { e: '8', s: '16', et: '3' };
  for (const m of METERS)
    for (const value of m.kind === 'simple' ? ['e', 's', 'et'] : ['e'])
      for (const n of GROUP_SIZES) {
        const [num, den] = m.time.split('/').map(Number);
        const groups = den === 8 ? m.groups : undefined;
        const s = S({ value, n, heard: firstNotes(n, 2) }, { num, den, groups });
        const slots = slotsOf(m, sub[value]);
        assert.equal(slots * step[value], (num * 4) / den);
        const want = [];
        for (let bar = 0; bar < groupingBars(s); bar++) {
          const on = Array.from({ length: slots }, (_, i) => i).filter((i) => (bar * slots + i) % n < 2);
          want.push(...placementItems(on, m, sub[value]));
        }
        assert.deepEqual(groupingBlock(s).block.items, want, `${m.key} ${value} ${n}`);
      }
});

test('written: every value and time signature fills its bars; the item played is the right one', () => {
  for (const den of [2, 4, 8, 16])
    for (let num = 1; num <= 13; num++)
      for (const value of GROUP_VALUES)
        for (const swing of [50, 67]) {
          const s = S({ value, n: 5, heard: [true, false, true, false, false] }, { num, den, swing });
          const w = groupingBlock(s);
          const label = `${num}/${den} ${value}`;
          if (!w) {
            assert.ok(value.endsWith('t') && den >= 8, label);
            continue;
          }
          const bars = groupingBars(s);
          near(w.block.items.reduce((sum, it) => sum + qlen(it), 0), (bars * num * 4) / den, label); // prettier-ignore
          const notes = [];
          for (let bar = 0; bar < bars; bar++)
            for (const n of groupingNotes(s, bar))
              if (n.level && !n.held) {
                const i = writtenAt(s, w.places, bar, n.a + 1e-7);
                assert.ok(!w.block.items[i].r, label);
                assert.equal(w.places[i].first, n.first, label);
                notes.push(i);
              }
          assert.equal(new Set(notes).size, w.block.items.filter((it) => !it.r).length, label);
        }
});

test('written: triplets of sixteenths, sixteenths in 7/8, triplets that cross the beats', () => {
  const st = groupingBlock(S({ value: 'st', n: 5, heard: firstNotes(5, 1) })).block.items;
  assert.equal(text(st.slice(0, 3)), '8 r8t 16t'); // the 1st and the 6th of six
  assert.match(text(groupingBlock(S({ value: 's', n: 5, heard: firstNotes(5, 3) }, { num: 7, den: 8 })).block.items), /^16 16 8 /); // prettier-ignore
  assert.equal(groupingBlock(S({ value: 'et', n: 5 }, { num: 7, den: 8 })), null);
});

test('practice item: all the settings, always a grouping', () => {
  const s = S({ value: 'e', n: 5, bars: 12 }, { tempo: 132, num: 3 });
  const it = newItem({ kind: 'grouping', metro: presetPart(s) });
  assert.deepEqual(it.metro, presetPart(s));
  const p = sanitizeProgram({ id: 'p1', name: 'P', items: [it, { id: 'i2', kind: 'grouping' }] });
  assert.deepEqual(p.items[0], it);
  assert.equal(p.items[1].metro.grouping.on, true);
  assert.equal('written' in it.metro, false); // a way to look at it, not a setting
  assert.equal(sanitizeMetro({ written: 1 }).written, false);
});
