/**
 * @module ear-chords
 * @description
 * **Ear training: chords** (2.29). Which quality is it? The same draw and
 * results as the intervals ({@link module:ear|ear}), with chords.
 *
 * ## Qualities
 *
 * Three families, each quality given by its notes in semitones above the
 * root ({@link QUALITIES}):
 * - triads: major, minor, diminished, augmented, sus2, sus4;
 * - sevenths: Δ7, 7, −7, ø7, °7, −Δ7, 7sus4;
 * - colors: 6, −6, 9, Δ9, −9, 13, 7♭9, 7♯9, 7♯11, 7alt.
 *
 * ## Voicings
 *
 * - **root position**: close, from the root;
 * - **inversions**: close, from a random chord tone (the root may not be in
 *   the bass);
 * - **jazz**: the root low in the bass, then a rootless voicing in the
 *   middle, from the third (A) or from the seventh (B), as a pianist comps.
 *   A triad or a chord without a seventh is played as an inversion.
 *
 * ## Playing
 *
 * Together (block), one note after the other from the bass (arpeggio), or the
 * arpeggio then the block.
 */

import { pickWeighted } from './ear.js';

/**
 * A chord quality.
 * @typedef {Object} Quality
 * @property {string} id Key (also of the results and of the translations).
 * @property {string} sym Symbol on the buttons, as in the charts (`−7`).
 * @property {'triads'|'sevenths'|'colors'} family
 * @property {Array.<number>} tones Semitones above the root, root included.
 */

/** @type {ReadonlyArray.<Quality>} */
export const QUALITIES = Object.freeze(
  [
    ['maj', 'Maj', 'triads', [0, 4, 7]],
    ['min', '−', 'triads', [0, 3, 7]],
    ['dim', '°', 'triads', [0, 3, 6]],
    ['aug', '+', 'triads', [0, 4, 8]],
    ['sus2', 'sus2', 'triads', [0, 2, 7]],
    ['sus4', 'sus4', 'triads', [0, 5, 7]],
    ['maj7', 'Δ7', 'sevenths', [0, 4, 7, 11]],
    ['dom7', '7', 'sevenths', [0, 4, 7, 10]],
    ['min7', '−7', 'sevenths', [0, 3, 7, 10]],
    ['hdim7', 'ø7', 'sevenths', [0, 3, 6, 10]],
    ['dim7', '°7', 'sevenths', [0, 3, 6, 9]],
    ['minMaj7', '−Δ7', 'sevenths', [0, 3, 7, 11]],
    ['sus7', '7sus4', 'sevenths', [0, 5, 7, 10]],
    ['six', '6', 'colors', [0, 4, 7, 9]],
    ['min6', '−6', 'colors', [0, 3, 7, 9]],
    ['dom9', '9', 'colors', [0, 4, 7, 10, 14]],
    ['maj9', 'Δ9', 'colors', [0, 4, 7, 11, 14]],
    ['min9', '−9', 'colors', [0, 3, 7, 10, 14]],
    ['dom13', '13', 'colors', [0, 4, 10, 14, 21]],
    ['b9', '7♭9', 'colors', [0, 4, 7, 10, 13]],
    ['s9', '7♯9', 'colors', [0, 4, 10, 15]],
    ['s11', '7♯11', 'colors', [0, 4, 7, 10, 18]],
    ['alt', '7alt', 'colors', [0, 4, 10, 15, 20]],
  ].map(([id, sym, family, tones]) => Object.freeze({ id, sym, family, tones: Object.freeze(tones) })),
);

/** Families, in the order of the settings. */
export const FAMILIES = Object.freeze(['triads', 'sevenths', 'colors']);

/** Ways of voicing a chord. */
export const VOICINGS = Object.freeze(['root', 'inv', 'jazz']);

/** Ways of playing it. */
export const CHORD_PLAYS = Object.freeze(['block', 'arp', 'both']);

/** Lengths of a series (0: endless). */
export const SERIES = Object.freeze([10, 20, 0]);

/** Root when fixed: C3. Random roots: C3 to G♯3, so the chord stays in the middle. */
export const FIXED_ROOT = 48;
const ROOT_LOW = 48;
const ROOT_HIGH = 56;

const byId = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));

/**
 * A quality by its id.
 * @param {string} id
 * @returns {?Quality}
 */
export function qualityOf(id) {
  return byId[id] || null;
}

/**
 * Settings of the chords.
 * @typedef {Object} ChordEarSettings
 * @property {Array.<string>} set Qualities asked (ids), at least two.
 * @property {'root'|'inv'|'jazz'} voicing
 * @property {'block'|'arp'|'both'} play
 * @property {boolean} fixed Root always C.
 * @property {number} series Questions in a series, 0 for endless.
 */

/** Defaults: the five seventh chords of jazz, root position, block, on C. */
export const CHORD_EAR_DEFAULTS = Object.freeze({
  set: ['maj7', 'dom7', 'min7', 'hdim7', 'dim7'],
  voicing: 'root',
  play: 'block',
  fixed: true,
  series: 10,
});

/**
 * Validates the settings.
 * @param {*} r
 * @returns {ChordEarSettings}
 */
export function sanitizeChordEar(r) {
  const o = r && typeof r === 'object' ? r : {};
  const set = Array.isArray(o.set) ? QUALITIES.map((q) => q.id).filter((id) => o.set.includes(id)) : [];
  return {
    set: set.length >= 2 ? set : CHORD_EAR_DEFAULTS.set.slice(),
    voicing: VOICINGS.includes(o.voicing) ? o.voicing : CHORD_EAR_DEFAULTS.voicing,
    play: CHORD_PLAYS.includes(o.play) ? o.play : CHORD_EAR_DEFAULTS.play,
    fixed: typeof o.fixed === 'boolean' ? o.fixed : CHORD_EAR_DEFAULTS.fixed,
    series: SERIES.includes(o.series) ? o.series : CHORD_EAR_DEFAULTS.series,
  };
}

/**
 * A chord question.
 * @typedef {Object} ChordQuestion
 * @property {string} answer Quality id.
 * @property {number} root MIDI note of the root.
 * @property {Array.<number>} notes MIDI notes played, low to high.
 * @property {'block'|'arp'|'both'} play
 */

/**
 * Close voicing from the root.
 * @param {Quality} q
 * @param {number} root
 * @returns {Array.<number>}
 */
function closeVoicing(q, root) {
  return q.tones.map((x) => root + x);
}

/**
 * Inversion: the `k` lowest notes go up an octave.
 * @param {Array.<number>} notes Close voicing.
 * @param {number} k
 * @returns {Array.<number>}
 */
export function invert(notes, k) {
  return [...notes.slice(k), ...notes.slice(0, k).map((m) => m + 12)];
}

/**
 * Rootless voicing over a low root: the chord tones without the root, in
 * one octave, from the third (`A`) or from the seventh (`B`).
 * @param {Quality} q
 * @param {number} root
 * @param {boolean} fromSeventh
 * @returns {?Array.<number>} `null` for a chord without a seventh.
 */
export function rootless(q, root, fromSeventh) {
  const pcs = [...new Set(q.tones.filter((x) => x).map((x) => x % 12))].sort((a, b) => a - b);
  // The seventh: minor or major; a sixth (9) only in a diminished seventh.
  const seventh = [10, 11, 9].find((x) => pcs.includes(x));
  if (seventh == null || q.family === 'triads') return null;
  // The third: major or minor (not a ♯9), or the fourth of a sus chord.
  const third = [4, 3, 5].find((x) => pcs.includes(x));
  const start = fromSeventh ? seventh : third;
  const from = pcs.indexOf(start);
  const ordered = [...pcs.slice(from), ...pcs.slice(0, from)];
  const out = [];
  ordered.forEach((pc) => {
    let m = root + 12 + pc;
    while (out.length && m <= out[out.length - 1]) m += 12;
    out.push(m);
  });
  // The voicing sits around middle C: down an octave when it starts a fifth
  // or more above the octave of the root (form B).
  const shift = out[0] - root >= 19 ? 12 : 0;
  return [root - 12, ...out.map((m) => m - shift)];
}

/**
 * Draws a question.
 * @param {ChordEarSettings} s
 * @param {module:ear~EarStats} stats
 * @param {function(): number} rnd
 * @param {?string} [last] Previous quality: not asked twice in a row.
 * @returns {ChordQuestion}
 */
export function nextChordQuestion(s, stats, rnd, last = null) {
  const id = pickWeighted(s.set, stats, rnd, last);
  const q = byId[id];
  const root = s.fixed ? FIXED_ROOT : ROOT_LOW + Math.floor(rnd() * (ROOT_HIGH - ROOT_LOW + 1));
  const close = closeVoicing(q, root);
  let notes = close;
  if (s.voicing === 'inv') notes = invert(close, Math.floor(rnd() * close.length));
  else if (s.voicing === 'jazz')
    notes = rootless(q, root, rnd() < 0.5) || invert(close, Math.floor(rnd() * close.length));
  return { answer: id, root, notes, play: s.play };
}

/**
 * Notes to play for a question.
 * @param {ChordQuestion} q
 * @returns {Array.<{at: number, midi: Array.<number>, dur: number}>}
 */
export function chordNotes(q) {
  const block = (at) => ({ at, midi: q.notes, dur: 1.8 });
  if (q.play === 'block') return [block(0)];
  const step = 0.32;
  const arp = q.notes.map((m, i) => ({ at: i * step, midi: [m], dur: (q.notes.length - i) * step + 0.6 }));
  return q.play === 'arp' ? arp : [...arp, block(q.notes.length * step + 0.7)];
}
