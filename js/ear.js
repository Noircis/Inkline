/**
 * @module ear
 * @description
 * **Ear training** (2.28): the intervals, and what every module shares: the
 * adaptive draw ({@link pickWeighted}) and the results ({@link EarStats}).
 * Chords are in {@link module:ear-chords|ear-chords}. No sound nor screen
 * here.
 *
 * ## Intervals
 *
 * An interval is a number of semitones, 1 (minor second) to 21 (major
 * thirteenth): 1 to 12 inside the octave, 13 to 21 the compound ones (9ths,
 * 10ths, 11ths, 12th, 13ths). It is played going up, going down, or both
 * notes together (harmonic); "mixed" draws one of the three each time.
 *
 * ## Questions
 *
 * The first note is C4 ("fixed start") or any note that keeps both notes
 * between {@link LOW} and {@link HIGH}. The draw is **adaptive**: an interval
 * often missed comes back more often ({@link weightOf}), one well known less
 * often, never never.
 *
 * ## Results
 *
 * For each interval, the answers given and the right ones
 * ({@link EarStats}), kept between sessions: the settings screen shows them,
 * the draw uses them.
 */

/** Intervals inside the octave (semitones). */
export const SIMPLE = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

/** Compound intervals: 9ths, 10ths, 11ths, 12th, 13ths (semitones). */
export const COMPOUND = Object.freeze([13, 14, 15, 16, 17, 18, 19, 20, 21]);

/** Every interval offered. */
export const INTERVALS = Object.freeze([...SIMPLE, ...COMPOUND]);

/** Ways of playing an interval. */
export const PLAYS = Object.freeze(['up', 'down', 'harm', 'mix']);

/** Lengths of a series (0: endless). */
export const SERIES = Object.freeze([10, 20, 0]);

/** Lowest and highest notes played (MIDI): C3 to C6. */
export const LOW = 48;
export const HIGH = 84;

/** Fixed start: C4. */
export const FIXED_START = 60;

/**
 * Settings of the intervals.
 * @typedef {Object} EarSettings
 * @property {Array.<number>} set Intervals asked (semitones), at least two.
 * @property {'up'|'down'|'harm'|'mix'} play
 * @property {boolean} fixed First note always C4.
 * @property {number} series Questions in a series, 0 for endless.
 */

/** Defaults: inside the octave, going up, from C4, 10 questions. */
export const EAR_DEFAULTS = Object.freeze({
  set: SIMPLE.slice(),
  play: 'up',
  fixed: true,
  series: 10,
});

/**
 * Results by interval: `{asked, right}`.
 * @typedef {Object.<string, {asked: number, right: number}>} EarStats
 */

/**
 * Validates the settings.
 * @param {*} r
 * @returns {EarSettings}
 */
export function sanitizeEar(r) {
  const o = r && typeof r === 'object' ? r : {};
  const set = Array.isArray(o.set) ? INTERVALS.filter((n) => o.set.includes(n)) : [];
  return {
    set: set.length >= 2 ? set : EAR_DEFAULTS.set.slice(),
    play: PLAYS.includes(o.play) ? o.play : EAR_DEFAULTS.play,
    fixed: typeof o.fixed === 'boolean' ? o.fixed : EAR_DEFAULTS.fixed,
    series: SERIES.includes(o.series) ? o.series : EAR_DEFAULTS.series,
  };
}

/**
 * Validates the results.
 * @param {*} r
 * @param {Array.<(number|string)>} [keys=INTERVALS] Items of the module (intervals, chord qualities).
 * @returns {EarStats}
 */
export function sanitizeEarStats(r, keys = INTERVALS) {
  const out = {};
  if (!r || typeof r !== 'object') return out;
  keys.forEach((n) => {
    const x = r[n];
    if (!x || typeof x !== 'object') return;
    const asked = Number.isInteger(x.asked) && x.asked > 0 ? Math.min(x.asked, 1e6) : 0;
    const right = Number.isInteger(x.right) && x.right >= 0 ? Math.min(x.right, asked) : 0;
    if (asked) out[n] = { asked, right };
  });
  return out;
}

/**
 * Keys of the names of an interval in the translations: short (`ear.short.4`,
 * on the buttons: `3M`) and full (`ear.names.4`: major third).
 * @param {number} semis
 * @returns {{short: string, full: string}}
 */
export function nameKeys(semis) {
  return { short: 'ear.short.' + semis, full: 'ear.names.' + semis };
}

/**
 * Weight of an item in the draw: 1 when never asked, then from 0.5 (all
 * right) to 3 (all wrong); recent answers count as much as old ones.
 * @param {EarStats} stats
 * @param {(number|string)} item
 * @returns {number}
 */
export function weightOf(stats, item) {
  const s = stats[item];
  if (!s || !s.asked) return 1;
  const miss = 1 - s.right / s.asked;
  return 0.5 + 2.5 * miss;
}

/**
 * Draws an item, the ones often missed more likely ({@link weightOf}); the
 * previous one is left out when there is a choice.
 * @template T
 * @param {Array.<T>} set Items asked.
 * @param {EarStats} stats
 * @param {function(): number} rnd Random numbers in [0, 1).
 * @param {?T} [last]
 * @returns {T}
 */
export function pickWeighted(set, stats, rnd, last = null) {
  const pool = set.length > 1 && last != null ? set.filter((n) => n !== last) : set;
  const weights = pool.map((n) => weightOf(stats, n));
  let x = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    x -= weights[i];
    if (x < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * A question.
 * @typedef {Object} EarQuestion
 * @property {number} semis The interval.
 * @property {number} answer The right answer (the interval), as in every module.
 * @property {'up'|'down'|'harm'} play How it is played.
 * @property {number} first First note heard (MIDI); for a harmonic one, the low note.
 * @property {number} second Second note (MIDI).
 */

/**
 * Draws a question.
 * @param {EarSettings} s
 * @param {EarStats} stats
 * @param {function(): number} rnd Random numbers in [0, 1).
 * @param {?number} [last] Interval of the previous question: not asked twice
 *   in a row (when there is a choice).
 * @returns {EarQuestion}
 */
export function nextQuestion(s, stats, rnd, last = null) {
  const semis = pickWeighted(s.set, stats, rnd, last);
  const play =
    s.play === 'mix'
      ? /** @type {Array.<'up'|'down'|'harm'>} */ (['up', 'down', 'harm'])[Math.floor(rnd() * 3)]
      : s.play;
  const down = play === 'down';
  let first;
  if (s.fixed) first = FIXED_START;
  else {
    // Both notes between LOW and HIGH.
    const lo = down ? LOW + semis : LOW;
    const hi = down ? HIGH : HIGH - semis;
    first = lo + Math.floor(rnd() * (hi - lo + 1));
  }
  return { semis, answer: semis, play, first, second: down ? first - semis : first + semis };
}

/**
 * Notes to play for a question: start time (s), notes, duration (s).
 * @param {EarQuestion} q
 * @returns {Array.<{at: number, midi: Array.<number>, dur: number}>}
 */
export function questionNotes(q) {
  if (q.play === 'harm') return [{ at: 0, midi: [q.first, q.second], dur: 1.6 }];
  return [
    { at: 0, midi: [q.first], dur: 0.9 },
    { at: 0.85, midi: [q.second], dur: 1.2 },
  ];
}

/**
 * Records an answer.
 * @param {EarStats} stats Not modified.
 * @param {(number|string)} item Item asked (interval, chord quality).
 * @param {boolean} ok
 * @returns {EarStats}
 */
export function recordAnswer(stats, item, ok) {
  const s = stats[item] || { asked: 0, right: 0 };
  return { ...stats, [item]: { asked: s.asked + 1, right: s.right + (ok ? 1 : 0) } };
}

/**
 * Success rate of an item, in percent, or `null` when never asked.
 * @param {EarStats} stats
 * @param {(number|string)} item
 * @returns {?number}
 */
export function successOf(stats, item) {
  const s = stats[item];
  return s && s.asked ? Math.round((100 * s.right) / s.asked) : null;
}
