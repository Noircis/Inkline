/**
 * @module metronome/grouping
 * @description
 * **Grouping** (2.45): a group of equal notes repeated over the bars, without
 * starting again at the barline. Some of its notes sound, the others are
 * silent. Five eighths in 4/4 come back on beat one after five bars. Pure,
 * tested under Node. Part of {@link module:metronome|metronome}.
 *
 * ## Units
 *
 * Every length is a whole number of twelfths of a quarter note, so that half
 * notes, triplets and sixteenths all fall exactly in place, however far.
 *
 * ## Phrase
 *
 * The bars before the group starts again on beat one are the **phrase**: the
 * natural cycle, or a number of bars chosen (1 to 64). In the second case, the
 * last group is cut by the end of the phrase. Everything is computed from the
 * bar of the phrase: nothing adds up from one bar to the next.
 *
 * With swing, the offbeat eighths of a group of eighths move, as those of the
 * subdivision do.
 */

import { grouped, pulseLevels } from './meter.js';

/** Units of a quarter note. */
const QUARTER = 12;

/**
 * Length of each value (units): half, quarter, eighth, sixteenth, then their
 * triplets. Labels: `metro.groupVals.*` keys.
 */
export const GROUP_UNITS = Object.freeze({ h: 24, q: 12, e: 6, s: 3, ht: 16, qt: 8, et: 4, st: 2 });

/** Values offered. */
export const GROUP_VALUES = Object.freeze(Object.keys(GROUP_UNITS));

/** Notes per group offered. */
export const GROUP_SIZES = Object.freeze([2, 3, 4, 5, 6, 7, 9]);

/** Longest phrase chosen (bars). */
export const GROUP_BARS_MAX = 64;

/** Levels of the accented note and of the others. */
const ACCENT = 4;
const PLAIN = 3;

/**
 * Grouping settings.
 * @typedef {Object} GroupingSettings
 * @property {boolean} on
 * @property {string} value One of {@link GROUP_VALUES}.
 * @property {number} n Notes per group, one of {@link GROUP_SIZES}.
 * @property {Array.<boolean>} heard Notes that sound, at least one.
 * @property {boolean} stress The first note that sounds is louder.
 * @property {number} bars Bars before the group starts again on beat one (1 to
 *   {@link GROUP_BARS_MAX}), 0 for the whole cycle.
 * @property {string} sound One of {@link SOUNDS}.
 * @property {boolean} pulses The beats still click underneath.
 */

/**
 * The first `count` notes of a group of `n`.
 * @param {number} n
 * @param {number} count
 * @returns {Array.<boolean>}
 */
export function firstNotes(n, count) {
  return Array.from({ length: n }, (_, i) => i < Math.max(1, count));
}

/**
 * Length of a bar (units).
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
const barUnits = (s) => (s.num * 4 * QUARTER) / s.den;

/**
 * A bar of the phrase: its pulses, its length and its start (units). In a
 * series of time signatures (2.54), the phrase is one round.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar Any number.
 * @returns {{num: number, len: number, from: number}}
 */
function barOf(s, bar) {
  const i = bar % groupingBars(s);
  if (!s.round) return { num: s.num, len: barUnits(s), from: i * barUnits(s) };
  const whole = 4 * QUARTER;
  return { num: s.round.nums[i], len: s.round.lens[i] * whole, from: s.round.starts[i] * whole };
}

/**
 * Greatest common divisor.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/**
 * Bars before the group falls on beat one again by itself.
 * @example
 * // 5 eighths in 4/4: 5 bars; 3 eighths: 3 bars; 3 eighth triplets: 1 bar
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function groupingCycle(s) {
  const len = GROUP_UNITS[s.grouping.value] * s.grouping.n;
  return len / gcd(len, barUnits(s));
}

/**
 * Length of the phrase (bars): the number chosen, or the natural cycle; one
 * round of a series.
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function groupingBars(s) {
  return s.round ? s.round.nums.length : s.grouping.bars || groupingCycle(s);
}

/**
 * Do the offbeats of the group swing?
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function groupingSwings(s) {
  return s.grouping.value === 'e' && !(s.round ? s.round.straight : grouped(s.den));
}

/**
 * Start of note `k` of the phrase (units).
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @returns {number}
 */
function noteStart(s, k) {
  if (groupingSwings(s) && k % 2) return ((k - 1) / 2 + s.swing / 100) * QUARTER;
  return k * GROUP_UNITS[s.grouping.value];
}

/**
 * A note of the group, in a bar.
 * @typedef {Object} GroupNote
 * @property {number} k Note of the phrase (from 0).
 * @property {number} i Note of the group (from 0).
 * @property {number} a Start in the bar (0 to 1); 0 for a note held over the barline.
 * @property {number} b End in the bar (0 to 1).
 * @property {boolean} held It started in the bar before.
 * @property {boolean} cut It goes on in the next bar.
 * @property {number} level 0 (silent) to 4.
 * @property {boolean} first First note of the group that sounds.
 */

/**
 * Notes of the group heard or silent in a bar, the one held over the barline
 * included.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar Bar since the start of the grouping (any number).
 * @returns {Array.<GroupNote>}
 */
export function groupingNotes(s, bar) {
  const g = s.grouping;
  const { len, from } = barOf(s, bar);
  const head = g.heard.indexOf(true);
  const out = [];
  // One note earlier: a swung offbeat may still be held where a straight one is over.
  for (let k = Math.max(0, Math.floor(from / GROUP_UNITS[g.value]) - 1); noteStart(s, k) < from + len; k++) {
    const start = noteStart(s, k);
    const end = noteStart(s, k + 1);
    if (end <= from) continue;
    const i = k % g.n;
    out.push({
      k,
      i,
      a: Math.max(0, start - from) / len,
      b: Math.min(len, end - from) / len,
      held: start < from,
      cut: end > from + len,
      level: !g.heard[i] ? 0 : g.stress && i === head ? ACCENT : PLAIN,
      first: i === head,
    });
  }
  return out;
}

/**
 * Note of the phrase under way at a place of a bar.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar Bar since the start of the grouping.
 * @param {number} f Place in the bar (0 to 1).
 * @returns {number} Its `k`.
 */
export function groupingNoteAt(s, bar, f) {
  const notes = groupingNotes(s, bar);
  return notes[Math.max(0, notes.filter((n) => n.a <= f + 1e-6).length - 1)].k;
}

/**
 * A mark of the graduation.
 * @typedef {Object} GroupMark
 * @property {number} f Place in the bar (0 to 1).
 * @property {boolean} beat On a pulse.
 */

/**
 * Graduation of a bar: the pulses, and the steps of the value of the group,
 * never longer than a quarter note (a quarter note triplet for triplets).
 * The steps go on over the barline like the notes, so a note is always on one.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar Bar since the start of the grouping.
 * @returns {Array.<GroupMark>} In order.
 */
export function groupingMarks(s, bar) {
  const { value } = s.grouping;
  const { num, len, from } = barOf(s, bar);
  const out = Array.from({ length: num }, (_, i) => ({ f: i / num, beat: true }));
  const add = (f) => {
    if (!out.some((m) => Math.abs(m.f - f) < 1e-6)) out.push({ f, beat: false });
  };
  const step = Math.min(GROUP_UNITS[value], value.endsWith('t') ? GROUP_UNITS.qt : GROUP_UNITS.q);
  if (step === GROUP_UNITS[value]) groupingNotes(s, bar).forEach((n) => n.held || add(n.a));
  else {
    for (let u = Math.ceil(from / step) * step; u < from + len; u += step) add((u - from) / len);
  }
  return out.sort((x, y) => x.f - y.f);
}

/**
 * Are the beats silenced by the grouping ("clicks of the beats" off)?
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function beatsMuted(s) {
  return s.grouping.on && !s.grouping.pulses;
}

/**
 * Level of each pulse as heard: those of the time signature and of the jazz
 * mode, all silent when the grouping plays alone.
 * @param {module:metronome~MetroSettings} s
 * @returns {Array.<number>}
 */
export function heardLevels(s) {
  return beatsMuted(s) ? Array(s.num).fill(0) : pulseLevels(s);
}

/**
 * Does something else than the tempo and the choice of the notes differ, so
 * that the phrase must start again?
 * @param {module:metronome~MetroSettings} a
 * @param {module:metronome~MetroSettings} b
 * @returns {boolean}
 */
export function groupingRestarts(a, b) {
  const key = (s) =>
    s.grouping.on ? [s.grouping.value, s.grouping.n, s.grouping.bars, s.num, s.den].join() : '';
  return key(a) !== key(b);
}
