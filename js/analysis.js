/**
 * @module analysis
 * @description
 * **Harmonic analysis** of a chord chart (2.26), Berklee style: a degree under
 * each chord, a bracket joining a ii-V, an arrow for a resolution (dashed for a
 * tritone substitute), and key areas.
 *
 * ## Data
 *
 * A measure may carry `an`, one entry per chord slot ({@link ChordAnalysis} or
 * `null`), and `ak`, the key that starts there (a modulation, iReal notation:
 * `'Bb'`, `'C-'`). The key of the chart is the key at the start.
 *
 * The degree is stored as a structure, not as text: the way it is written
 * (minimal `ii V I` or with the quality `II−7 V7 IΔ7`) is chosen in Settings
 * and computed from the chord itself, so changing the style rewrites every
 * chart without retyping anything.
 *
 * ## Writing a degree
 *
 * - minimal: the case follows the chord (minor, half-diminished, diminished:
 *   lowercase, with `ø` or `°`); a secondary target follows the key (`V/ii`);
 * - with the quality: uppercase degree and the chord's quality as it is shown
 *   in the chart (`II−7`, `V7/II`).
 *
 * ## Links
 *
 * A link goes from a chord to the **next chord of the chart** (in reading
 * order, skipping `/` slots). When the next chord is on another line, the link
 * runs to the end of the line and starts again at the beginning of the next
 * one ({@link linkShapes}).
 */

import { CHORD_RE, chordParts } from './chords.js';

/**
 * Analysis of one chord.
 * @typedef {Object} ChordAnalysis
 * @property {number} d Degree, 1 to 7 (5 for a tritone substitute).
 * @property {number} [a] Flat (-1) or sharp (1) before the degree (`♭VII`).
 * @property {number} [of] Secondary function: target degree, 2 to 7 (`V/IV`).
 * @property {true} [sub] Tritone substitute (`subV`).
 * @property {'br'|'ar'|'sa'} [ln] Link to the next chord: bracket (ii-V), arrow
 *   (resolution), dashed arrow (resolution of a substitute).
 */

/** Ways of writing the degrees (Settings). */
export const ANALYSIS_STYLES = Object.freeze(['min', 'full']);

/** Links offered, in the order of the keypad. */
export const LINKS = Object.freeze(['br', 'ar', 'sa']);

/** Roman numerals of the degrees 1 to 7. */
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Diatonic degrees that are minor in a major key (for the case of a target). */
const MINOR_IN_MAJOR = [2, 3, 6, 7];
/** Diatonic degrees that are minor in a minor key. */
const MINOR_IN_MINOR = [1, 2, 4, 5];

/** Tonics of a key area (the keys of a chart, `KEYS` in the grid module). */
const TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Keys offered for a key area (major then minor). */
export const AREA_KEYS = Object.freeze([...TONICS, ...TONICS.map((k) => k + '-')]);

/**
 * Validates the analysis of a chord.
 * @param {*} r
 * @returns {?ChordAnalysis}
 */
export function sanitizeChordAnalysis(r) {
  if (!r || typeof r !== 'object') return null;
  const d = Number.isInteger(r.d) && r.d >= 1 && r.d <= 7 ? r.d : null;
  if (!d) return null;
  /** @type {ChordAnalysis} */
  const out = { d };
  if (r.a === -1 || r.a === 1) out.a = r.a;
  if (Number.isInteger(r.of) && r.of >= 2 && r.of <= 7) out.of = r.of;
  if (r.sub === true) {
    out.sub = true;
    out.d = 5;
    delete out.a;
  }
  if (LINKS.includes(r.ln)) out.ln = r.ln;
  return out;
}

/**
 * Validates the analysis of a measure: one entry per chord slot, trailing
 * empty entries dropped; `undefined` when there is none.
 * @param {*} an
 * @param {number} slots Number of chord slots of the measure.
 * @returns {Array.<?ChordAnalysis>|undefined}
 */
export function sanitizeMeasureAnalysis(an, slots) {
  if (!Array.isArray(an)) return undefined;
  const out = an.slice(0, slots).map(sanitizeChordAnalysis);
  while (out.length && !out[out.length - 1]) out.pop();
  return out.length ? out : undefined;
}

/**
 * Validates a key area.
 * @param {*} k
 * @returns {string|undefined}
 */
export function sanitizeAreaKey(k) {
  return AREA_KEYS.includes(k) ? k : undefined;
}

/**
 * Is a slot a real chord (something to analyze)?
 * @param {string} c
 * @returns {boolean}
 */
export function isChord(c) {
  return typeof c === 'string' && CHORD_RE.test(c);
}

/**
 * Key in force at measure `i`: the last key area at or before it, otherwise
 * the key of the chart.
 * @param {module:model~GridBlock} b
 * @param {number} i
 * @returns {string}
 */
export function keyAt(b, i) {
  for (let k = Math.min(i, b.measures.length - 1); k >= 0; k--) if (b.measures[k].ak) return b.measures[k].ak;
  return b.key;
}

/**
 * The next chord after slot `j` of measure `m`, in reading order.
 * @param {module:model~GridBlock} b
 * @param {number} m
 * @param {number} j
 * @returns {?{m: number, j: number}}
 */
export function nextChord(b, m, j) {
  for (let i = m; i < b.measures.length; i++) {
    const ch = b.measures[i].ch;
    for (let k = i === m ? j + 1 : 0; k < ch.length; k++) if (isChord(ch[k])) return { m: i, j: k };
  }
  return null;
}

/**
 * The previous chord before slot `j` of measure `m`.
 * @param {module:model~GridBlock} b
 * @param {number} m
 * @param {number} j
 * @returns {?{m: number, j: number}}
 */
export function prevChord(b, m, j) {
  for (let i = m; i >= 0; i--) {
    const ch = b.measures[i].ch;
    for (let k = i === m ? j - 1 : ch.length - 1; k >= 0; k--) if (isChord(ch[k])) return { m: i, j: k };
  }
  return null;
}

/**
 * The first chord of measure `m` or after it.
 * @param {module:model~GridBlock} b
 * @param {number} m
 * @returns {?{m: number, j: number}}
 */
export function chordFrom(b, m) {
  return nextChord(b, m, -1);
}

/**
 * Does the chart carry any analysis?
 * @param {module:model~GridBlock} b
 * @returns {boolean}
 */
export function hasAnalysis(b) {
  return b.measures.some((m) => m.ak || (m.an && m.an.some(Boolean)));
}

/**
 * Family of a chord, from its quality as displayed.
 * @param {string} c
 * @returns {'major'|'minor'|'half'|'dim'}
 */
function family(c) {
  const p = chordParts(c);
  const q = p ? p.quality : '';
  if (q.startsWith('ø')) return 'half';
  if (q.startsWith('°')) return 'dim';
  if (q.startsWith('−')) return 'minor';
  return 'major';
}

/**
 * A degree as written, in parts, so that the quality can be raised.
 * @typedef {Object} DegreeText
 * @property {string} main Accidental and numeral (`'♭VII'`, `'ii'`, `'subV'`).
 * @property {string} sup Quality, shown raised (`'−7'`, `'ø'`), may be empty.
 * @property {string} of Secondary target (`'/ii'`), may be empty.
 */

/**
 * How a chord's analysis is written.
 * @param {ChordAnalysis} an
 * @param {string} chord The chord analyzed.
 * @param {'min'|'full'} style
 * @param {string} key Key in force (iReal notation), for the case of a target.
 * @returns {DegreeText}
 */
export function degreeText(an, chord, style, key) {
  const fam = family(chord);
  const lower = style === 'min' && fam !== 'major';
  const roman = an.sub ? 'subV' : ROMAN[an.d];
  const acc = an.sub ? '' : an.a === -1 ? '♭' : an.a === 1 ? '♯' : '';
  const main = acc + (lower ? roman.toLowerCase() : roman);
  let sup = '';
  if (style === 'full') {
    const p = chordParts(chord);
    sup = p ? p.quality : '';
  } else if (fam === 'half') sup = 'ø';
  else if (fam === 'dim') sup = '°';
  let of = '';
  if (an.of) {
    const minorKey = key.endsWith('-');
    const minorTarget = (minorKey ? MINOR_IN_MINOR : MINOR_IN_MAJOR).includes(an.of);
    of = '/' + (style === 'min' && minorTarget ? ROMAN[an.of].toLowerCase() : ROMAN[an.of]);
  }
  return { main, sup, of };
}

/**
 * The same, as plain text (screen reader, info line).
 * @param {ChordAnalysis} an
 * @param {string} chord
 * @param {'min'|'full'} style
 * @param {string} key
 * @returns {string}
 */
export function degreeLabel(an, chord, style, key) {
  const x = degreeText(an, chord, style, key);
  return x.main + x.sup + x.of;
}

/**
 * Box of a written degree, in the coordinates of the drawing.
 * @typedef {Object} DegreeBox
 * @property {number} x0 Left.
 * @property {number} x1 Right.
 * @property {number} y Bottom of the text.
 */

/**
 * One stroke of a link.
 * @typedef {Object} LinkShape
 * @property {string} d SVG path.
 * @property {boolean} dashed
 */

/** Gap between the text and a link (px). */
const LINK_DY = 4;
/** Height of the ends of a bracket (px). */
const TICK = 4;
/** Size of an arrowhead (px). */
const HEAD = 4;
/** Two degrees less than this apart vertically are on the same line (px). */
const SAME_LINE = 20;

/**
 * Strokes of a link from one degree to the next one.
 *
 * - bracket: under both degrees, ends raised (`└──┘`);
 * - arrow: from the end of the first degree to the start of the second one.
 *
 * When the second degree is on another line (its `y` differs by 20 px or more), the link runs
 * to `right` on the first line and starts again from `left` on the next one.
 *
 * @param {'br'|'ar'|'sa'} kind
 * @param {DegreeBox} a
 * @param {DegreeBox} b
 * @param {number} left Left edge of the lines.
 * @param {number} right Right edge of the lines.
 * @returns {Array.<LinkShape>}
 */
export function linkShapes(kind, a, b, left, right) {
  const f = (n) => Math.round(n * 10) / 10;
  // Degrees of one line may sit a little apart (chord sizes): the lower one wins.
  const sameLine = Math.abs(a.y - b.y) < SAME_LINE;
  const ya = (sameLine ? Math.max(a.y, b.y) : a.y) + LINK_DY;
  const yb = (sameLine ? ya - LINK_DY : b.y) + LINK_DY;
  const dashed = kind === 'sa';
  if (kind === 'br') {
    if (sameLine)
      return [{ d: `M${f(a.x0)} ${f(ya - TICK)}V${f(ya)}H${f(b.x1)}V${f(ya - TICK)}`, dashed: false }];
    return [
      { d: `M${f(a.x0)} ${f(ya - TICK)}V${f(ya)}H${f(right)}`, dashed: false },
      { d: `M${f(left)} ${f(yb)}H${f(b.x1)}V${f(yb - TICK)}`, dashed: false },
    ];
  }
  const head = (x, y) => `M${f(x - HEAD)} ${f(y - HEAD)}L${f(x)} ${f(y)}L${f(x - HEAD)} ${f(y + HEAD)}`;
  const start = a.x1 + 2;
  const end = b.x0 - 2;
  if (sameLine) {
    const to = Math.max(end, start + HEAD + 2);
    return [
      { d: `M${f(start)} ${f(ya)}H${f(to)}`, dashed },
      { d: head(to, ya), dashed: false },
    ];
  }
  return [
    { d: `M${f(start)} ${f(ya)}H${f(right)}`, dashed },
    { d: `M${f(left)} ${f(yb)}H${f(Math.max(end, left + HEAD + 2))}`, dashed },
    { d: head(Math.max(end, left + HEAD + 2), yb), dashed: false },
  ];
}
