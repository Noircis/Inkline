/**
 * @module metronome/series-edit
 * @description
 * Changes to a **series of time signatures** (2.54): switch it on or off,
 * add, move and remove lines, number of bars, equivalence, and changes made to
 * one line as if it were alone. Pure, tested under Node. Part of
 * {@link module:metronome|metronome}; see {@link module:metronome/series|series}.
 */

import { canCountGroups, clampTempo, grouped, pulseSeconds } from './meter.js';
import {
  LINES_MAX,
  LINE_BARS_MAX,
  LINE_FIELDS,
  hasSeries,
  lineIn,
  lineView,
  seriesLines,
  sharedSubdiv,
  validEq,
} from './series.js';
import { sanitizeMetro, withSubdiv } from './settings.js';

/** Fields of the settings that a line never changes for the others. */
const NOT_SHARED = ['unit', 'seq', 'pace', 'round', ...LINE_FIELDS];

/**
 * Settings with other lines.
 * @param {module:metronome~MetroSettings} s
 * @param {Array.<module:metronome/series~SeriesLine>} lines
 * @param {Object} [patch] Other fields of `seq`.
 * @returns {module:metronome~MetroSettings}
 */
function withLines(s, lines, patch = {}) {
  const { bars, eq, ...first } = lines[0];
  return sanitizeMetro({ ...s, ...first, seq: { ...s.seq, ...patch, bars, eq, more: lines.slice(1) } });
}

/**
 * Switches the series on: the one there was, or two lines like the bar
 * played. The tempo keeps counting the same note.
 * @param {module:metronome~MetroSettings} s
 * @returns {module:metronome~MetroSettings}
 */
export function startSeries(s) {
  if (hasSeries(s)) return s;
  const unit = (16 / s.den) * (s.unit === 'group' && canCountGroups(s) ? s.groups[0] : 1);
  const lines = s.seq ? seriesLines(s) : [0, 1].map(() => ({ ...seriesLines(s)[0], bars: 4 }));
  return withLines(s, lines, { on: true, unit });
}

/**
 * Switches the series off: its first line plays alone, at the same speed. The
 * lines are kept for the next time.
 * @param {module:metronome~MetroSettings} s
 * @returns {module:metronome~MetroSettings}
 */
export function stopSeries(s) {
  if (!hasSeries(s)) return s;
  const pulse = pulseSeconds(lineView(s, 0));
  const unit = canCountGroups(s) ? 'group' : 'pulse';
  const count = unit === 'group' ? s.groups[0] : 1;
  return sanitizeMetro({
    ...s,
    unit,
    tempo: clampTempo(60 / (pulse * count)),
    seq: { ...s.seq, on: false },
  });
}

/**
 * Adds a line at the end, like the last one.
 * @param {module:metronome~MetroSettings} s
 * @returns {module:metronome~MetroSettings}
 */
export function addLine(s) {
  const lines = seriesLines(s);
  return lines.length >= LINES_MAX ? s : withLines(s, [...lines, { ...lines[lines.length - 1] }]);
}

/**
 * Removes a line; two are left at least.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @returns {module:metronome~MetroSettings}
 */
export function removeLine(s, k) {
  const lines = seriesLines(s);
  return lines.length < 3
    ? s
    : withLines(
        s,
        lines.filter((_, i) => i !== k),
      );
}

/**
 * Moves a line up (`-1`) or down (`+1`).
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @param {number} dir
 * @returns {module:metronome~MetroSettings}
 */
export function moveLine(s, k, dir) {
  const lines = seriesLines(s);
  if (!lines[k] || !lines[k + dir]) return s;
  [lines[k], lines[k + dir]] = [lines[k + dir], lines[k]];
  return withLines(s, lines);
}

/**
 * Settings with other fields for one line.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @param {Object} patch
 * @returns {module:metronome~MetroSettings}
 */
const patchLine = (s, k, patch) =>
  withLines(
    s,
    seriesLines(s).map((l, i) => (i === k ? { ...l, ...patch } : l)),
  );

/**
 * Sets the bars of a line, within the bounds.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @param {number} n
 * @returns {module:metronome~MetroSettings}
 */
export function withLineBars(s, k, n) {
  return patchLine(s, k, { bars: Math.min(LINE_BARS_MAX, Math.max(1, Math.round(n) || 1)) });
}

/**
 * Sets the equivalence of a line: a note at the tempo, the note of this line
 * that lasts as long.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k
 * @param {number} a
 * @param {number} b
 * @returns {module:metronome~MetroSettings}
 */
export function withEq(s, k, a, b) {
  return patchLine(s, k, { eq: validEq(a, b) ? [a, b] : undefined });
}

/**
 * Settings after the subdivision is changed: on every line in /2 and /4.
 * @param {module:metronome~MetroSettings} s
 * @param {string} subdiv
 * @returns {module:metronome~MetroSettings}
 */
export function withSharedSubdiv(s, subdiv) {
  if (!hasSeries(s)) return withSubdiv(s, subdiv);
  return withLines(
    s,
    seriesLines(s).map((l) => (grouped(l.den) ? l : { ...l, subdiv, subLevels: null })),
  );
}

/**
 * Puts back a line changed as if it were alone ({@link module:metronome/series.lineView|lineView}):
 * what belongs to a line goes to that line, the rest to the whole series.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k Line that was changed.
 * @param {module:metronome~MetroSettings} next
 * @returns {module:metronome~MetroSettings} `next` itself without a series.
 */
export function withView(s, k, next) {
  if (!hasSeries(s)) return next;
  const i = lineIn(s, k);
  const before = seriesLines(s)[i];
  // Back from /8, a line takes the subdivision of the others.
  const line = grouped(before.den) && !grouped(next.den) ? withSubdiv(next, sharedSubdiv(s)) : next;
  const shared = Object.fromEntries(Object.entries(next).filter(([f]) => !NOT_SHARED.includes(f)));
  return patchLine({ ...s, ...shared }, i, Object.fromEntries(LINE_FIELDS.map((f) => [f, line[f]])));
}
