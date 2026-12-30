/**
 * @module metronome/meter
 * @description
 * Time signature side of the metronome: bounds and choices, groups of
 * pulses, levels, labels, tempo markings, tap tempo. Part of
 * {@link module:metronome|metronome}, which re-exports everything.
 */

/** Tempo bounds (beats per minute). */
export const TEMPO_MIN = 20;
export const TEMPO_MAX = 400;

/** Top number bounds, and the bottom numbers offered. */
export const NUM_MAX = 32;
export const DENS = Object.freeze([2, 4, 8, 16]);

/** Highest level of a cell. */
export const LEVEL_MAX = 4;

/** Click sounds. Labels: `metro.sounds.*` keys. */
export const SOUNDS = Object.freeze(['click', 'wood', 'cowbell', 'rim', 'hat']);

/**
 * Subdivisions of a pulse (/2 and /4 only): none, in 2, 3, 4, 5, 6 or 7
 * (2.15.1: quintuplets to septuplets; the dotted eighth left, it is swing at
 * 75 %). Labels: `metro.subs.*` keys.
 */
export const SUBDIVS = Object.freeze(['none', '8', '3', '16', '5', '6', '7']);

/** Clicks per pulse of each subdivision, the pulse included. */
export const SUB_CLICKS = { none: 1, 8: 2, 3: 3, 16: 4, 5: 5, 6: 6, 7: 7 };

/** Swing that plays a dotted eighth and a sixteenth (3/4 + 1/4). */
export const SWING_DOTTED = 75;

/** Swing bounds (%): position of the offbeat eighth within the beat. */
export const SWING_MIN = 50;
export const SWING_MAX = 75;

/** Jazz modes. */
export const JAZZ = Object.freeze(['off', '24', 'once']);

/** Maximum number of presets, and of characters in a preset name. */
export const PRESETS_MAX = 50;
export const PRESET_NAME_MAX = 40;

/**
 * Time signature shortcuts (the third menu): top, bottom, groups.
 * @type {ReadonlyArray.<{num: number, den: number, groups: Array.<number>}>}
 */
export const SHORTCUTS = Object.freeze([
  { num: 4, den: 4, groups: [1, 1, 1, 1] },
  { num: 3, den: 4, groups: [1, 1, 1] },
  { num: 2, den: 4, groups: [1, 1] },
  { num: 5, den: 4, groups: [1, 1, 1, 1, 1] },
  { num: 6, den: 4, groups: [1, 1, 1, 1, 1, 1] },
  { num: 7, den: 4, groups: [1, 1, 1, 1, 1, 1, 1] },
  { num: 2, den: 2, groups: [1, 1] },
  { num: 6, den: 8, groups: [3, 3] },
  { num: 9, den: 8, groups: [3, 3, 3] },
  { num: 12, den: 8, groups: [3, 3, 3, 3] },
  { num: 5, den: 8, groups: [2, 3] },
  { num: 5, den: 8, groups: [3, 2] },
  { num: 7, den: 8, groups: [2, 2, 3] },
  { num: 7, den: 8, groups: [2, 3, 2] },
  { num: 7, den: 8, groups: [3, 2, 2] },
]);

/**
 * Pulses are grouped (/8 and /16) rather than beats of their own (/2 and /4)?
 * @param {number} den
 * @returns {boolean}
 */
export function grouped(den) {
  return den >= 8;
}

/**
 * Default groups of a time signature: each pulse alone in /2 and /4. In /8,
 * groups of 3 when the top number allows it (6/8, 9/8, 12/8), otherwise 2s
 * ending with a 3 (7/8 = 2+2+3). In /16, groups of 4, the remainder in a
 * last group (15/16 = 4+4+4+3); 3/16 and 6/16 in groups of 3.
 *
 * @example
 * defaultGroups(7, 8)   // [2, 2, 3]
 * defaultGroups(15, 16) // [4, 4, 4, 3]
 * @param {number} num
 * @param {number} den
 * @returns {Array.<number>}
 */
export function defaultGroups(num, den) {
  if (!grouped(den) || num < 4) return grouped(den) ? [num] : Array(num).fill(1);
  const even = (k) => Array(num / k).fill(k);
  if (den === 8) {
    if (num % 3 === 0) return even(3);
    if (num % 2 === 0) return even(2);
    return [...Array((num - 3) / 2).fill(2), 3];
  }
  if (num % 4 === 0) return even(4);
  if (num < 8 && num % 3 === 0) return even(3);
  const g = Array(Math.floor(num / 4)).fill(4);
  const rest = num % 4;
  if (rest === 1) g.splice(g.length - 1, 1, 3, 2);
  else g.push(rest);
  return g;
}

/**
 * Other usual groupings for the groups menu: the default, its rotations, and
 * even groups of 2, 3 or 4. No duplicates.
 * @param {number} num
 * @param {number} den
 * @returns {Array.<Array.<number>>}
 */
export function groupChoices(num, den) {
  if (!grouped(den)) return [Array(num).fill(1)];
  const out = [];
  const add = (g) => {
    if (g.reduce((a, b) => a + b, 0) === num && !out.some((o) => o.join() === g.join())) out.push(g);
  };
  const d = defaultGroups(num, den);
  for (let r = 0; r < d.length; r++) add([...d.slice(r), ...d.slice(0, r)]);
  for (const k of [2, 3, 4]) if (num % k === 0 && num > k) add(Array(num / k).fill(k));
  return out.slice(0, 12);
}

/**
 * Default levels: group heads at 4; in /2 and /4 the other beats at 3, in
 * /8 and /16 the other pulses at 2.
 * @param {Array.<number>} groups
 * @param {number} den
 * @returns {Array.<number>}
 */
export function defaultLevels(groups, den) {
  const rest = grouped(den) ? 2 : 3;
  const out = [];
  groups.forEach((g, gi) => {
    for (let k = 0; k < g; k++) out.push(k === 0 && (gi === 0 || grouped(den)) ? 4 : rest);
  });
  return out;
}

/**
 * Subdivision clicks per pulse (the pulse itself excluded).
 * @param {string} subdiv
 * @returns {number}
 */
export function subCount(subdiv) {
  return (SUB_CLICKS[subdiv] || 1) - 1;
}

/** Default level of a subdivision click. */
export const SUB_LEVEL = 2;

/**
 * Index of the group starting each group (pulse index of each head).
 * @param {Array.<number>} groups
 * @returns {Array.<number>}
 */
export function groupHeads(groups) {
  const out = [];
  let i = 0;
  for (const g of groups) {
    out.push(i);
    i += g;
  }
  return out;
}

/** Most pulses on a row of level bars: a finger still fits on a phone. */
export const ROW_MAX = 7;

/**
 * The pulses as rows of groups, for the level bars: at most {@link ROW_MAX}
 * a row, a group cut only when it is longer than that. In /2 and /4, rows of
 * nearly the same length.
 * @param {module:metronome~MetroSettings} s
 * @returns {Array.<Array.<Array.<number>>>} Rows, their groups, their pulses.
 */
export function barRows(s) {
  const per = grouped(s.den) ? ROW_MAX : Math.ceil(s.num / Math.ceil(s.num / ROW_MAX));
  const sizes = grouped(s.den) ? s.groups : [s.num];
  const rows = [];
  let free = 0;
  let i = 0;
  for (const size of sizes)
    for (let left = size; left > 0; ) {
      const n = Math.min(per, left);
      if (n > free) {
        rows.push([]);
        free = per;
      }
      const from = i;
      rows[rows.length - 1].push(Array.from({ length: n }, (_, k) => from + k));
      free -= n;
      left -= n;
      i += n;
    }
  return rows;
}

/**
 * Note value of a duration in whole notes, as a glyph (music font), or
 * `null` if it is not a single value.
 * @param {number} w Duration in whole notes.
 * @returns {?string}
 */
export function noteGlyph(w) {
  const table = [
    [1 / 2, '\u{1D15E}'],
    [3 / 4, '\u{1D15E}.'],
    [1 / 4, '♩'],
    [3 / 8, '♩.'],
    [1 / 8, '♪'],
    [3 / 16, '♪.'],
    [1 / 16, '\u{1D161}'],
  ];
  const hit = table.find(([v]) => Math.abs(v - w) < 1e-9);
  return hit ? hit[1] : null;
}

/**
 * Can the tempo count groups? All groups the same length, a note value.
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function canCountGroups(s) {
  const g = s.groups[0];
  return grouped(s.den) && g > 1 && s.groups.every((x) => x === g) && noteGlyph(g / s.den) !== null;
}

/**
 * What the tempo counts, as a glyph (♩, ♪, ♩.…).
 * @param {module:metronome~MetroSettings} s
 * @returns {string}
 */
export function unitGlyph(s) {
  const shared = s.pace ? s.pace.unit : s.seq && s.seq.on ? s.seq.unit : 0;
  if (shared) return noteGlyph(shared / 16);
  if (s.unit === 'group' && canCountGroups(s)) return noteGlyph(s.groups[0] / s.den);
  return noteGlyph(1 / s.den);
}

/** Lines of a series given in a label. */
const LABEL_LINES = 3;

/**
 * Time signature as text ("7/8"), with its groups when they are uneven
 * ("7/8 2+2+3"). A series gives its first lines ("4 × 4/4, 4 × 3/4").
 * @param {module:metronome~MetroSettings} s
 * @returns {string}
 */
export function meterLabel(s) {
  if (s.seq && s.seq.on) {
    const lines = [{ num: s.num, den: s.den, bars: s.seq.bars }, ...s.seq.more];
    const label = lines.slice(0, LABEL_LINES).map((l) => `${l.bars} × ${l.num}/${l.den}`);
    return label.join(', ') + (lines.length > LABEL_LINES ? '…' : '');
  }
  const uneven = grouped(s.den) && s.groups.some((g) => g !== s.groups[0]);
  return `${s.num}/${s.den}${uneven ? ' ' + s.groups.join('+') : ''}`;
}

/**
 * Index of the shortcut matching the settings, or -1.
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function shortcutIndex(s) {
  return SHORTCUTS.findIndex(
    (x) => x.num === s.num && x.den === s.den && x.groups.join() === s.groups.join(),
  );
}

/**
 * Is the "2 and 4" mode possible? /2 or /4 with an even number of beats.
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function canTwoFour(s) {
  return !grouped(s.den) && s.num % 2 === 0;
}

/**
 * Subdivisions offered: all of them in /2 and /4, none in /8 and /16.
 * @param {number} den
 * @returns {Array.<string>}
 */
export function subdivsFor(den) {
  return grouped(den) ? ['none'] : SUBDIVS.slice();
}

/**
 * Does swing apply? Eighth subdivisions in /4 (or /2).
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function swingApplies(s) {
  return s.subdiv === '8' && !grouped(s.den);
}

/**
 * Clamps and rounds a tempo.
 * @param {number} bpm
 * @returns {number}
 */
export function clampTempo(bpm) {
  return Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(bpm)));
}

/** Italian tempo markings, with their lower bound (BPM). */
const MARKINGS = [
  [200, 'Prestissimo'],
  [168, 'Presto'],
  [120, 'Allegro'],
  [108, 'Moderato'],
  [76, 'Andante'],
  [66, 'Adagio'],
  [40, 'Largo'],
  [0, 'Grave'],
];

/**
 * Italian tempo marking of a tempo (the same in every language).
 * @param {number} bpm
 * @returns {string}
 */
export function tempoMarking(bpm) {
  return MARKINGS.find(([min]) => bpm >= min)[1];
}

/**
 * Tap tempo: adds a tap and computes the tempo from the last 4 taps (3
 * intervals). A pause of more than 2 s starts a new series.
 *
 * @example
 * let r = tapTempo([], 0);      // { taps: [0], bpm: null }
 * r = tapTempo(r.taps, 500);    // { taps: [0, 500], bpm: 120 }
 * @param {Array.<number>} taps Previous tap times (ms).
 * @param {number} now Time of this tap (ms).
 * @returns {{taps: Array.<number>, bpm: ?number}} `bpm` is `null` after a single tap.
 */
export function tapTempo(taps, now) {
  const last = taps[taps.length - 1];
  const next = last !== undefined && now - last <= 2000 && now > last ? [...taps, now].slice(-4) : [now];
  if (next.length < 2) return { taps: next, bpm: null };
  const avg = (next[next.length - 1] - next[0]) / (next.length - 1);
  return { taps: next, bpm: clampTempo(60000 / avg) };
}

/**
 * Switches a cell on or off: a muted cell keeps its level (stored negative).
 * A cell muted at 0 comes back at 3.
 * @param {number} v
 * @returns {number}
 */
export function toggleLevel(v) {
  if (v > 0) return -v;
  return v < 0 ? -v : 3;
}

/**
 * Audible level of a cell (0 to 4).
 * @param {number} v
 * @returns {number}
 */
export function audible(v) {
  return Math.max(0, v || 0);
}

/**
 * Effective level of each pulse, jazz modes applied (silences are not).
 * @param {module:metronome~MetroSettings} s
 * @returns {Array.<number>} 0 to 4.
 */
export function pulseLevels(s) {
  if (s.jazz === '24' && canTwoFour(s)) return Array.from({ length: s.num }, (_, i) => (i % 2 ? 4 : 0));
  if (s.jazz === 'once')
    return Array.from({ length: s.num }, (_, i) => (i === Math.min(s.onceBeat, s.num - 1) ? 4 : 0));
  return s.levels.map(audible);
}

/** Shortest pulse (s): only reached by a series, on a line much faster than the tempo. */
const PULSE_MIN = 0.015;

/**
 * Duration of a pulse (s) at a tempo; on a line of a series, with its equivalence.
 * @param {module:metronome~MetroSettings} s
 * @param {number} [tempo=s.tempo]
 * @returns {number}
 */
export function pulseSeconds(s, tempo = s.tempo) {
  if (s.pace) return Math.max(PULSE_MIN, 60 / tempo / s.pace.per);
  const per = s.unit === 'group' && canCountGroups(s) ? s.groups[0] : 1;
  return 60 / tempo / per;
}
