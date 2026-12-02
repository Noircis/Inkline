/**
 * @module auto-analysis
 * @description
 * **Proposed analysis** of a chord chart (2.27): the ✨ button of the Analysis
 * tab. Rules, the way a harmony teacher reads a chart, not a guess: the result
 * is predictable, and the user corrects it. Only chords without an analysis
 * and measures without a key area receive something; what the user wrote is
 * never touched.
 *
 * ## Rules, in order
 *
 * 1. **Key areas.** The chart starts in its key (and in any key area already
 *    set). A dominant falling a fifth onto a major or minor chord is a
 *    cadence; when its target is another key and the chart stays in that key
 *    for at least {@link MIN_AREA} measures (diatonic chords from the target
 *    on), a key area starts at the measure of the cadence (of its ii, when
 *    there is one), or earlier while the measures before only fit the new key.
 * 2. **Degrees.** The interval from the tonic gives the degree, spelled like a
 *    major scale (`♭III`, `♭VI`, `♭VII` also in minor, borrowed chords too); a
 *    diminished chord takes the sharp of the degree below (`♯iv°`).
 * 3. **Dominants.** A dominant falling a fifth onto the next chord resolves:
 *    `V` onto the tonic, `V/x` onto another diatonic degree, with an arrow. A
 *    dominant falling a half step is a tritone substitute: `subV` (`subV/x`),
 *    dashed arrow.
 * 4. **ii-V.** A minor or half-diminished chord a fifth above a dominant is
 *    its ii: a bracket, and `ii/x` when the V is secondary. A ii-V that does
 *    not resolve is still read in the key it points to. A ii before a subV
 *    (Dm7 D♭7) gets its bracket too.
 * 5. **Blues.** A dominant on I or IV that is not preceded by its ii stays I
 *    or IV, so a blues is not read as a string of secondary dominants.
 */

import { chordInfo } from './chords.js';
import { isChord } from './analysis.js';

/** Measures a new key must last to make a key area. */
export const MIN_AREA = 2;

/** Pitch class of each tonic, in the notation of keys (`'Bb'`, `'F#'`). */
const TONIC_PC = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
/** Key names by pitch class. */
const PC_KEY = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Degree and accidental of each interval from the tonic (major scale spelling). */
const DEGREE = [
  { d: 1 },
  { d: 2, a: -1 },
  { d: 2 },
  { d: 3, a: -1 },
  { d: 3 },
  { d: 4 },
  { d: 5, a: -1 },
  { d: 5 },
  { d: 6, a: -1 },
  { d: 6 },
  { d: 7, a: -1 },
  { d: 7 },
];
/** Spelling of a diminished chord: the sharp of the degree below. */
const DIM_DEGREE = { 1: { d: 1, a: 1 }, 3: { d: 2, a: 1 }, 6: { d: 4, a: 1 }, 8: { d: 5, a: 1 } };

/** Diatonic chords of a major key: interval → families. */
const MAJOR = {
  0: ['maj'],
  2: ['min'],
  4: ['min'],
  5: ['maj'],
  7: ['dom', 'maj'],
  9: ['min'],
  11: ['half', 'dim'],
};
/** Diatonic chords of a minor key (natural and harmonic). */
const MINOR = {
  0: ['min'],
  2: ['half', 'dim'],
  3: ['maj'],
  5: ['min'],
  7: ['dom', 'min'],
  8: ['maj'],
  10: ['dom', 'maj'],
};

/**
 * A chord of the chart, read.
 * @typedef {Object} Slot
 * @property {number} m Measure.
 * @property {number} j Slot in the measure.
 * @property {number} root
 * @property {string} kind
 */

/**
 * A key, read: tonic pitch class and mode.
 * @param {string} k iReal key (`'Bb'`, `'C-'`).
 * @returns {{pc: number, minor: boolean}}
 */
function readKey(k) {
  const minor = k.endsWith('-');
  return { pc: TONIC_PC[minor ? k.slice(0, -1) : k] ?? 0, minor };
}

/**
 * Interval from the tonic to a root.
 * @param {number} root
 * @param {{pc: number}} key
 * @returns {number}
 */
const interval = (root, key) => (root - key.pc + 12) % 12;

/**
 * Is a chord diatonic in a key?
 * @param {Slot} s
 * @param {{pc: number, minor: boolean}} key
 * @returns {boolean}
 */
function diatonic(s, key) {
  const fams = (key.minor ? MINOR : MAJOR)[interval(s.root, key)];
  return !!fams && fams.includes(s.kind);
}

/** Does `v` fall a fifth onto `t`? */
const fifthDown = (v, t) => (v.root - t.root + 12) % 12 === 7;
/** Does `v` fall a half step onto `t`? */
const halfDown = (v, t) => (v.root - t.root + 12) % 12 === 1;
/** Is `ii` the ii of the dominant `v` (a fifth above, minor or half-diminished)? */
const isTwoOf = (ii, v) => (ii.kind === 'min' || ii.kind === 'half') && (ii.root - v.root + 12) % 12 === 7;

/**
 * The chords of the chart in reading order.
 * @param {module:model~GridBlock} b
 * @returns {Slot[]}
 */
function slots(b) {
  const out = [];
  b.measures.forEach((m, i) =>
    m.ch.forEach((c, j) => {
      const info = isChord(c) ? chordInfo(c) : null;
      if (info) out.push({ m: i, j, root: info.root, kind: info.kind });
    }),
  );
  return out;
}

/**
 * Step 1: key areas to add, measure → key.
 * @param {module:model~GridBlock} b
 * @param {Slot[]} S
 * @returns {Map.<number, string>}
 */
function findAreas(b, S) {
  const areas = new Map();
  const keyOf = (m) => {
    for (let k = m; k >= 0; k--) {
      if (areas.has(k)) return areas.get(k);
      if (b.measures[k].ak) return b.measures[k].ak;
    }
    return b.key;
  };
  for (let i = 0; i + 1 < S.length; i++) {
    const v = S[i];
    const t = S[i + 1];
    if (v.kind !== 'dom' || !fifthDown(v, t) || (t.kind !== 'maj' && t.kind !== 'min')) continue;
    const name = PC_KEY[t.root] + (t.kind === 'min' ? '-' : '');
    const start = i > 0 && isTwoOf(S[i - 1], v) ? S[i - 1].m : v.m;
    if (name === keyOf(start) || b.measures[start].ak || areas.has(start)) continue;
    // The new key must last: whole measures of its chords, from the target on.
    const key = readKey(name);
    let held = 0;
    for (let m = t.m; m < b.measures.length; m++) {
      if (m > t.m && (b.measures[m].ak || areas.has(m))) break;
      const own = S.filter((s) => s.m === m);
      if (!own.length || !own.every((s) => diatonic(s, key))) break;
      held++;
    }
    if (held < MIN_AREA) continue;
    // Earlier measures that only make sense in the new key belong to it too
    // (Cm7 before Fm7 B♭7 E♭Δ: vi ii V I in E♭).
    let from = start;
    const here = readKey(keyOf(start));
    while (from > 0 && !b.measures[from].ak && !areas.has(from - 1) && !b.measures[from - 1].ak) {
      const own = S.filter((s) => s.m === from - 1);
      if (!own.length || !own.every((s) => diatonic(s, key) && !diatonic(s, here))) break;
      from--;
    }
    if (!b.measures[from].ak && !areas.has(from)) areas.set(from, name);
  }
  return areas;
}

/**
 * Degree of a chord from its interval to the tonic.
 * @param {Slot} s
 * @param {{pc: number}} key
 * @returns {module:analysis~ChordAnalysis}
 */
function plainDegree(s, key) {
  const iv = interval(s.root, key);
  const deg = s.kind === 'dim' && DIM_DEGREE[iv] ? DIM_DEGREE[iv] : DEGREE[iv];
  return { ...deg };
}

/**
 * Target degree of a secondary function: the diatonic degree of `t`, or 0
 * when it is not one (then no `/x`).
 * @param {Slot} t
 * @param {{pc: number}} key
 * @returns {number}
 */
function targetDegree(t, key) {
  const deg = DEGREE[interval(t.root, key)];
  return deg.a || deg.d === 1 ? 0 : deg.d;
}

/**
 * A proposed analysis.
 * @typedef {Object} AutoAnalysis
 * @property {Array.<{m: number, key: string}>} areas Key areas to add.
 * @property {Array.<{m: number, j: number, an: module:analysis~ChordAnalysis}>} chords
 *   Chords to analyze (only those without an analysis).
 */

/**
 * Proposes an analysis for the chart (see the rules above).
 * @param {module:model~GridBlock} b
 * @returns {AutoAnalysis}
 */
export function proposeAnalysis(b) {
  const S = slots(b);
  const areas = findAreas(b, S);
  const keyName = (m) => {
    for (let k = m; k >= 0; k--) {
      if (b.measures[k].ak) return b.measures[k].ak;
      if (areas.has(k)) return areas.get(k);
    }
    return b.key;
  };
  /** @type {Array.<?module:analysis~ChordAnalysis>} */
  const res = S.map((s) => plainDegree(s, readKey(keyName(s.m))));

  S.forEach((v, i) => {
    if (v.kind !== 'dom') return;
    const key = readKey(keyName(v.m));
    const t = S[i + 1];
    const ii = i > 0 && isTwoOf(S[i - 1], v) ? i - 1 : -1;
    const iv = interval(v.root, key);
    // Blues: I7 or IV7 without its ii stays I or IV.
    if ((iv === 0 || iv === 5) && ii < 0) return;
    /** @type {?module:analysis~ChordAnalysis} */
    let an = null;
    if (t && fifthDown(v, t)) {
      const x = interval(t.root, key) === 0 ? 0 : targetDegree(t, key);
      if (x || interval(t.root, key) === 0) an = x ? { d: 5, of: x, ln: 'ar' } : { d: 5, ln: 'ar' };
    } else if (t && halfDown(v, t)) {
      const x = interval(t.root, key) === 0 ? 0 : targetDegree(t, key);
      an = x ? { d: 5, sub: true, of: x, ln: 'sa' } : { d: 5, sub: true, ln: 'sa' };
    } else if (ii >= 0) {
      // A ii-V that does not resolve: read in the key it points to.
      const implied = { ...v, root: (v.root + 5) % 12 };
      const x = interval(implied.root, key) === 0 ? 0 : targetDegree(implied, key);
      an = iv === 7 ? { d: 5 } : x ? { d: 5, of: x } : null;
    }
    if (!an) return;
    res[i] = an;
    if (ii >= 0) res[ii] = { d: 2, ...(an.of && !an.sub ? { of: an.of } : {}), ln: 'br' };
    if (ii >= 0 && an.sub) res[ii] = { ...plainDegree(S[ii], key), ln: 'br' };
    // ii - subV (Dm7 D♭7 C): the ii of the V it replaces, bracketed.
    const p = S[i - 1];
    if (an.sub && ii < 0 && p && (p.kind === 'min' || p.kind === 'half') && (p.root - v.root + 12) % 12 === 1)
      res[i - 1] = { ...plainDegree(p, key), ln: 'br' };
  });

  const chords = [];
  S.forEach((s, i) => {
    const m = b.measures[s.m];
    if (res[i] && !(m.an && m.an[s.j])) chords.push({ m: s.m, j: s.j, an: res[i] });
  });
  return { areas: [...areas].map(([m, key]) => ({ m, key })), chords };
}

/**
 * Writes a proposed analysis into the chart (key areas, then chords).
 * @param {module:model~GridBlock} b Changed in place.
 * @param {AutoAnalysis} p
 * @returns {number} Chords analyzed.
 */
export function applyAnalysis(b, p) {
  p.areas.forEach(({ m, key }) => {
    if (!b.measures[m].ak) b.measures[m].ak = key;
  });
  p.chords.forEach(({ m, j, an }) => {
    const mm = b.measures[m];
    const list = (mm.an = (mm.an || []).slice(0, mm.ch.length));
    while (list.length <= j) list.push(null);
    if (!list[j]) list[j] = an;
  });
  return p.chords.length;
}
