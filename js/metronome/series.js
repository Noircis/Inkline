/**
 * @module metronome/series
 * @description
 * **Series of time signatures** (2.54): 4 bars of 4/4, then 4 bars of 3/4,
 * and again. Pure, tested under Node. Part of {@link module:metronome|metronome};
 * the changes are in {@link module:metronome/series-edit|series-edit}.
 *
 * ## Lines
 *
 * A line is a number of bars of one time signature, with its groups, its
 * levels and the beats it plays. The first line is the settings themselves
 * (`num`, `den`, `levels`…), the others are in `seq.more`: settings without a
 * series are unchanged, and an older version of the app plays the first line.
 *
 * ## One line at a time
 *
 * {@link lineView} gives the settings of one line as if it were alone. All
 * that draws or plays a bar takes them, and knows nothing of the series.
 *
 * ## Tempo and equivalence
 *
 * The tempo counts the same note value for the whole series (`seq.unit`), so
 * its number never changes. By default a note lasts the same on every line.
 * An **equivalence** (`eq`) says otherwise: `♩ = ♩.` on a line means that its
 * dotted quarter lasts as long as a quarter at the tempo. It refers to the
 * tempo, not to the line before: moving or removing a line changes no other,
 * and nothing adds up from one round to the next.
 */

import { grouped } from './meter.js';

/** Most lines in a series, and most bars in a line. */
export const LINES_MAX = 16;
export const LINE_BARS_MAX = 64;

/** Note values of an equivalence and of the tempo, in sixteenths. Labels: `metro.series.values.*` keys. */
export const EQ_VALUES = Object.freeze([1, 2, 3, 4, 6, 8, 12]);
/** Largest ratio between the two notes of an equivalence. */
const EQ_RATIO = 4;

/** Settings that belong to a line; the others are shared. */
export const LINE_FIELDS = Object.freeze([
  'num',
  'den',
  'groups',
  'levels',
  'subdiv',
  'subLevels',
  'jazz',
  'onceBeat',
]);

/**
 * A line after the first one (which has the same fields, in the settings and in `seq`).
 * @typedef {Object} SeriesLine
 * @property {number} bars 1 to {@link LINE_BARS_MAX}.
 * @property {Array.<number>} [eq] Equivalence: a note at the tempo, the note of this line that lasts as
 *   long ({@link EQ_VALUES}). Absent: every note lasts the same, `♩ = ♩`.
 * @property {number} num
 * @property {number} den
 * @property {Array.<number>} groups
 * @property {Array.<number>} levels
 * @property {string} subdiv
 * @property {Array.<number>} subLevels
 * @property {string} jazz
 * @property {number} onceBeat
 */

/**
 * Series settings (`seq`, absent when there never was one).
 * @typedef {Object} SeriesSettings
 * @property {boolean} on
 * @property {number} unit Note value the tempo counts, one of {@link EQ_VALUES}.
 * @property {number} bars Bars of the first line.
 * @property {Array.<number>} [eq] Equivalence of the first line.
 * @property {Array.<SeriesLine>} more The other lines, at least one.
 */

/**
 * Place in a series.
 * @typedef {Object} SeriesPlace
 * @property {number} line Line (from 0).
 * @property {number} bar Bar of the line (from 0).
 */

/**
 * Does the metronome play a series?
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function hasSeries(s) {
  return !!s.seq && s.seq.on;
}

/**
 * Can these two notes be equivalent? Known values, not too far apart.
 * @param {*} a
 * @param {*} b
 * @returns {boolean}
 */
export function validEq(a, b) {
  return EQ_VALUES.includes(a) && EQ_VALUES.includes(b) && a <= b * EQ_RATIO && b <= a * EQ_RATIO;
}

/**
 * Every line, the first one included.
 * @param {module:metronome~MetroSettings} s
 * @returns {Array.<SeriesLine>} A single line without a series.
 */
export function seriesLines(s) {
  const first = Object.fromEntries(LINE_FIELDS.map((k) => [k, s[k]]));
  const { bars = 1, eq, more = [] } = s.seq || {};
  return [/** @type {any} */ ({ bars, ...(eq ? { eq } : {}), ...first }), ...more];
}

/**
 * Bars of one round of the series.
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function seriesBars(s) {
  return s.seq.bars + s.seq.more.reduce((n, l) => n + l.bars, 0);
}

/**
 * A line within the bounds of the series.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @returns {number}
 */
export function lineIn(s, k) {
  return hasSeries(s) ? Math.max(0, Math.min(s.seq.more.length, k)) : 0;
}

/**
 * Place of bar `i` of the session, when it starts on the first line.
 * @example
 * // 4 × 4/4 then 4 × 3/4: bar 5 is the second bar of the second line
 * @param {module:metronome~MetroSettings} s
 * @param {number} i
 * @returns {SeriesPlace}
 */
export function placeOf(s, i) {
  let bar = i % seriesBars(s);
  const lines = seriesLines(s);
  let line = 0;
  while (bar >= lines[line].bars) bar -= lines[line++].bars;
  return { line, bar };
}

/**
 * The bar after a place; after the last one, the first line again. A place
 * that no longer exists (the line was shortened or removed) goes to the next line.
 * @param {module:metronome~MetroSettings} s
 * @param {SeriesPlace} at
 * @returns {SeriesPlace}
 */
export function nextPlace(s, at) {
  const lines = seriesLines(s);
  const l = lines[at.line];
  if (l && at.bar + 1 < l.bars) return { line: at.line, bar: at.bar + 1 };
  return { line: at.line + 1 < lines.length ? at.line + 1 : 0, bar: 0 };
}

/**
 * The nearest place that exists, after the series was changed.
 * @param {module:metronome~MetroSettings} s
 * @param {SeriesPlace} at
 * @returns {SeriesPlace}
 */
export function placeIn(s, at) {
  const line = lineIn(s, at.line);
  return { line, bar: Math.min(at.bar, seriesLines(s)[line].bars - 1) };
}

/**
 * Bars of the round before a line.
 * @param {module:metronome~MetroSettings} s
 * @param {number} line
 * @returns {number}
 */
export function barsBefore(s, line) {
  return seriesLines(s)
    .slice(0, line)
    .reduce((n, l) => n + l.bars, 0);
}

/**
 * How a line follows the tempo of the series.
 * @typedef {Object} LinePace
 * @property {number} per Pulses of the line in one count of the tempo (any number).
 * @property {number} unit Note value the tempo counts (sixteenths).
 */

/**
 * The bars of a round, for a grouping that goes over them.
 * @typedef {Object} SeriesRound
 * @property {Array.<number>} nums Pulses of each bar.
 * @property {Array.<number>} lens Length of each bar (whole notes).
 * @property {Array.<number>} starts Start of each bar (whole notes).
 * @property {boolean} straight A line is in /8 or /16: its eighths cannot swing.
 */

/** Views already worked out, by settings (never changed in place). */
const viewsOf = new WeakMap();

/**
 * @param {Array.<SeriesLine>} lines
 * @returns {SeriesRound}
 */
function roundOf(lines) {
  const bars = lines.flatMap((l) => Array(l.bars).fill(l));
  let at = 0;
  return {
    nums: bars.map((l) => l.num),
    lens: bars.map((l) => l.num / l.den),
    starts: bars.map((l) => (at += l.num / l.den) - l.num / l.den),
    straight: lines.some((l) => grouped(l.den)),
  };
}

/**
 * Settings of one line, as if it were alone. Without a series, the settings
 * themselves.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k Line (kept within the bounds).
 * @returns {module:metronome~MetroSettings}
 */
export function lineView(s, k) {
  if (!hasSeries(s)) return s;
  let views = viewsOf.get(s);
  if (!views) viewsOf.set(s, (views = []));
  const i = lineIn(s, k);
  if (views[i]) return views[i];
  const lines = seriesLines(s);
  const { seq, ...shared } = s;
  const own = Object.fromEntries(LINE_FIELDS.map((f) => [f, lines[i][f]]));
  const [a, b] = lines[i].eq || [1, 1];
  const pace = { per: (seq.unit * b * lines[i].den) / (16 * a), unit: seq.unit };
  const round = s.grouping.on ? { round: roundOf(lines) } : {};
  return (views[i] = { ...shared, ...own, unit: 'pulse', pace, ...round });
}

/**
 * Subdivision of the series: the one of its lines in /2 and /4.
 * @param {module:metronome~MetroSettings} s
 * @returns {string}
 */
export function sharedSubdiv(s) {
  if (!hasSeries(s)) return s.subdiv;
  const l = seriesLines(s).find((x) => !grouped(x.den));
  return l ? l.subdiv : 'none';
}
