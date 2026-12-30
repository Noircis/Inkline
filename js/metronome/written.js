/**
 * @module metronome/written
 * @description
 * The **grouping written as a rhythm** (2.46): the bars of its phrase as a
 * rhythm line, ready to be drawn by
 * {@link module:render-staff.staffSvg|staffSvg}. Pure, tested under Node.
 * Part of {@link module:metronome|metronome}.
 *
 * ## Writing rules
 *
 * Those of the practice screen "Placements" ({@link module:placements|placements}):
 * each beat is written on its own, a note lasts until the next one or the end
 * of its beat, there are no ties, two empty beats share a half rest. What
 * counts is where a note starts, not how long the group makes it last.
 *
 * The tables of that module write beats in eighths, sixteenths and triplets.
 * The metronome has more cases, written here in the same spirit:
 * - triplets of sixteenths: two groups of three in a beat;
 * - sixteenths in a group of three eighths, and the groups of /16: the longest
 *   simple value up to the next note, rests for what is left.
 *
 * Triplets are only written over quarter-note beats: in 7/8 or 6/8, theirs
 * would cross the beats ({@link groupingBlock} returns `null`).
 */

import { placementCell, writeCells } from '../placements.js';
import { GROUP_UNITS, groupingBars, groupingNoteAt, groupingNotes, groupingSwings } from './grouping.js';

/** Simple values, longest first: their length in sixteenths. */
const VALUES = [
  { len: 6, it: { d: 'q', dot: true } },
  { len: 4, it: { d: 'q' } },
  { len: 3, it: { d: '8', dot: true } },
  { len: 2, it: { d: '8' } },
  { len: 1, it: { d: '16' } },
];

/**
 * Rests that fill `n` sixteenths.
 * @param {number} n
 * @returns {Array.<module:model~StaffItem>}
 */
function rests(n) {
  const out = [];
  for (const { len, it } of VALUES)
    for (; n >= len; n -= len) out.push(/** @type {module:model~StaffItem} */ ({ ...it, r: true }));
  return out;
}

/**
 * Writes a group of sixteenths of any length.
 * @example
 * sixteenths('x..x..') // two dotted eighths
 * @param {string} key One character a sixteenth: `x` played, `.` silent.
 * @returns {Array.<module:model~StaffItem>}
 */
function sixteenths(key) {
  const out = rests(key.search(/x|$/));
  for (const [note] of key.matchAll(/x\.*/g)) {
    const v = VALUES.find((x) => x.len <= note.length);
    out.push(/** @type {module:model~StaffItem} */ ({ ...v.it }), ...rests(note.length - v.len));
  }
  return out;
}

/**
 * Writes a beat of triplets of sixteenths: each half is a group of three; a
 * note alone on its first position is a plain one.
 * @param {string} key Six positions.
 * @returns {Array.<module:model~StaffItem>}
 */
function sextuplet(key) {
  if (key === 'x.....') return [{ d: 'q' }];
  return [key.slice(0, 3), key.slice(3)].flatMap((half) => {
    if (half === '...') return [{ d: '8', r: true }];
    if (half === 'x..') return [{ d: '8' }];
    // The group of three eighths, twice as fast.
    return placementCell(half, '8').map((it) => ({ ...it, d: it.d === 'q' ? '8' : '16', tup: 3 }));
  });
}

/**
 * Beats of a bar, in eighths where they can be: quarter notes in /2 and /4;
 * in /8 the groups of the time signature, by twos and threes; in /16 its
 * groups as they are.
 * @param {module:metronome~MetroSettings} s
 * @returns {Array.<number>} Lengths in sixteenths.
 */
function beatsOf(s) {
  if (s.den <= 4) return Array((s.num * 4) / s.den).fill(4);
  if (s.den === 16) return s.groups.flatMap((g) => split(g, 4, 6));
  return s.groups.flatMap((g) => split(g, 2, 3)).map((g) => g * 2);
}

/**
 * Cuts a long group: pieces of `by`, the last one up to `max`.
 * @param {number} g
 * @param {number} by
 * @param {number} max
 * @returns {Array.<number>}
 */
function split(g, by, max) {
  const out = [];
  for (; g > max; g -= by) out.push(by);
  return [...out, g];
}

/**
 * Where an item of the rhythm line is.
 * @typedef {Object} WrittenPlace
 * @property {number} bar Bar of the phrase.
 * @property {number} f Start in the bar (0 to 1).
 * @property {boolean} first First note of a group.
 */

/**
 * A phrase written as a rhythm.
 * @typedef {Object} WrittenGrouping
 * @property {module:model~StaffBlock} block The rhythm line.
 * @property {Array.<WrittenPlace>} places One per item of the line.
 */

/**
 * Positions of a beat for each value: eighths (`8`), sixteenths (`16`),
 * triplets of eighths (`3`), of sixteenths (`6`).
 */
const GRIDS = { h: '8', q: '8', e: '8', s: '16', ht: '3', qt: '3', et: '3', st: '6' };
/** Length of a position (units of the grouping: twelfths of a quarter note). */
const STEPS = { 8: 6, 16: 3, 3: 4, 6: 2 };
/** Units of a sixteenth. */
const SIXTEENTH = 3;

/**
 * Writes one beat.
 * @param {string} key Its positions: `x` played, `.` silent.
 * @param {string} grid
 * @returns {?Array.<module:model~StaffItem>} `null` for an empty beat.
 */
function writeBeat(key, grid) {
  if (!key.includes('x')) return null;
  if (grid === '6') return sextuplet(key);
  // Not in a table: in sixteenths, two for an eighth.
  return placementCell(key, grid) || sixteenths(grid === '8' ? [...key].map((c) => c + '.').join('') : key);
}

/** Length of an item, in units of the grouping. */
const unitsOf = (it) =>
  ({ w: 48, h: 24, q: 12, 8: 6, 16: 3 })[it.d] * (it.dot ? 1.5 : 1) * (it.tup ? 2 / 3 : 1);

/**
 * The phrase of the grouping as a rhythm line.
 * @param {module:metronome~MetroSettings} s
 * @returns {?WrittenGrouping} `null` when it has no simple writing, or over a series of time signatures.
 */
export function groupingBlock(s) {
  if (s.round) return null;
  const beats = beatsOf(s);
  let grid = GRIDS[s.grouping.value];
  // Beats that are not whole eighths (in /16) are written in sixteenths.
  if (grid === '8' && beats.some((b) => b % 2)) grid = '16';
  const step = STEPS[grid];
  if (beats.some((b) => (grid === '3' || grid === '6') && b !== 4)) return null;
  const compound = s.den === 8 && beats.every((b) => b === 6);
  const kind = s.den <= 4 ? 'simple' : compound ? 'compound' : 'odd';
  const len = beats.reduce((a, b) => a + b, 0) * SIXTEENTH;
  const items = [];
  const places = [];
  for (let bar = 0; bar < groupingBars(s); bar++) {
    const from = bar * len;
    const notes = groupingNotes(s, bar).filter((n) => n.level && !n.held);
    // Swing is played, not written: the straight place of each note.
    const at = new Map(notes.map((n) => [(n.k * GROUP_UNITS[s.grouping.value] - from) / step, n]));
    let pos = 0;
    const cells = beats.map((b) => {
      let key = '';
      for (let i = 0; i < (b * SIXTEENTH) / step; i++) key += at.has(pos++) ? 'x' : '.';
      return writeBeat(key, grid);
    });
    const written = writeCells(cells, kind, (i) => rests(beats[i]));
    let u = 0;
    for (const it of written) {
      const n = it.r ? null : at.get(Math.round(u / step));
      places.push({ bar, f: u / len, first: !!n && n.first });
      items.push(it);
      u += unitsOf(it);
    }
  }
  const eighths = beats.map((b) => b / 2);
  return {
    block: {
      id: 'grouping',
      type: 'staff',
      clef: 'rhythm',
      time: `${s.num}/${s.den}`,
      groups: eighths,
      tempo: s.tempo,
      swing: false,
      justify: true,
      items,
    },
    places,
  };
}

/**
 * Item of the line being played: a note, or a rest.
 * @param {module:metronome~MetroSettings} s
 * @param {Array.<WrittenPlace>} places
 * @param {number} bar Bar of the phrase.
 * @param {number} f Place in the bar (0 to 1), as played.
 * @returns {number} Its index.
 */
export function writtenAt(s, places, bar, f) {
  if (groupingSwings(s)) {
    // Back to the straight place of the note under way.
    const len = (s.num * 4 * GROUP_UNITS.q) / s.den;
    f = (groupingNoteAt(s, bar, f) * GROUP_UNITS.e - bar * len) / len;
  }
  return places.findLastIndex((p) => p.bar < bar || (p.bar === bar && p.f <= f + 1e-6));
}
