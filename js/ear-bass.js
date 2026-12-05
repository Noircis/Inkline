/**
 * @module ear-bass
 * @description
 * **Fixed bass** (2.32), in the Ear section: one bass note, chords of one
 * quality above it, and the question is where the root is. With C in the
 * bass and major seventh chords:
 *
 * | C is the | Chord  | Arpeggio from the bass |
 * |----------|--------|------------------------|
 * | root     | CΔ7    | C E G B                |
 * | third    | A♭Δ7/C | C E♭ G A♭              |
 * | fifth    | FΔ7/C  | C E F A                |
 * | seventh  | D♭Δ7/C | C D♭ F A♭              |
 *
 * The arpeggio is sung from the bass (2.32.3): every chord of a series starts
 * on the same note, the inversion is what changes.
 *
 * Three modes, from the easiest:
 * - **imitate**: a series ({@link seriesOf}), the app plays each chord and
 *   its arpeggio, you sing it back;
 * - **sing**: the same series, with only the bass; you sing the arpeggio of
 *   each chord in turn (the chord on demand, as a help);
 * - **recognize**: a quiz, the role of the bass or the chord.
 *
 * ## Series (2.32.1)
 *
 * A series is every chord of one quality over one bass, in the order of the
 * chord tones in the bass: CΔ7, A♭Δ7/C, FΔ7/C, D♭Δ7/C. The chords of a
 * level make one series each.
 *
 * ## Path
 *
 * Seven {@link LEVELS} go from the major triad, the bass as root or fifth, to
 * six seventh chords mixed. "Free" (level 0) lets you choose the qualities
 * and the roles of the bass.
 *
 * ## Qualities left out
 *
 * Only {@link BASS_QUALITIES}, where no two chords sound the same over the
 * same bass: a diminished seventh or an augmented triad is the same chord on
 * each of its notes (A°7/C = C°7), C6 is A−7/C, Csus2 is Fsus4/C, and the
 * colors would need roles beyond the seventh.
 *
 * ## Voicing
 *
 * The bass is low (C3 when fixed); the chord is the inversion that starts on
 * the bass note, an octave higher (C4), in close position, so the arpeggio is
 * in the range of a voice.
 */

import { pickWeighted } from './ear.js';
import { qualityOf } from './ear-chords.js';
import { transposeName } from './chords.js';
import { noteName } from './pitch.js';

/** Qualities of the module, in the order of the settings. */
export const BASS_QUALITIES = Object.freeze([
  'maj',
  'min',
  'dim',
  'sus4',
  'maj7',
  'min7',
  'dom7',
  'hdim7',
  'minMaj7',
  'sus7',
]);

/**
 * Roles of the bass in the chord: root, third (the fourth of a sus chord), fifth, seventh. Also the
 * keys of the results.
 */
export const ROLES = Object.freeze(['R', '3', '4', '5', '7']);

/** Chord tones that may be in the bass (index in the chord): root, third, fifth, seventh. */
export const POSITIONS = Object.freeze([0, 1, 2, 3]);

/** Modes, from the easiest. */
export const BASS_MODES = Object.freeze(['imitate', 'sing', 'recognize']);

/** Answers of the quiz: role of the bass, or root of the chord. */
export const BASS_ANSWERS = Object.freeze(['pos', 'chord']);

/** Lengths of a series (0: endless). */
export const BASS_SERIES = Object.freeze([10, 20, 0]);

/** Bass when fixed: C3. Random: G2 to F♯3. */
export const FIXED_BASS = 48;
const BASS_LOW = 43;

/**
 * A level of the path.
 * @typedef {Object} BassLevel
 * @property {number} id 1 to 7.
 * @property {Array.<string>} set Qualities.
 * @property {Array.<number>} pos Chord tones in the bass.
 */

/** @type {ReadonlyArray.<BassLevel>} */
export const LEVELS = Object.freeze(
  [
    [['maj'], [0, 2]],
    [
      ['maj', 'min'],
      [0, 1, 2],
    ],
    [['maj7'], POSITIONS],
    [['min7'], POSITIONS],
    [['dom7'], POSITIONS],
    [['maj7', 'min7', 'dom7'], POSITIONS],
    [['maj7', 'min7', 'dom7', 'hdim7', 'minMaj7', 'sus7'], POSITIONS],
  ].map(([set, pos], i) => Object.freeze({ id: i + 1, set: Object.freeze(set), pos: Object.freeze(pos) })),
);

/**
 * Settings of the module.
 * @typedef {Object} BassSettings
 * @property {number} level 1 to 7, or 0 for free.
 * @property {'imitate'|'sing'|'recognize'} mode
 * @property {boolean} fixed Bass always C.
 * @property {'pos'|'chord'} answer
 * @property {boolean} mic Listen to the voice (imitate and sing).
 * @property {number} series Questions in a series, 0 for endless.
 * @property {Array.<string>} set Qualities of the free level, one at least.
 * @property {Array.<number>} pos Positions of the free level, two at least.
 */

/** Defaults: level 1, sing, on C, with the microphone. */
export const BASS_DEFAULTS = Object.freeze({
  level: 1,
  mode: 'sing',
  fixed: true,
  answer: 'pos',
  mic: true,
  series: 10,
  set: ['maj7', 'min7', 'dom7'],
  pos: [0, 1, 2, 3],
});

/**
 * Validates the settings.
 * @param {*} r
 * @returns {BassSettings}
 */
export function sanitizeBass(r) {
  const o = r && typeof r === 'object' ? r : {};
  const d = BASS_DEFAULTS;
  const set = Array.isArray(o.set) ? BASS_QUALITIES.filter((q) => o.set.includes(q)) : [];
  const pos = Array.isArray(o.pos) ? POSITIONS.filter((p) => o.pos.includes(p)) : [];
  const pick = (v, list, def) => (list.includes(v) ? v : def);
  return {
    level: pick(o.level, [0, ...LEVELS.map((l) => l.id)], d.level),
    mode: pick(o.mode, BASS_MODES, d.mode),
    fixed: typeof o.fixed === 'boolean' ? o.fixed : d.fixed,
    answer: pick(o.answer, BASS_ANSWERS, d.answer),
    mic: typeof o.mic === 'boolean' ? o.mic : d.mic,
    series: pick(o.series, BASS_SERIES, d.series),
    set: set.length ? set : d.set.slice(),
    pos: pos.length >= 2 ? pos : d.pos.slice(),
  };
}

/**
 * Best scores (%), by mode then level (sing and recognize, levels 1 to 7).
 * @typedef {Object.<string, Object.<string, number>>} BassBest
 */

/**
 * Validates the best scores.
 * @param {*} r
 * @returns {BassBest}
 */
export function sanitizeBassBest(r) {
  const o = r && typeof r === 'object' ? r : {};
  const out = {};
  ['sing', 'recognize'].forEach((mode) => {
    const m = o[mode] && typeof o[mode] === 'object' ? o[mode] : {};
    LEVELS.forEach((l) => {
      const v = m[l.id];
      if (Number.isInteger(v) && v >= 0 && v <= 100) (out[mode] ||= {})[l.id] = v;
    });
  });
  return out;
}

/**
 * Records the score of a finished series, if it is the best one.
 * @param {BassBest} best Not modified.
 * @param {BassSettings} s
 * @param {number} right
 * @param {number} asked
 * @returns {BassBest}
 */
export function recordBest(best, s, right, asked) {
  if (s.mode === 'imitate' || !s.level || !asked) return best;
  const pct = Math.round((100 * right) / asked);
  const cur = (best[s.mode] || {})[s.level];
  if (cur != null && cur >= pct) return best;
  return { ...best, [s.mode]: { ...best[s.mode], [s.level]: pct } };
}

/**
 * Qualities and positions asked.
 * @param {BassSettings} s
 * @returns {{set: Array.<string>, pos: Array.<number>}}
 */
export function planOf(s) {
  const l = LEVELS.find((x) => x.id === s.level);
  return l ? { set: l.set.slice(), pos: l.pos.slice() } : { set: s.set.slice(), pos: s.pos.slice() };
}

/**
 * Role of a chord tone, from its interval above the root.
 * @param {number} semis
 * @returns {string} One of {@link ROLES}.
 */
export function roleOf(semis) {
  const x = semis % 12;
  if (x === 0) return 'R';
  if (x === 3 || x === 4) return '3';
  if (x === 5) return '4';
  if (x >= 6 && x <= 8) return '5';
  return '7';
}

/** Letters between the root and a chord tone of each role. */
const ROLE_STEPS = { R: 0, 3: 2, 4: 3, 5: 4, 7: 6 };

/**
 * The pairs (quality, position) of a plan: a triad has no seventh.
 * @param {{set: Array.<string>, pos: Array.<number>}} plan
 * @returns {Array.<{id: string, idx: number, role: string}>}
 */
export function pairsOf(plan) {
  return plan.set.flatMap((id) => {
    const q = qualityOf(id);
    return plan.pos.filter((i) => i < q.tones.length).map((idx) => ({ id, idx, role: roleOf(q.tones[idx]) }));
  });
}

/**
 * Roles of the bass that may be asked, in the order of {@link ROLES}.
 * @param {BassSettings} s
 * @returns {Array.<string>}
 */
export function rolesOf(s) {
  const asked = new Set(pairsOf(planOf(s)).map((p) => p.role));
  return ROLES.filter((r) => asked.has(r));
}

/** Names of the root buttons, by pitch class. */
export const ROOT_NAMES = Object.freeze(['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);

/** Ways of writing each pitch class in the bass, the usual one first. */
const BASS_SPELLINGS = [
  ['C'],
  ['Db', 'C#'],
  ['D'],
  ['Eb', 'D#'],
  ['E'],
  ['F'],
  ['F#', 'Gb'],
  ['G'],
  ['Ab', 'G#'],
  ['A'],
  ['Bb', 'A#'],
  ['B'],
];

/**
 * A question.
 * @typedef {Object} BassQuestion
 * @property {string} id Quality.
 * @property {number} idx Chord tone in the bass (0: root position).
 * @property {string} role Role of the bass (the answer by position).
 * @property {number} bass MIDI note of the bass.
 * @property {string} bassName As `C`, `Eb`.
 * @property {number} rootPc Pitch class of the root (the answer by chord).
 * @property {string} rootName Spelled from the bass (`Ab` under a C as third).
 * @property {Array.<number>} notes MIDI notes of the chord, from the bass note
 *   an octave up, rising (the arpeggio to sing).
 * @property {Array.<string>} names Names of these notes, in the same order.
 * @property {string} symbol Chord symbol (`AbMaj7/C`).
 */

/**
 * Draws a question: a role (the ones often missed more likely), then a
 * chord with the bass in that role.
 * @param {BassSettings} s
 * @param {module:ear~EarStats} stats
 * @param {function(): number} rnd Random numbers in [0, 1).
 * @param {?string} [last] Role of the previous question: not asked twice
 *   in a row when there are three roles or more.
 * @returns {BassQuestion}
 */
export function nextBassQuestion(s, stats, rnd, last = null) {
  const pairs = pairsOf(planOf(s));
  const roles = ROLES.filter((r) => pairs.some((p) => p.role === r));
  const role = pickWeighted(roles, stats, rnd, roles.length > 2 ? last : null);
  const options = pairs.filter((p) => p.role === role);
  const pair = options[Math.floor(rnd() * options.length)];
  const bass = s.fixed ? FIXED_BASS : BASS_LOW + Math.floor(rnd() * 12);
  return bassQuestion(pair.id, pair.idx, bass);
}

/**
 * The question of a quality with a chord tone over a bass.
 * @param {string} id Quality.
 * @param {number} idx Chord tone in the bass.
 * @param {number} bass MIDI note.
 * @returns {BassQuestion}
 */
export function bassQuestion(id, idx, bass) {
  const q = qualityOf(id);
  const tone = q.tones[idx];
  const { bassName, rootName, names } = spell(q, idx, bass % 12);
  const rootPc = (((bass - tone) % 12) + 12) % 12;
  // The inversion from the bass note: the chord tones from idx on, then the
  // lower ones an octave up, from the bass an octave higher.
  const order = [...q.tones.keys()].slice(idx).concat([...q.tones.keys()].slice(0, idx));
  const notes = order.map((i) => bass + 12 + q.tones[i] - tone + (i < idx ? 12 : 0));
  return {
    id,
    idx,
    role: roleOf(tone),
    bass,
    bassName,
    rootPc,
    rootName,
    notes,
    names: order.map((i) => names[i]),
    symbol: rootName + SYMBOLS[id] + (idx ? '/' + bassName : ''),
  };
}

/**
 * Spells the chord from its bass: the root a third, fifth or seventh below
 * the bass, then the chord tones from the root. A black key in the bass is
 * written as a flat or a sharp, whichever is the same name in the chord and
 * needs the fewest accidentals (C♯ under A, D♭ under B♭−).
 * @param {module:ear-chords~Quality} q
 * @param {number} idx Chord tone in the bass.
 * @param {number} pc Pitch class of the bass.
 * @returns {{bassName: string, rootName: string, names: Array.<string>}}
 */
function spell(q, idx, pc) {
  const tone = q.tones[idx];
  const ways = BASS_SPELLINGS[pc].map((bassName) => {
    const rootName = transposeName(bassName, -ROLE_STEPS[roleOf(tone)], -tone);
    const names = q.tones.map((x) => transposeName(rootName, ROLE_STEPS[roleOf(x)], x));
    const accidentals = names.join('').length - names.length;
    return { bassName, rootName, names, cost: accidentals + (names[idx] === bassName ? 0 : 100) };
  });
  return ways.reduce((a, b) => (b.cost < a.cost ? b : a));
}

/** Chord symbols, as written in a chart (`chords.chordHtml` formats them). */
const SYMBOLS = {
  maj: '',
  min: 'm',
  dim: 'dim',
  sus4: 'sus4',
  maj7: 'Maj7',
  min7: 'm7',
  dom7: '7',
  hdim7: 'm7b5',
  minMaj7: 'mMaj7',
  sus7: '7sus4',
};

/**
 * A series: the chords of one quality over one bass.
 * @typedef {Object} BassSeries
 * @property {string} id Quality.
 * @property {number} bass MIDI note.
 * @property {Array.<BassQuestion>} chords In the order of the chord tones in the bass.
 */

/**
 * The series of a quality over a bass: one chord per position asked, in
 * order (root, third, fifth, seventh).
 * @param {string} id
 * @param {Array.<number>} pos Positions asked.
 * @param {number} bass
 * @returns {BassSeries}
 */
export function seriesOf(id, pos, bass) {
  const n = qualityOf(id).tones.length;
  const chords = POSITIONS.filter((i) => i < n && pos.includes(i)).map((i) => bassQuestion(id, i, bass));
  return { id, bass, chords };
}

/**
 * The series of a session: one per quality of the level, each on C or on
 * its own random bass.
 * @param {BassSettings} s
 * @param {function(): number} rnd
 * @returns {Array.<BassSeries>} Series without chords are left out.
 */
export function sessionSeries(s, rnd) {
  const plan = planOf(s);
  return plan.set
    .map((id) => seriesOf(id, plan.pos, s.fixed ? FIXED_BASS : BASS_LOW + Math.floor(rnd() * 12)))
    .filter((x) => x.chords.length);
}

/**
 * The chord symbol, its root hidden: `?` in root position, `?/C` over C.
 * @param {BassQuestion} q
 * @returns {string}
 */
export function maskedSymbol(q) {
  return q.idx ? '?/' + q.bassName : '?';
}

/**
 * Whether an answer is right.
 * @param {BassQuestion} q
 * @param {string} given A role, or a pitch class (as text) for the answer by chord.
 * @param {'pos'|'chord'} answer
 * @returns {boolean}
 */
export function isRight(q, given, answer) {
  return answer === 'chord' ? Number(given) === q.rootPc : given === q.role;
}

/**
 * Name of a note in the interface language: `Ab` → `La♭` in French.
 * @param {string} name Letter and accidental (`b`, `#`).
 * @returns {string}
 */
export function localName(name) {
  const acc = name.slice(1).replace(/b/g, '♭').replace(/#/g, '♯');
  return noteName('CDEFGAB'.indexOf(name[0])) + acc;
}

/**
 * A sound event, as {@link module:audio.playPiano|playPiano} plays it.
 * @typedef {{at: number, midi: Array.<number>, dur: number}} PianoEvent
 */

/** Seconds between two notes of an arpeggio. */
const STEP = 0.45;

/**
 * The bass and the chord together.
 * @param {BassQuestion} q
 * @returns {Array.<PianoEvent>}
 */
export function chordEvents(q) {
  return [{ at: 0, midi: [q.bass, ...q.notes], dur: 2 }];
}

/**
 * The bass held, the arpeggio from the bass note above it.
 * @param {BassQuestion} q
 * @param {number} [from=0] Start (s).
 * @returns {Array.<PianoEvent>}
 */
export function arpEvents(q, from = 0) {
  const n = q.notes.length;
  return [
    { at: from, midi: [q.bass], dur: STEP * n + 1.4 },
    ...q.notes.map((m, i) => ({ at: from + 0.3 + i * STEP, midi: [m], dur: STEP * (n - i) + 0.8 })),
  ];
}

/**
 * The chord, then its arpeggio (imitate).
 * @param {BassQuestion} q
 * @returns {Array.<PianoEvent>}
 */
export function demoEvents(q) {
  return [...chordEvents(q), ...arpEvents(q, 2.3)];
}

/**
 * The bass alone.
 * @param {{bass: number}} q A question or a series.
 * @returns {Array.<PianoEvent>}
 */
export function bassEvents(q) {
  return [{ at: 0, midi: [q.bass], dur: 2 }];
}

/**
 * Every arpeggio of a series, one after the other over the bass.
 * @param {BassSeries} sr
 * @returns {Array.<PianoEvent>}
 */
export function seriesEvents(sr) {
  let at = 0;
  return sr.chords.flatMap((q) => {
    const ev = arpEvents(q, at);
    at += q.notes.length * STEP + 1;
    return ev;
  });
}

/**
 * The root alone, above the bass (hint of the quiz).
 * @param {BassQuestion} q
 * @returns {Array.<PianoEvent>}
 */
export function rootEvents(q) {
  return [{ at: 0, midi: [q.notes.find((m) => m % 12 === q.rootPc)], dur: 1.5 }];
}
