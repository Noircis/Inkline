/**
 * @module scales
 * @description
 * **Scales to read and play** (2.19): the seven modes of the major scale, on
 * any tonic, written on a staff. Pure functions.
 *
 * ## Writing
 *
 * A mode is written with the **key signature of its parent major scale**
 * (D dorian: no accidental, like C major), never with accidentals in the
 * staff. The spelling of the tonic follows: C♯ dorian (parent B major,
 * 5 sharps), not D♭ dorian (parent C♭ major, 7 flats). Between six sharps and
 * six flats, the spelling whose tonic has the fewer accidentals wins
 * (F locrian, parent G♭ major), sharps if equal (F♯ major).
 *
 * The notes are written for the chosen instrument (a B♭ clarinet reads its
 * own D dorian); the instrument only changes the sound, as on any staff.
 *
 * ## Draw
 *
 * Mode and tonic may be "at random": the draw comes from a number (seed), as
 * for the random exercises, so a scale can be found again.
 */

import { STEP_MIN, STEP_MAX, INSTRUMENTS } from './model.js';
import { degreeOf, degreeAcc } from './pitch.js';
import { mulberry32 } from './exercise.js';
import { normalizeStaff } from './measure-fit.js';
import { mod } from './util.js';

/** Modes of the major scale, from its 1st degree. */
export const MODES = Object.freeze([
  'ionian',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'aeolian',
  'locrian',
]);

/** Semitones of each degree of the major scale. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Tonics offered, as pitch classes (0 = C), in circle-of-fifths order: C G D A E B F♯ D♭ A♭ E♭ B♭ F. */
export const TONICS = Object.freeze([0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]);

/** Choices of the settings. `-1` (mode, tonic): at random. */
export const SCALE_OCTAVES = Object.freeze([1, 2, 3]);
export const SCALE_DIRS = Object.freeze(['up', 'down', 'updown']);
export const SCALE_RHYTHMS = Object.freeze(['q', '8', '8t']);
export const SCALE_HEIGHTS = Object.freeze(['low', 'mid', 'high']);
export const SCALE_CLEFS = Object.freeze(['treble', 'bass']);

/**
 * Settings of a scale.
 * @typedef {Object} ScaleSettings
 * @property {number} mode Index in {@link MODES}, or -1 at random.
 * @property {number} tonic Pitch class of the tonic (0 = C), or -1 at random.
 * @property {number} octaves 1, 2 or 3.
 * @property {'up'|'down'|'updown'} dir Up, down, or up and back down.
 * @property {'q'|'8'|'8t'} rhythm Quarter notes, eighth notes, or eighth-note triplets.
 * @property {'low'|'mid'|'high'} height Where the scale sits on the staff.
 * @property {'treble'|'bass'} clef
 * @property {string} tr Instrument (key of {@link module:model.INSTRUMENTS|INSTRUMENTS}).
 * @property {number} seed Number of the draw (1 to 9999), used when mode or tonic is at random.
 */

/** Default settings. */
export const SCALE_DEFAULTS = Object.freeze({
  mode: 0,
  tonic: 0,
  octaves: 1,
  dir: 'updown',
  rhythm: '8',
  height: 'mid',
  clef: 'treble',
  tr: 'C',
  seed: 1,
});

/**
 * Validates settings (stored with the app's metadata).
 * @param {*} r
 * @returns {ScaleSettings|undefined} `undefined` when nothing usable.
 */
export function sanitizeScale(r) {
  if (!r || typeof r !== 'object') return undefined;
  const d = SCALE_DEFAULTS;
  const pick = (list, v, def) => (list.includes(v) ? v : def);
  const int = (v, lo, hi, def) => (Number.isInteger(v) && v >= lo && v <= hi ? v : def);
  return {
    mode: int(r.mode, -1, MODES.length - 1, d.mode),
    tonic: int(r.tonic, -1, 11, d.tonic),
    octaves: pick(SCALE_OCTAVES, r.octaves, d.octaves),
    dir: pick(SCALE_DIRS, r.dir, d.dir),
    rhythm: pick(SCALE_RHYTHMS, r.rhythm, d.rhythm),
    height: pick(SCALE_HEIGHTS, r.height, d.height),
    clef: pick(SCALE_CLEFS, r.clef, d.clef),
    tr: INSTRUMENTS.some((x) => x.key === r.tr) ? r.tr : d.tr,
    seed: int(r.seed, 1, 9999, d.seed),
  };
}

/**
 * Key signature of a major key, from its tonic.
 * @param {number} pc Pitch class of the tonic.
 * @returns {number} From -5 to 6 (F♯ major for the pitch class 6).
 */
function majorKey(pc) {
  const ks = mod(pc * 7, 12);
  return ks > 6 ? ks - 12 : ks;
}

/**
 * Spelling of a mode: key signature of its parent major scale and written
 * tonic (see the module header).
 * @param {number} tonic Pitch class.
 * @param {number} mode Index in {@link MODES}.
 * @returns {{ks: number, degree: number, acc: number}} Key signature, degree of the tonic (0 = C)
 *   and its accidental in that key.
 */
export function modeSpelling(tonic, mode) {
  const spell = (ks) => {
    const degree = mod(mod(ks * 4, 7) + mode, 7); // parent tonic, then up the mode's degrees
    return { ks, degree, acc: degreeAcc(degree, ks) };
  };
  const ks = majorKey(mod(tonic - MAJOR[mode], 12));
  if (ks !== 6) return spell(ks);
  const sharps = spell(6);
  const flats = spell(-6);
  return Math.abs(flats.acc) < Math.abs(sharps.acc) ? flats : sharps;
}

/**
 * Mode and tonic of a scale, the random ones drawn from the seed.
 * @param {ScaleSettings} s
 * @returns {{mode: number, tonic: number}}
 */
export function resolveScale(s) {
  const rnd = mulberry32(s.seed * 104729 + 17);
  const mode = s.mode >= 0 ? s.mode : Math.floor(rnd() * MODES.length);
  const tonic = s.tonic >= 0 ? s.tonic : TONICS[Math.floor(rnd() * TONICS.length)];
  return { mode, tonic };
}

/**
 * Position of the lowest tonic: the place on the staff asked by `height`
 * among those where the whole scale fits.
 * @param {string} clef
 * @param {number} degree Degree of the tonic.
 * @param {number} octaves
 * @param {'low'|'mid'|'high'} height
 * @returns {number}
 */
function lowestTonic(clef, degree, octaves, height) {
  const span = 7 * octaves;
  const fits = [];
  for (let s = STEP_MIN; s + span <= STEP_MAX; s++) if (degreeOf(clef, s) === degree) fits.push(s);
  if (height === 'low') return fits[0];
  if (height === 'high') return fits[fits.length - 1];
  // Middle: the center of the scale closest to the middle line (s = 4).
  return fits.reduce((best, s) => (Math.abs(s + span / 2 - 4) < Math.abs(best + span / 2 - 4) ? s : best));
}

/**
 * Rests filling the measure after the last note (4/4): first up to the beat,
 * then to the half measure, then quarters or a half note.
 * @param {number} at Position of the end of the last note in the measure (quarter notes).
 * @param {boolean} triplet The notes are triplet eighths (the beat is completed with triplet rests).
 * @returns {Array.<module:model~StaffItem>}
 */
function fillRests(at, triplet) {
  const out = [];
  let q = at;
  const EPS = 1e-6;
  while (q % 1 > EPS && 1 - (q % 1) > EPS) {
    out.push(triplet ? { d: '8', r: true, tup: true } : { d: '8', r: true });
    q += triplet ? 1 / 3 : 0.5;
  }
  q = Math.round(q) % 4;
  while (q > 0 && q < 4) {
    const half = q % 2 === 0 && q + 2 <= 4;
    out.push({ d: half ? 'h' : 'q', r: true });
    q += half ? 2 : 1;
  }
  return out;
}

/**
 * A written scale.
 * @typedef {Object} WrittenScale
 * @property {number} mode Index in {@link MODES} (drawn if it was at random).
 * @property {number} tonic Pitch class of the tonic.
 * @property {number} ks Key signature (parent major scale).
 * @property {number} degree Degree of the written tonic (0 = C).
 * @property {number} acc Accidental of the written tonic.
 * @property {Array.<{degree: number, acc: number}>} names The notes of one octave, up from the tonic.
 * @property {Array.<module:model~StaffItem>} items Notes, then rests to the end of the measure; final barline.
 */

/**
 * Writes a scale.
 * @param {ScaleSettings} s
 * @returns {WrittenScale}
 */
export function writeScale(s) {
  const { mode, tonic } = resolveScale(s);
  const { ks, degree, acc } = modeSpelling(tonic, mode);
  const low = lowestTonic(s.clef, degree, s.octaves, s.height);
  const up = Array.from({ length: 7 * s.octaves + 1 }, (_, k) => low + k);
  const steps =
    s.dir === 'up' ? up : s.dir === 'down' ? up.slice().reverse() : [...up, ...up.slice(0, -1).reverse()];
  const triplet = s.rhythm === '8t';
  const d = s.rhythm === 'q' ? 'q' : '8';
  const notes = steps.map((st) => (triplet ? { d, s: st, tup: true } : { d, s: st }));
  const len = s.rhythm === 'q' ? 1 : triplet ? 1 / 3 : 0.5;
  const rests = fillRests((steps.length * len) % 4, triplet);
  const items = [...notes, ...rests];
  items[items.length - 1].bar = 'final';
  const names = up.slice(0, 7).map((st) => {
    const dg = degreeOf(s.clef, st);
    return { degree: dg, acc: degreeAcc(dg, ks) };
  });
  return { mode, tonic, ks, degree, acc, names, items: normalizeStaff(items, '4/4').items };
}

/**
 * The scale as a staff block, ready to show, play or copy into a note.
 * @param {ScaleSettings} s
 * @param {Object} play
 * @param {string} play.id Block id.
 * @param {number} play.tempo
 * @param {boolean} play.swing
 * @returns {{block: module:model~StaffBlock, scale: WrittenScale}}
 */
export function scaleBlock(s, { id, tempo, swing }) {
  const scale = writeScale(s);
  /** @type {module:model~StaffBlock} */
  const block = { id, type: 'staff', clef: s.clef, time: '4/4', tempo, swing, items: scale.items };
  if (scale.ks) block.ks = scale.ks;
  if (s.tr !== 'C') block.tr = s.tr;
  return { block, scale };
}
