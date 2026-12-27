/**
 * @module cadences
 * @description
 * **Catalogue of cadences** (2.31), as taught in a jazz harmony class: eight
 * families, from the ii-V-I to the diminished chords standing for secondary
 * dominants. Each cadence is written in C, measures separated by `/`, two
 * chords between two `/` sharing the measure; it is played and shown in any
 * key ({@link cadenceBars}), each root spelled from its degree.
 *
 * The catalogue is used three ways: its card (listen, loop through the
 * twelve keys), the quiz "which cadence?" ({@link module:ui/ear|ui/ear}) and
 * the chart dictation ({@link module:ear-grid|ear-grid}, level 6).
 */

import { CHORD_RE, chordInfo, spellDegree } from './chords.js';
import { pickWeighted } from './ear.js';

/**
 * A cadence.
 * @typedef {Object} Cadence
 * @property {string} id Key (also of the translations: `cad.items.<id>`).
 * @property {string} family Id of its family.
 * @property {string} chart In C, iReal notation, measures separated by `/`.
 * @property {Array.<string>} [cf] Tunes to listen to: titles, or `#key` for a text of `cad.examples`.
 */

/**
 * A family of cadences.
 * @typedef {Object} CadenceFamily
 * @property {string} id
 * @property {string} roman Number in the catalogue.
 */

/** @type {ReadonlyArray.<CadenceFamily>} */
export const FAMILIES = Object.freeze(
  [
    ['iiVI', 'I'],
    ['anatole', 'II'],
    ['ladybird', 'III'],
    ['plagal', 'IV'],
    ['coltrane', 'V'],
    ['cliche', 'VI'],
    ['modal', 'VII'],
    ['dim', 'VIII'],
  ].map(([id, roman]) => Object.freeze({ id, roman })),
);

/** @type {ReadonlyArray.<Cadence>} */
export const CADENCES = Object.freeze(
  [
    ['major', 'iiVI', 'D-7 / G7 / C^7'],
    ['minor', 'iiVI', 'Dh7 / G7alt / C-7'],
    ['mixed', 'iiVI', 'Dh7 / G7alt / C^7'],
    ['anatole', 'anatole', 'C^7 / A-7 / D-7 / G7 / E-7 / A-7 / D-7 / G7'],
    ['secDom', 'anatole', 'C^7 / A7 / D7 / G7 / E7 / A7 / D7 / G7', ['#rhythmBridge', 'Sweet Georgia Brown']],
    ['chromDom', 'anatole', 'C^7 / Eb7 / Ab7 / Db7 / Bb7 / Eb7 / Ab7 / Db7'],
    ['bothDom', 'anatole', 'C^7 / Eb7 / D7 / G7 / E7 / A7 / Ab7 / G7'],
    ['relII', 'anatole', 'C^7 / Eh7 A7 / D7 / Dh7 G7 / C^7'],
    ['relIIb', 'anatole', 'C^7 / Eb-7 Ab7 / D-7 G7 / C^7'],
    ['ladybird', 'ladybird', 'C^7 / Eb^7 / Ab^7 / Db^7 / C^7', ['Lady Bird', '#bebopAnatole']],
    ['ivm6', 'plagal', 'C^7 / F-6 / C^7', ['All of You']],
    ['bVII7', 'plagal', 'C^7 / Bb7 / C^7'],
    ['ivbVII', 'plagal', 'C^7 / F-7 Bb7 / C^7'],
    ['iiø', 'plagal', 'C^7 / Dh7 / C^7'],
    ['bVI', 'plagal', 'C^7 / Ab^7 / C^7'],
    ['coltrane', 'coltrane', 'D-7 Eb7 / Ab^7 B7 / E^7 G7 / C^7'],
    ['clicheMaj7', 'cliche', 'C- / C-^7 / C-7 / C-6', ['My Funny Valentine']],
    ['clicheS5', 'cliche', 'C- / C-#5 / C-6 / C-7', ['Charade', 'Israel']],
    ['mixolydian', 'modal', 'D-7 Bb7 / C^7'],
    ['phrygian', 'modal', 'Db^7 / C^7', ['#neapolitan']],
    ['dorian', 'modal', 'Ah7 G-7 / C^7'],
    ['dimPassing', 'dim', 'C^7 C#o7 / D-7 D#o7 / E-7 A7 / D-7 G7 / C^7'],
  ].map(([id, family, chart, cf]) =>
    Object.freeze({ id, family, chart, ...(cf ? { cf: Object.freeze(cf) } : {}) }),
  ),
);

/** Keys, by pitch class of the tonic: their spelling. */
export const KEYS12 = Object.freeze(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']);

/** Ways of chaining the keys in a loop. */
export const CHAINS = Object.freeze(['none', 'fourths', 'chromatic', 'random']);

const byId = Object.fromEntries(CADENCES.map((c) => [c.id, c]));

/**
 * A cadence by its id.
 * @param {string} id
 * @returns {?Cadence}
 */
export function cadenceOf(id) {
  return byId[id] || null;
}

/**
 * Cadences of a family.
 * @param {string} family
 * @returns {Array.<Cadence>}
 */
export function familyCadences(family) {
  return CADENCES.filter((c) => c.family === family);
}

/**
 * Reads a chart: measures separated by `/`, chords by spaces.
 * @param {string} chart
 * @returns {Array.<Array.<string>>}
 */
export function parseChart(chart) {
  return chart.split('/').map((m) => m.trim().split(/\s+/).filter(Boolean));
}

/**
 * Measures of a cadence in a key.
 * @example
 * cadenceBars(cadenceOf('major'), 'Bb') // [['C-7'], ['F7'], ['Bb^7']]
 * @param {Cadence} c
 * @param {string} key One of {@link KEYS12}.
 * @returns {Array.<Array.<string>>}
 */
export function cadenceBars(c, key) {
  return parseChart(c.chart).map((bar) =>
    bar.map((sym) => {
      const q = CHORD_RE.exec(sym)[3];
      return spellDegree(chordInfo(sym).root, key, q.startsWith('o')) + q;
    }),
  );
}

/**
 * Key after another one in a loop: down a fifth (the order of practice in
 * jazz: C F B♭…), up a half step, or another one at random.
 * @param {string} key
 * @param {'none'|'fourths'|'chromatic'|'random'} chain
 * @param {function(): number} [rnd=Math.random]
 * @returns {string}
 */
export function nextKey(key, chain, rnd = Math.random) {
  const i = KEYS12.indexOf(key);
  if (chain === 'fourths') return KEYS12[(i + 5) % 12];
  if (chain === 'chromatic') return KEYS12[(i + 1) % 12];
  if (chain === 'random') return KEYS12[(i + 1 + Math.floor(rnd() * 11)) % 12];
  return key;
}

/**
 * Settings of a cadence card.
 * @typedef {Object} CadenceSettings
 * @property {string} key
 * @property {'none'|'fourths'|'chromatic'|'random'} chain
 * @property {number} tempo
 * @property {boolean} analysis Show the analysis.
 */

export const CADENCE_DEFAULTS = Object.freeze({ key: 'C', chain: 'none', tempo: 100, analysis: false });

/**
 * Validates the settings of the cards.
 * @param {*} r
 * @returns {CadenceSettings}
 */
export function sanitizeCadenceSettings(r) {
  const o = r && typeof r === 'object' ? r : {};
  return {
    key: KEYS12.includes(o.key) ? o.key : CADENCE_DEFAULTS.key,
    chain: CHAINS.includes(o.chain) ? o.chain : CADENCE_DEFAULTS.chain,
    tempo: Number.isInteger(o.tempo) ? Math.max(40, Math.min(240, o.tempo)) : CADENCE_DEFAULTS.tempo,
    analysis: o.analysis === true,
  };
}

/**
 * Settings of the quiz "which cadence?".
 * @typedef {Object} CadenceQuizSettings
 * @property {Array.<string>} set Cadences asked (ids), at least two.
 * @property {boolean} fixed Always in C.
 * @property {number} series
 * @property {number} tempo
 */

export const CADENCE_QUIZ_DEFAULTS = Object.freeze({
  set: ['major', 'minor', 'mixed'],
  fixed: true,
  series: 10,
  tempo: 100,
});

/**
 * Validates the settings of the quiz.
 * @param {*} r
 * @returns {CadenceQuizSettings}
 */
export function sanitizeCadenceQuiz(r) {
  const o = r && typeof r === 'object' ? r : {};
  const set = Array.isArray(o.set) ? CADENCES.map((c) => c.id).filter((id) => o.set.includes(id)) : [];
  return {
    set: set.length >= 2 ? set : CADENCE_QUIZ_DEFAULTS.set.slice(),
    fixed: typeof o.fixed === 'boolean' ? o.fixed : CADENCE_QUIZ_DEFAULTS.fixed,
    series: [10, 20, 0].includes(o.series) ? o.series : CADENCE_QUIZ_DEFAULTS.series,
    tempo: CADENCE_QUIZ_DEFAULTS.tempo,
  };
}

/**
 * A question of the quiz.
 * @typedef {Object} CadenceQuestion
 * @property {string} answer Cadence id.
 * @property {string} key
 * @property {Array.<Array.<string>>} bars Chords played.
 * @property {number} tempo
 */

/**
 * Draws a question: a cadence (the ones often missed more likely), in C or
 * in any key.
 * @param {CadenceQuizSettings} s
 * @param {module:ear~EarStats} stats
 * @param {function(): number} rnd
 * @param {?string} [last]
 * @returns {CadenceQuestion}
 */
export function nextCadenceQuestion(s, stats, rnd, last = null) {
  const id = pickWeighted(s.set, stats, rnd, last);
  const key = s.fixed ? 'C' : KEYS12[Math.floor(rnd() * 12)];
  return { answer: id, key, bars: cadenceBars(byId[id], key), tempo: s.tempo };
}
