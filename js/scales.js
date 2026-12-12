/**
 * @module scales
 * @description
 * **Scales to read and play** (2.19): the modes of the major scale and, since
 * 2.20, of the melodic minor scale, since 2.21 the two diminished scales;
 * since 2.35 the modes of the harmonic minor and harmonic major scales, the
 * whole-tone scale, the augmented scale and four bebop scales. On any tonic,
 * written on a staff. Pure functions.
 *
 * ## Modes as degrees
 *
 * A mode is a list of degrees measured against the major scale of its tonic
 * (`1 ♭2 ♯2 3 ♯4 5 6 ♭7` for the half-whole diminished scale). The degrees
 * give the sound (semitones), the spelling (the degree's number is the
 * letter: a ♯2 is written D♯ from C, not E♭) and the line shown under the
 * staff. A scale may have more than seven notes: the diminished and bebop
 * scales have eight, one letter being used twice; or fewer: the whole-tone and
 * augmented scales have six, a letter being skipped. A degree may be doubly
 * altered (`♭♭7` of the ultralocrian): it is written as its neighbour.
 *
 * ## Spelling
 *
 * A scale uses each letter once, from its tonic (G altered: G A♭ B♭ C♭ D♭
 * E♭ F). A natural tonic keeps its name (C altered, not B♯ altered); then the
 * lightest key signature wins (C♯ dorian, not D♭ dorian).
 *
 * The app writes single accidentals only: a note that would need a double one
 * is written as its neighbour instead (F altered: F G♭ A♭ **A** C♭ D♭ E♭,
 * not B𝄫), and a spelling with fewer such notes is preferred.
 *
 * ## Key signature
 *
 * - **Major modes**: the key signature of the parent major scale, never an
 *   accidental in the staff (D dorian: like C major).
 * - **Melodic minor modes**: the key signature of the parent minor key
 *   (natural minor), plus the accidentals of the raised 6th and 7th
 *   (C melodic minor: three flats, A♮ and B♮). When that key signature would
 *   need seven accidentals, the scale is written without one, every
 *   accidental in the staff (G altered: parent A♭ minor).
 * - **Harmonic minor modes** (2.35): as the melodic minor ones, the parent
 *   minor key with the raised 7th in the staff.
 * - **Harmonic major modes** (2.35): the key signature of the parent major
 *   scale, the ♭6 in the staff.
 * - **Bebop scales** (2.35): the key signature of the scale they come from
 *   (mixolydian, major, dorian, melodic minor), the added note in the staff.
 * - **Diminished, whole-tone and augmented scales**: no key signature, every
 *   accidental in the staff.
 *
 * In the staff, an accidental is written once per measure and position, as a
 * musician would (it holds until the barline).
 *
 * The notes are written for the chosen instrument (a B♭ clarinet reads its own
 * D dorian); the instrument only changes the sound, as on any staff.
 *
 * ## Degrees and chords
 *
 * Each note gets its degree, measured against the major scale of the tonic
 * (`1 ♭2 ♭3 ♭4 ♭5 ♭6 ♭7` for the altered scale), and each mode the chords it
 * fits (`7alt`), in iReal notation.
 *
 * ## Limited transposition
 *
 * The symmetric scales share their notes between tonics ({@link noteSet},
 * 2.35.1): the diminished ones four by four (three sets), the whole-tone ones
 * six by six (two sets), the augmented ones three by three (four sets).
 *
 * ## Draw
 *
 * Family, mode and tonic may be "at random": the draw comes from a number
 * (seed), as for the random exercises, so a scale can be found again.
 */

import { STEP_MIN, STEP_MAX, INSTRUMENTS } from './model.js';
import { degreeOf, degreeAcc } from './pitch.js';
import { mulberry32 } from './exercise.js';
import { normalizeStaff } from './measure-fit.js';
import { mod, EPS } from './util.js';

/** Semitones of the major scale, degree by degree. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Semitones of the melodic minor scale. */
const MELODIC = [0, 2, 3, 5, 7, 9, 11];
/** Semitones of the harmonic minor scale (2.35). */
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];
/** Semitones of the harmonic major scale (2.35). */
const HARMONIC_MAJOR = [0, 2, 4, 5, 7, 8, 11];

/** Semitones of each natural note, C = 0 … B = 6. */
const NATURAL = MAJOR;
/** Place of each natural note on the circle of fifths (number of sharps of its major key). */
const FIFTHS_OF = [0, 2, 4, -1, 1, 3, 5];

/**
 * A family of scales and its modes.
 *
 * The modes of a parent scale (`steps`) are its rotations; a family of
 * symmetric scales lists the degrees of each mode instead (`degrees`).
 * `key`: the key signature its modes are written with (see the module header):
 * `'major'` the parent major key (always), `'parent'` the parent major key
 * unless it needs seven accidentals, `'minor'` the parent minor key, `null`
 * none. A family listing degrees may give, mode by mode, the degree whose
 * major key is the key signature (`keyDegree`).
 * `chords`: the chords each mode fits, in iReal notation (without root).
 * @typedef {Object} ScaleFamily
 * @property {Array.<number>} [steps] Semitones of the parent scale.
 * @property {Array.<Array.<string>>} [degrees] Degrees of each mode (`'1'`, `'♭2'`…).
 * @property {'major'|'parent'|'minor'|null} key Parent major key, parent minor key, or none.
 * @property {Array.<string>} [keyDegree] For each mode, the degree whose major key is the key signature.
 * @property {Array.<string>} modes Keys of the modes (translated names: `scales.modes.<key>`).
 * @property {Array.<Array.<string>>} chords
 */

/** @type {Object.<string, ScaleFamily>} */
export const FAMILIES = Object.freeze({
  major: {
    steps: MAJOR,
    key: 'major',
    modes: ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'],
    chords: [['^7', '6'], ['-7'], ['-7', '7susb9'], ['^7#11'], ['7', '7sus'], ['-7', '-7b6'], ['h7']],
  },
  melodic: {
    steps: MELODIC,
    key: 'minor',
    modes: ['melodicMinor', 'dorianB9', 'lydianAug', 'lydianDom', 'mixolydianB13', 'locrianN9', 'altered'],
    chords: [['-^7', '-69'], ['-7', 'sus4b9'], ['^7#5'], ['7', '7#11'], ['7b13'], ['h7'], ['7alt']],
  },
  // 2.35: harmonic minor; the 7th mode, with a doubly flat 7th, is the ultralocrian.
  harmonic: {
    steps: HARMONIC,
    key: 'minor',
    modes: ['harmonicMinor', 'locrianN6', 'ionianAug', 'dorianS4', 'phrygianDom', 'lydianS2', 'ultralocrian'],
    chords: [['-^7'], ['h7'], ['^7#5'], ['-7', '-6'], ['7b9b13', '7b9'], ['^7#11'], ['o7']],
  },
  // 2.35: harmonic major.
  harmonicMajor: {
    steps: HARMONIC_MAJOR,
    key: 'parent',
    modes: [
      'harmonicMajor',
      'dorianB5',
      'phrygianB4',
      'lydianB3',
      'mixolydianB9',
      'lydianAugS2',
      'locrianBb7',
    ],
    chords: [['^7', '6'], ['h7'], ['7b9b13'], ['-^7'], ['7b9', '13b9'], ['^7#5'], ['o7']],
  },
  // 2.21: whole-half (diminished seventh chords) and half-whole (dominants).
  diminished: {
    degrees: [
      ['1', '2', '♭3', '4', '♭5', '♭6', '6', '7'],
      ['1', '♭2', '♯2', '3', '♯4', '5', '6', '♭7'],
    ],
    key: null,
    modes: ['wholeHalf', 'halfWhole'],
    chords: [['o7'], ['7b9', '13b9', '7#9']],
  },
  // 2.35: whole tones (augmented dominants), six notes, a letter skipped.
  wholeTone: {
    degrees: [['1', '2', '3', '♯4', '♯5', '♭7']],
    key: null,
    modes: ['wholeTone'],
    chords: [['7#5', '9#11']],
  },
  // 2.35: augmented, minor thirds and semitones, six notes; 2.35.1: its inverse, semitones first.
  augmented: {
    degrees: [
      ['1', '♯2', '3', '5', '♯5', '7'],
      ['1', '♭2', '3', '4', '♯5', '6'],
    ],
    key: null,
    modes: ['augmented', 'augmentedInverse'],
    chords: [['^7#5', '^7'], ['+']],
  },
  // 2.35: bebop scales, eight notes: a passing note so that the chord tones fall on the beats.
  bebop: {
    degrees: [
      ['1', '2', '3', '4', '5', '6', '♭7', '7'],
      ['1', '2', '3', '4', '5', '♯5', '6', '7'],
      ['1', '2', '♭3', '3', '4', '5', '6', '♭7'],
      ['1', '2', '♭3', '4', '5', '♯5', '6', '7'],
    ],
    key: 'parent',
    // Mixolydian (major key a fourth up), major, dorian (a tone down), melodic minor (its relative).
    keyDegree: ['4', '1', '♭7', '♭3'],
    modes: ['bebopDominant', 'bebopMajor', 'bebopDorian', 'bebopMelodic'],
    chords: [
      ['7', '9', '13'],
      ['^7', '6'],
      ['-7', '-9'],
      ['-^7', '-6'],
    ],
  },
});

/** Families offered, `'any'`: one of them at random. */
export const SCALE_FAMILIES = Object.freeze([
  'major',
  'melodic',
  'harmonic',
  'harmonicMajor',
  'diminished',
  'wholeTone',
  'augmented',
  'bebop',
  'any',
]);

/** Families drawn by `'any'`. */
const DRAWN_FAMILIES = SCALE_FAMILIES.filter((f) => f !== 'any');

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
 * @property {string} family Family of the scale (a key of {@link FAMILIES}), `'any'` at random (2.20).
 * @property {number} mode Index of the mode in its family (0 to 6), or -1 at random. An index the
 *   family does not have is drawn too.
 * @property {number} tonic Pitch class of the tonic (0 = C), or -1 at random.
 * @property {number} octaves 1, 2 or 3.
 * @property {'up'|'down'|'updown'} dir Up, down, or up and back down.
 * @property {'q'|'8'|'8t'} rhythm Quarter notes, eighth notes, or eighth-note triplets.
 * @property {'low'|'mid'|'high'} height Where the scale sits on the staff.
 * @property {'treble'|'bass'} clef
 * @property {string} tr Instrument (key of {@link module:model.INSTRUMENTS|INSTRUMENTS}).
 * @property {number} seed Number of the draw (1 to 9999), used by what is at random.
 */

/** Default settings. */
export const SCALE_DEFAULTS = Object.freeze({
  family: 'major',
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
    family: pick(SCALE_FAMILIES, r.family, d.family),
    mode: int(r.mode, -1, 6, d.mode),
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
 * A spelled note: letter (0 = C … 6 = B) and accidental.
 * @typedef {Object} SpelledNote
 * @property {number} degree
 * @property {number} acc -1, 0 or 1.
 * @property {number} offset Letters from the tonic, in the octave (0 to 7): where the note sits
 *   on the staff.
 * @property {number} [shift] Letters moved to avoid a double accidental (-1 or 1); absent: none.
 */

/**
 * Spelling of a scale.
 * @typedef {Object} ScaleSpelling
 * @property {Array.<SpelledNote>} notes The notes of one octave (seven or eight), up from the tonic.
 * @property {number} ks Key signature (0 when the scale is written without one).
 */

/**
 * Degrees of a mode (see the module header): `'1'`, `'♭3'`, `'♯4'`…
 * @param {string} family
 * @param {number} mode
 * @returns {Array.<string>}
 */
export function degreeLabels(family, mode) {
  const f = FAMILIES[family];
  if (f.degrees) return f.degrees[mode].slice();
  return f.steps.map((_, k) => {
    const alt = mod(f.steps[(mode + k) % 7] - f.steps[mode], 12) - MAJOR[k];
    // Doubly altered: the 7th of the ultralocrian (♭♭7), of the locrian ♭♭7 (2.35).
    return (alt < 0 ? '♭' : '♯').repeat(Math.abs(alt)) + (k + 1);
  });
}

/**
 * A degree as numbers: `'♭3'` → `{num: 3, alt: -1}`.
 * @param {string} label
 * @returns {{num: number, alt: number}}
 */
function parseDegree(label) {
  const alt = (label.match(/♯/g) || []).length - (label.match(/♭/g) || []).length;
  return { num: parseInt(label.replace(/[♭♯]/g, ''), 10), alt };
}

/**
 * Key signature of a major key from its spelled tonic.
 * @param {SpelledNote} n
 * @returns {number} Sharps (> 0) or flats (< 0), possibly beyond 7.
 */
function majorKeyOf(n) {
  return FIFTHS_OF[n.degree] + 7 * n.acc;
}

/**
 * Spells a mode on a tonic (see the module header).
 * @param {number} tonic Pitch class.
 * @param {string} family Key of {@link FAMILIES}.
 * @param {number} mode Index of the mode.
 * @returns {ScaleSpelling}
 */
export function spellScale(tonic, family, mode) {
  const { key: keyKind, keyDegree } = FAMILIES[family];
  const labels = degreeLabels(family, mode);
  const degrees = labels.map(parseDegree);
  const parent = (7 - mode) % 7; // note of the mode holding the parent's tonic (7-note modes)
  const options = [];
  for (let degree = 0; degree < 7; degree++) {
    const acc = mod(tonic - NATURAL[degree] + 6, 12) - 6;
    if (Math.abs(acc) > 1) continue;
    let moved = 0;
    const notes = degrees.map(({ num, alt }) => {
      const pc = tonic + MAJOR[num - 1] + alt;
      const dg = (degree + num - 1) % 7;
      const a = mod(pc - NATURAL[dg] + 6, 12) - 6;
      if (Math.abs(a) <= 1) return { degree: dg, acc: a, offset: num - 1 };
      // Double accidental: the neighbouring letter (B𝄫 → A, F𝄪 → G).
      moved++;
      const shift = Math.sign(a);
      const near = mod(dg + shift, 7);
      return { degree: near, acc: mod(pc - NATURAL[near] + 6, 12) - 6, offset: num - 1 + shift, shift };
    });
    // Major: the parent major key. Melodic and harmonic minor: the parent minor key, i.e. the
    // major key a minor third above its tonic (the parent's 3rd degree). Bebop: the degree given.
    // Diminished, whole tones, augmented: none.
    const keyNote = keyDegree
      ? notes[labels.indexOf(keyDegree[mode])]
      : keyKind === 'major' || keyKind === 'parent'
        ? notes[parent]
        : keyKind === 'minor'
          ? notes[(parent + 2) % 7]
          : null;
    const key = keyNote ? majorKeyOf(keyNote) : 0;
    // A major mode keeps its key signature: another spelling of the tonic has one of at most six.
    if (keyKind === 'major' && (Math.abs(key) > 6 || keyNote.shift)) continue;
    // No key signature beyond six accidentals, nor from a note moved off its letter.
    const withKey = !!keyNote && Math.abs(key) <= 6 && !keyNote.shift;
    const ks = withKey ? key : 0; // seven accidentals or more: no key signature
    const written = notes.filter((n) => n.acc !== degreeAcc(n.degree, ks)).length;
    options.push({ notes, ks, written, withKey, moved, tonicAcc: Math.abs(acc), sharp: acc > 0 });
  }
  // A natural tonic keeps its name (C altered, not B♯ altered); then the fewest notes moved
  // off their letter, a key signature, the lightest one, the fewest accidentals in the staff,
  // sharps if still equal.
  options.sort(
    (p, q) =>
      p.tonicAcc - q.tonicAcc ||
      p.moved - q.moved ||
      Number(q.withKey) - Number(p.withKey) ||
      Math.abs(p.ks) - Math.abs(q.ks) ||
      p.written - q.written ||
      Number(q.sharp) - Number(p.sharp),
  );
  const best = options[0];
  return { notes: best.notes, ks: best.ks };
}

/**
 * Chords a mode fits, rooted on its tonic, in iReal notation (`'G7alt'`).
 * @param {SpelledNote} tonic Spelled tonic.
 * @param {string} family
 * @param {number} mode
 * @returns {Array.<string>}
 */
export function modeChords(tonic, family, mode) {
  const root = 'CDEFGAB'[tonic.degree] + (tonic.acc < 0 ? 'b' : tonic.acc > 0 ? '#' : '');
  return FAMILIES[family].chords[mode].map((q) => root + q);
}

/**
 * Which of the three note sets a diminished scale uses (2.22).
 *
 * A diminished scale has only three transpositions (Messiaen's second mode
 * of limited transposition): the scales a minor third apart share their
 * notes (C, E♭, F♯ and A whole-half), and a half-whole scale has the notes of
 * the whole-half scale a semitone above (C half-whole = D♭ whole-half).
 * The sets are numbered from C whole-half: set 0 = C°7 + D°7, set 1 =
 * C♯°7 + D♯°7, set 2 = D°7 + E°7.
 *
 * On the circle of fifths, the four tonics of a set form a square.
 * @param {number} tonic Pitch class.
 * @param {number} mode 0 whole-half, 1 half-whole.
 * @returns {number} 0, 1 or 2.
 */
export function diminishedSet(tonic, mode) {
  return mod(tonic + mode, 3);
}

/** Note sets of the symmetric families (2.35.1): how many transpositions they have. */
export const SET_COUNTS = Object.freeze({ diminished: 3, wholeTone: 2, augmented: 4 });

/**
 * Which note set a symmetric scale uses (2.35.1), as {@link diminishedSet}
 * does for the diminished scales:
 *
 * - whole tone: two sets, C (C D E F♯ G♯ B♭) and D♭; the tonics a whole tone
 *   apart share their notes;
 * - augmented: four sets, the tonics a major third apart share their notes
 *   (C, E, G♯); the inverse scale has the notes of the augmented scale a
 *   semitone above (C inverse = D♭ augmented).
 *
 * @param {string} family
 * @param {number} tonic Pitch class.
 * @param {number} mode
 * @returns {?number} From 0, `null` for a family that is not symmetric.
 */
export function noteSet(family, tonic, mode) {
  if (family === 'diminished') return diminishedSet(tonic, mode);
  if (family === 'wholeTone') return mod(tonic, 2);
  if (family === 'augmented') return mod(tonic + mode, 4);
  return null;
}

/**
 * Family, mode and tonic of a scale, those at random drawn from the seed.
 * @param {ScaleSettings} s
 * @returns {{family: string, mode: number, tonic: number}}
 */
export function resolveScale(s) {
  const rnd = mulberry32(s.seed * 104729 + 17);
  const family =
    s.family === 'any' ? DRAWN_FAMILIES[Math.floor(rnd() * DRAWN_FAMILIES.length)] : s.family || 'major';
  const count = FAMILIES[family].modes.length;
  const mode = s.family !== 'any' && s.mode >= 0 && s.mode < count ? s.mode : Math.floor(rnd() * count);
  const tonic = s.tonic >= 0 ? s.tonic : TONICS[Math.floor(rnd() * TONICS.length)];
  return { family, mode, tonic };
}

/**
 * Position of the lowest tonic: the place on the staff asked by `height`
 * among those where the whole scale fits.
 * @param {string} clef
 * @param {number} degree Letter of the tonic.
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
 * then quarters or a half note.
 * @param {number} at Position of the end of the last note in the measure (quarter notes).
 * @param {boolean} triplet The notes are triplet eighths (the beat is completed with triplet rests).
 * @returns {Array.<module:model~StaffItem>}
 */
function fillRests(at, triplet) {
  const out = [];
  let q = at;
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
 * Writes the accidentals a staff needs: on a note whose accidental differs
 * from what the key signature, or an earlier accidental of the measure at the
 * same position, gives (4/4).
 * @param {Array.<module:model~StaffItem>} items Notes and rests, in order (modified).
 * @param {Array.<number>} accs Accidental of each item (`null` for rests).
 * @param {string} clef
 * @param {number} ks
 */
function writeAccidentals(items, accs, clef, ks) {
  let q = 0;
  /** @type {Map.<number, number>} */
  let carry = new Map();
  items.forEach((it, i) => {
    if (!it.r) {
      const current = carry.has(it.s) ? carry.get(it.s) : degreeAcc(degreeOf(clef, it.s), ks);
      if (accs[i] !== current) {
        it.a = accs[i];
        carry.set(it.s, accs[i]);
      }
    }
    q += it.d === 'q' ? 1 : it.tup ? 1 / 3 : 0.5;
    if (q > 4 - EPS) {
      q -= 4;
      carry = new Map();
    }
  });
}

/**
 * A written scale.
 * @typedef {Object} WrittenScale
 * @property {string} family Key of {@link FAMILIES} (drawn if it was at random).
 * @property {number} mode Index of the mode (drawn if it was at random).
 * @property {number} tonic Pitch class of the tonic.
 * @property {number} ks Key signature (0 without one).
 * @property {Array.<SpelledNote>} names The notes of one octave, up from the tonic.
 * @property {Array.<string>} degrees Their degrees (`'1'`, `'♭3'`…).
 * @property {Array.<string>} chords Chords the mode fits (iReal notation).
 * @property {Array.<module:model~StaffItem>} items Notes, then rests to the end of the measure; final barline.
 */

/**
 * Writes a scale.
 * @param {ScaleSettings} s
 * @returns {WrittenScale}
 */
export function writeScale(s) {
  const { family, mode, tonic } = resolveScale(s);
  const { notes, ks } = spellScale(tonic, family, mode);
  const low = lowestTonic(s.clef, notes[0].degree, s.octaves, s.height);
  // Every note of every octave, then the tonic on top: position on the staff and accidental.
  const up = [];
  for (let o = 0; o < s.octaves; o++)
    notes.forEach((n) => up.push({ s: low + 7 * o + n.offset, acc: n.acc }));
  up.push({ s: low + 7 * s.octaves, acc: notes[0].acc });
  const order =
    s.dir === 'up' ? up : s.dir === 'down' ? up.slice().reverse() : [...up, ...up.slice(0, -1).reverse()];
  const triplet = s.rhythm === '8t';
  const d = s.rhythm === 'q' ? 'q' : '8';
  const items = order.map((n) => (triplet ? { d, s: n.s, tup: true } : { d, s: n.s }));
  const accs = order.map((n) => n.acc);
  const len = s.rhythm === 'q' ? 1 : triplet ? 1 / 3 : 0.5;
  items.push(...fillRests((order.length * len) % 4, triplet));
  writeAccidentals(items, accs, s.clef, ks);
  items[items.length - 1].bar = 'final';
  return {
    family,
    mode,
    tonic,
    ks,
    names: notes,
    degrees: degreeLabels(family, mode),
    chords: modeChords(notes[0], family, mode),
    items: normalizeStaff(items, '4/4').items,
  };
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
