/**
 * @module placements
 * @description
 * **Rhythm practice: placements** (since 2.3, every time signature since
 * 2.8, sixteenths and triplets since 2.36). Pure functions, shared with the
 * exercise generator ({@link module:exercise|exercise}).
 *
 * A measure is split into **positions**: eighth notes by default. In 4/4:
 *
 * ```
 * position: 0  1  2  3  4  5  6  7
 * count:    1  &  2  &  3  &  4  &
 * ```
 *
 * In simple time (x/4) the **subdivision** ({@link SUBS}) may also be
 * sixteenths (4 positions per beat) or eighth-note triplets (3 per beat).
 * Compound and odd meters stay in eighths ({@link subFor}).
 *
 * Eighth notes are arranged in **groups** of 2 or 3 (one beat): pairs in
 * x/4, groups of 3 in 6/8, 9/8, 12/8, and a mix in 5/8 or 7/8 (see
 * {@link METERS}). For `n` notes, every way of choosing `n` positions is
 * generated ({@link combinations}), each placement is written group by group
 * ({@link placementItems}), then grouped into series by position of the
 * first note ({@link placementSeries}).
 *
 * ## Writing rules (eighth notes)
 *
 * Group of 2 (one beat in x/4):
 *
 * | eighths | written as                 |
 * |---------|----------------------------|
 * | x.      | quarter note               |
 * | .x      | eighth rest + eighth note  |
 * | xx      | two eighths (beamed)       |
 * | ..      | quarter rest               |
 *
 * Group of 3 (one beat of compound time):
 *
 * | eighths | written as                           |
 * |---------|--------------------------------------|
 * | x..     | dotted quarter note                  |
 * | .x.     | eighth rest, eighth note, eighth rest |
 * | ..x     | quarter rest, eighth note            |
 * | xx.     | eighth note, quarter note            |
 * | x.x     | quarter note, eighth note            |
 * | .xx     | eighth rest, two eighths             |
 * | xxx     | three eighths                        |
 * | ...     | dotted quarter rest                  |
 *
 * Sixteenths, one beat of 4 positions:
 *
 * | 16ths | written as                     | 16ths | written as                  |
 * |-------|--------------------------------|-------|-----------------------------|
 * | x...  | quarter note                   | .xx.  | 16th rest, 16th, eighth     |
 * | .x..  | 16th rest, dotted eighth       | .x.x  | 16th rest, eighth, 16th     |
 * | ..x.  | eighth rest, eighth            | ..xx  | eighth rest, two 16ths      |
 * | ...x  | dotted eighth rest, 16th       | xxx.  | two 16ths, eighth           |
 * | xx..  | 16th, dotted eighth            | xx.x  | 16th, eighth, 16th          |
 * | x.x.  | two eighths                    | x.xx  | eighth, two 16ths           |
 * | x..x  | dotted eighth, 16th            | .xxx  | 16th rest, three 16ths      |
 * | xxxx  | four 16ths                     |       |                             |
 *
 * Triplets, one beat of 3 positions: as a group of 3 above, but in eighth-note
 * triplets (`tup: 3`), except `x..`, a plain quarter note.
 *
 * A note never spills over into the next group (no syncopation). Then the
 * rests of two neighboring empty beats are merged (half rest, or dotted half
 * rest in compound time):
 * - in 3 beats (3/4, 9/8): any pair;
 * - otherwise, only a pair starting on an odd beat (1-2, 3-4): in 4/4, the
 *   middle of the measure must stay visible, never 2-3;
 * - never in odd meters (5/8, 7/8): each group stays readable.
 */

import { t } from './i18n.js';

/**
 * A time signature offered in practice.
 * @typedef {Object} Meter
 * @property {string} key Id (`'4/4'`, `'7/8:2+3+2'`).
 * @property {string} time Time signature.
 * @property {Array.<number>} groups Eighth-note groups.
 * @property {string} label Short label.
 * @property {'simple'|'compound'|'odd'} kind Simple (x/4), compound, odd.
 */

/**
 * Builds a {@link Meter}.
 * @param {string} time
 * @param {Array.<number>} groups
 * @returns {Meter}
 */
function meter(time, groups) {
  const odd = groups.some((g) => g !== groups[0]);
  return {
    key: odd ? `${time}:${groups.join('+')}` : time,
    time,
    groups,
    label: odd ? `${time} (${groups.join('+')})` : time,
    kind: odd ? 'odd' : groups[0] === 3 ? 'compound' : 'simple',
  };
}

/** Time signatures offered, in display order. */
export const METERS = Object.freeze([
  meter('4/4', [2, 2, 2, 2]),
  meter('3/4', [2, 2, 2]),
  meter('2/4', [2, 2]),
  meter('5/4', [2, 2, 2, 2, 2]),
  meter('6/8', [3, 3]),
  meter('9/8', [3, 3, 3]),
  meter('12/8', [3, 3, 3, 3]),
  meter('3/8', [3]),
  meter('5/8', [2, 3]),
  meter('5/8', [3, 2]),
  meter('7/8', [2, 2, 3]),
  meter('7/8', [2, 3, 2]),
  meter('7/8', [3, 2, 2]),
]);

/**
 * Time signature from its id (4/4 if unknown).
 * @param {string} key
 * @returns {Meter}
 */
export function meterOf(key) {
  return METERS.find((m) => m.key === key) || METERS[0];
}

/**
 * Subdivision of the positions: eighths, sixteenths or eighth-note triplets.
 * @typedef {'8'|'16'|'3'} Sub
 */

/** Subdivisions offered, in display order. */
export const SUBS = Object.freeze(['8', '16', '3']);

/** Positions per beat of simple time, by subdivision. */
const PER_BEAT = { 8: 2, 16: 4, 3: 3 };

/**
 * Whether a subdivision is offered in a time signature: sixteenths and
 * triplets only in simple time (x/4).
 * @param {Meter} m
 * @param {string} sub
 * @returns {boolean}
 */
export const subOk = (m, sub) => sub === '8' || (SUBS.includes(sub) && m.kind === 'simple');

/**
 * Subdivision actually used: eighths when the time signature does not allow
 * the one asked for.
 * @param {Meter} m
 * @param {string} [sub]
 * @returns {Sub}
 */
export const subFor = (m, sub) => (subOk(m, sub) ? /** @type {Sub} */ (sub) : '8');

/**
 * Positions in each group of the measure.
 * @param {Meter} m
 * @param {string} [sub]
 * @returns {Array.<number>}
 */
function cellsOf(m, sub) {
  const s = subFor(m, sub);
  return s === '8' ? m.groups : m.groups.map(() => PER_BEAT[s]);
}

/**
 * Number of positions of a time signature (eighth notes, or sixteenths or
 * triplet eighths in simple time).
 * @param {Meter} m
 * @param {string} [sub='8']
 * @returns {number}
 */
export const slotsOf = (m, sub = '8') => cellsOf(m, sub).reduce((s, g) => s + g, 0);

/**
 * Key of a grid of positions, for settings stored per time signature (first
 * notes of random exercises): the meter key, plus the subdivision when it is
 * not eighths (`'4/4|16'`).
 * @param {Meter} m
 * @param {string} [sub]
 * @returns {string}
 */
export function gridKey(m, sub) {
  const s = subFor(m, sub);
  return s === '8' ? m.key : `${m.key}|${s}`;
}

/** Positions per measure in 4/4 (2.3 compatibility). */
export const SLOTS = 8;

/**
 * Every way of choosing `k` positions among `n`, in lexicographic order:
 * `[0,1]`, `[0,2]`… Classic recursive algorithm: for each possible first
 * position, complete with the combinations of the following positions.
 *
 * @param {number} n Number of positions.
 * @param {number} k Number of positions to choose.
 * @returns {Array.<Array.<number>>}
 */
export function combinations(n, k) {
  const out = [];
  const pick = (start, chosen) => {
    if (chosen.length === k) {
      out.push(chosen.slice());
      return;
    }
    // Enough positions must remain to complete: i <= n - (k - chosen.length).
    for (let i = start; i <= n - (k - chosen.length); i++) {
      chosen.push(i);
      pick(i + 1, chosen);
      chosen.pop();
    }
  };
  if (k >= 0 && k <= n) pick(0, []);
  return out;
}

/**
 * Binomial coefficient C(n, k): number of ways of choosing `k` positions
 * among `n`. Multiplicative formula, exact on integers up to the sizes used
 * here (C(20, 10) = 184 756).
 * @param {number} n
 * @param {number} k
 * @returns {number}
 */
export function binom(n, k) {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/**
 * The `j`-th combination of `k` positions among `n`, in the order of
 * {@link combinations}, without listing the others ("unranking"): for each
 * candidate position in turn, the combinations that take it are counted
 * (C(remaining, k − 1)); if `j` falls among them the position is taken,
 * otherwise they are skipped.
 *
 * @param {number} n
 * @param {number} k
 * @param {number} j From 0 to C(n, k) − 1.
 * @returns {Array.<number>}
 * @example
 * unrank(4, 2, 3) // → [1, 2] (combinations(4, 2)[3])
 */
export function unrank(n, k, j) {
  const out = [];
  let c = 0;
  while (out.length < k) {
    const take = binom(n - c - 1, k - out.length - 1);
    if (j < take) out.push(c);
    else j -= take;
    c++;
  }
  return out;
}

/** Writing of a group of 2 eighths according to the positions played. */
const PAIR = {
  'x.': [{ d: 'q' }],
  '.x': [{ d: '8', r: true }, { d: '8' }],
  xx: [{ d: '8' }, { d: '8' }],
};

/** Writing of a group of 3 eighths (see the table in the module header). */
const TRIPLE = {
  'x..': [{ d: 'q', dot: true }],
  '.x.': [{ d: '8', r: true }, { d: '8' }, { d: '8', r: true }],
  '..x': [{ d: 'q', r: true }, { d: '8' }],
  'xx.': [{ d: '8' }, { d: 'q' }],
  'x.x': [{ d: 'q' }, { d: '8' }],
  '.xx': [{ d: '8', r: true }, { d: '8' }, { d: '8' }],
  xxx: [{ d: '8' }, { d: '8' }, { d: '8' }],
};

/** Writing of a beat of 4 sixteenths (see the table in the module header). */
const QUAD = {
  'x...': [{ d: 'q' }],
  '.x..': [
    { d: '16', r: true },
    { d: '8', dot: true },
  ],
  '..x.': [{ d: '8', r: true }, { d: '8' }],
  '...x': [{ d: '8', dot: true, r: true }, { d: '16' }],
  'xx..': [{ d: '16' }, { d: '8', dot: true }],
  'x.x.': [{ d: '8' }, { d: '8' }],
  'x..x': [{ d: '8', dot: true }, { d: '16' }],
  '.xx.': [{ d: '16', r: true }, { d: '16' }, { d: '8' }],
  '.x.x': [{ d: '16', r: true }, { d: '8' }, { d: '16' }],
  '..xx': [{ d: '8', r: true }, { d: '16' }, { d: '16' }],
  'xxx.': [{ d: '16' }, { d: '16' }, { d: '8' }],
  'xx.x': [{ d: '16' }, { d: '8' }, { d: '16' }],
  'x.xx': [{ d: '8' }, { d: '16' }, { d: '16' }],
  '.xxx': [{ d: '16', r: true }, { d: '16' }, { d: '16' }, { d: '16' }],
  xxxx: [{ d: '16' }, { d: '16' }, { d: '16' }, { d: '16' }],
};

/**
 * Writing of a beat of eighth-note triplets: the group of 3 eighths, played
 * in the time of 2 (`tup: 3`), except a lone note on the beat, a plain
 * quarter note.
 */
const TRIPLET = Object.fromEntries(
  Object.entries(TRIPLE).map(([k, items]) => [
    k,
    k === 'x..' ? [{ d: 'q' }] : items.map((it) => ({ ...it, tup: 3 })),
  ]),
);

/** Table of the writing of one group, by subdivision and group size. */
const TABLES = { 16: () => QUAD, 3: () => TRIPLET, 8: (g) => (g === 3 ? TRIPLE : PAIR) };

/**
 * Writes one group from its table.
 * @param {string} key Its positions: `x` played, `.` silent.
 * @param {string} sub Subdivision ({@link Sub}).
 * @returns {Array.<module:model~StaffItem>|undefined} Nothing for an empty
 *   group, or one that no table has.
 */
export function placementCell(key, sub) {
  const write = TABLES[sub](key.length)[key];
  return write && write.map((it) => ({ ...it }));
}

/**
 * Puts the groups of a measure one after another; neighboring empty beats
 * are merged (see the rules in the module header).
 * @param {Array.<?Array.<module:model~StaffItem>>} cells One per group, `null` for an empty one.
 * @param {string} kind Kind of the time signature ({@link Meter}).
 * @param {function(number): Array.<module:model~StaffItem>} rest Rests of an empty group, from its index.
 * @returns {Array.<module:model~StaffItem>}
 */
export function writeCells(cells, kind, rest) {
  const merged = kind === 'compound' ? { d: 'h', dot: true, r: true } : { d: 'h', r: true };
  const anyPair = cells.length === 3; // 3/4, 9/8
  const items = [];
  for (let ci = 0; ci < cells.length; ci++) {
    if (cells[ci]) {
      items.push(...cells[ci]);
    } else if (kind !== 'odd' && ci + 1 < cells.length && !cells[ci + 1] && (anyPair || ci % 2 === 0)) {
      items.push({ ...merged }); // two empty beats merged
      ci++;
    } else {
      items.push(...rest(ci));
    }
  }
  return items;
}

/**
 * Writes a placement as rhythm line items (see the rules in the module
 * header).
 *
 * @param {Array.<number>} positions Positions played (0 to number of positions − 1).
 * @param {Meter} [m] Time signature (4/4 by default).
 * @param {string} [sub='8'] Subdivision ({@link Sub}).
 * @returns {module:model~StaffItem[]}
 * @example
 * placementItems([4]) // note on 3: half rest, quarter note, quarter rest
 * // → [{d:'h', r:true}, {d:'q'}, {d:'q', r:true}]
 * placementItems([1], meterOf('6/8')) // → eighth rest, eighth note, eighth rest, dotted quarter rest
 * placementItems([1], METERS[0], '16') // → 16th rest, dotted eighth, quarter rest, half rest
 */
export function placementItems(positions, m = METERS[0], sub = '8') {
  const on = new Set(positions);
  const s = subFor(m, sub);
  let off = 0;
  const cells = cellsOf(m, s).map((g) => {
    let key = '';
    for (let k = 0; k < g; k++) key += on.has(off + k) ? 'x' : '.';
    off += g;
    return placementCell(key, s) || null;
  });
  return writeCells(cells, m.kind, (ci) => [
    m.groups[ci] === 3 ? { d: 'q', dot: true, r: true } : { d: 'q', r: true },
  ]);
}

/**
 * A **series** of placements: those whose first note is at the same
 * position. They are not listed (in 4/4 sixteenths, eight notes give 12 870
 * measures): each measure is computed when needed by {@link seriesMeasure}.
 * @typedef {Object} Series
 * @property {number} start Position of the first note; `-1` with a single
 *   note per measure, where all the positions form one series.
 * @property {number} count Number of measures.
 */

/**
 * Exercise series for `notes` notes per measure, by position of the first
 * note. Special case: with a single note, each placement would be alone in
 * its series; they are all gathered into one.
 * @param {number} notes
 * @param {Meter} [m] Time signature (4/4 by default).
 * @param {string} [sub='8'] Subdivision.
 * @returns {Array.<Series>}
 */
export function placementSeries(notes, m = METERS[0], sub = '8') {
  const n = slotsOf(m, sub);
  if (notes === 1) return [{ start: -1, count: n }];
  const out = [];
  for (let p = 0; p <= n - notes; p++) out.push({ start: p, count: binom(n - p - 1, notes - 1) });
  return out;
}

/**
 * The `j`-th measure of a series (in the order of {@link combinations}).
 * @param {Series} sr
 * @param {number} notes Notes per measure.
 * @param {number} j From 0 to `sr.count − 1`.
 * @param {Meter} [m]
 * @param {string} [sub='8']
 * @returns {Array.<number>} Positions played.
 */
export function seriesMeasure(sr, notes, j, m = METERS[0], sub = '8') {
  if (sr.start < 0) return [j];
  const rest = unrank(slotsOf(m, sub) - sr.start - 1, notes - 1, j);
  return [sr.start, ...rest.map((x) => x + sr.start + 1)];
}

/**
 * Whether swing can be played: simple time, in eighths.
 * @param {Meter} m
 * @param {string} [sub='8']
 * @returns {boolean}
 */
export const swingOk = (m, sub = '8') => m.kind === 'simple' && subFor(m, sub) === '8';

/**
 * Rhythm line block (ready to draw and play): placements one after another,
 * one measure each. Used by series and random exercises. Swing is kept only
 * in simple time, in eighths.
 * @param {Array.<Array.<number>>} placements
 * @param {{tempo: number, swing: boolean}} play Playback settings.
 * @param {string} id
 * @param {Meter} [m] Time signature (4/4 by default).
 * @param {string} [sub='8'] Subdivision.
 * @returns {module:model~StaffBlock}
 */
export function seriesBlock(placements, play, id, m = METERS[0], sub = '8') {
  return {
    id,
    type: 'staff',
    clef: 'rhythm',
    time: m.time,
    groups: m.groups.slice(),
    tempo: play.tempo,
    swing: swingOk(m, sub) && play.swing,
    justify: true, // last line stretched like the others (even reading)
    items: placements.flatMap((pos) => placementItems(pos, m, sub)),
  };
}

/** Glyphs (Unicode, music font) of rests, by duration. */
const REST_GLYPH = { h: '\u{1D13C}', q: '\u{1D13D}', 8: '\u{1D13E}', 16: '\u{1D13F}' };

/** Eighth note glyph. */
export const EIGHTH_GLYPH = '\u{1D160}';

/** Sixteenth note glyph. */
const SIXTEENTH_GLYPH = '\u{1D161}';

/**
 * Start of a note in notation: the rests before it, then an eighth note (a
 * sixteenth in sixteenths, an eighth with a small 3 inside a triplet). Used as the title of series and for the
 * generator's position choices.
 *
 * @example
 * startGlyphs(3) // 2 &, in 4/4: quarter rest, eighth rest, eighth note
 * @param {number} pos
 * @param {Meter} [m]
 * @param {string} [sub='8']
 * @returns {string}
 */
export function startGlyphs(pos, m = METERS[0], sub = '8') {
  const items = placementItems([pos], m, sub);
  let out = '';
  for (const it of items) {
    if (!it.r) {
      // A note inside a triplet gets a small 3, else "beat 1, 3rd triplet
      // eighth" (quarter rest, eighth) would read like "beat 2".
      return out + (subFor(m, sub) === '16' ? SIXTEENTH_GLYPH : EIGHTH_GLYPH) + (it.tup ? '\u00B3' : '');
    }
    out += REST_GLYPH[it.d] + (it.dot ? '.' : '');
  }
  return out;
}

/**
 * Position said in words (screen readers and series titles): "2 and" in
 * simple time, "beat 2, 3rd eighth" otherwise, "beat 2, 2nd sixteenth" or
 * "beat 2, 3rd triplet eighth" in sixteenths or triplets.
 * @param {number} pos
 * @param {Meter} [m]
 * @param {string} [sub='8']
 * @returns {string}
 */
export function startLabel(pos, m = METERS[0], sub = '8') {
  const s = subFor(m, sub);
  const cells = cellsOf(m, s);
  let off = 0;
  for (let g = 0; g < cells.length; g++) {
    const k = pos - off;
    if (k < cells[g]) {
      const n = g + 1;
      if (!k) return m.kind === 'simple' ? `${n}` : t('count.beat', { n });
      if (s === '16') return k === 2 ? t('count.and', { n }) : t('count.beatSixteenth', { n, k: k + 1 });
      if (s === '3') return t('count.beatTriplet', { n, k: k + 1 });
      return m.kind === 'simple' ? t('count.and', { n }) : t('count.beatEighth', { n, k: k + 1 });
    }
    off += cells[g];
  }
  return String(pos + 1);
}
