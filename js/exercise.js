/**
 * @module exercise
 * @description
 * **Random rhythm exercises** (2.8). Pure functions.
 *
 * An exercise is a series of measures drawn at random from settings
 * ({@link ExerciseSettings}): number of measures, number of notes per measure
 * (a range), allowed positions for the first note. Each measure is then
 * written with the same rules as Placements
 * ({@link module:placements.placementItems|placementItems}).
 *
 * The randomness is **reproducible**: an exercise is entirely determined by
 * its settings and a number (the *seed*). The same number gives the same
 * exercise back, so it can be found again or shared ("do number 4821").
 *
 * ## Drawing a measure
 *
 * 1. number of notes `n` at random between min and max;
 * 2. first note `p` among the allowed positions, keeping enough room after it
 *    for the `n − 1` others (`p ≤ positions − n`). If no allowed position
 *    leaves enough room, `n` is reduced;
 * 3. the `n − 1` other notes at random after `p`;
 * 4. never the same measure twice in an exercise (2.8.1): the draw is made
 *    among the measures not drawn yet.
 *
 * Since 2.36 the measures are not listed (sixteenths give up to 2^20 of
 * them): they are counted and computed by rank, with the same draws as
 * before for the same number.
 */

import { slotsOf, binom, unrank } from './placements.js';

/**
 * Exercise settings.
 * @typedef {Object} ExerciseSettings
 * @property {module:placements~Meter} meter
 * @property {number} measures Number of measures (1, 2 or 4).
 * @property {number} min Notes per measure, at least.
 * @property {number} max Notes per measure, at most.
 * @property {Array.<number>} starts Allowed positions for the first note of
 *   each measure (empty: all).
 * @property {string} [sub] Subdivision (2.36): `'8'` (default), `'16'` or `'3'`.
 * @property {number} seed Exercise number.
 */

/**
 * *mulberry32* pseudo-random generator: fast, 32-bit, and above all
 * deterministic (same seed, same sequence). `Math.random` does not let you
 * choose the seed, hence this small classic algorithm.
 *
 * @param {number} seed
 * @returns {function(): number} Draw in [0, 1).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * New exercise number (1 to 9999).
 * @param {function(): number} [rnd=Math.random]
 * @returns {number}
 */
export function newSeed(rnd = Math.random) {
  return 1 + Math.floor(rnd() * 9999);
}

/**
 * A **class** of measures: those of the same length starting at the same
 * position, in the order of {@link module:placements.combinations|combinations}.
 * Measures are not listed (in 5/4 sixteenths, up to a million): the `j`-th
 * is computed by {@link measureOf}.
 * @typedef {Object} MeasureClass
 * @property {number} len Notes in the measure.
 * @property {number} p First note.
 * @property {number} size Number of measures.
 */

/**
 * Every distinct measure the settings allow, as classes ordered by number
 * of notes then by first note. When no allowed position leaves room for `n`
 * notes, the measure shrinks to "every position from the first allowed one to
 * the end": a single measure, counted once (it is already in its own class
 * when its length is in the range).
 *
 * @param {ExerciseSettings} s
 * @returns {Array.<MeasureClass>}
 */
export function measureClasses(s) {
  const slots = slotsOf(s.meter, s.sub);
  const lo = Math.max(1, Math.min(slots, s.min));
  const hi = Math.max(lo, Math.min(slots, s.max));
  let allowed = [...new Set(s.starts)].filter((p) => p >= 0 && p < slots).sort((a, b) => a - b);
  if (!allowed.length) allowed = Array.from({ length: slots }, (_, i) => i);
  const out = [];
  let shrunk = false;
  for (let n = lo; n <= hi; n++) {
    const fit = allowed.filter((p) => p <= slots - n);
    if (fit.length) fit.forEach((p) => out.push({ len: n, p, size: binom(slots - p - 1, n - 1) }));
    else if (!shrunk) {
      shrunk = true;
      const len = slots - allowed[0];
      if (len < lo) out.push({ len, p: allowed[0], size: 1 });
    }
  }
  return out.sort((a, b) => a.len - b.len || a.p - b.p);
}

/**
 * Number of distinct measures the settings allow.
 * @param {ExerciseSettings} s
 * @returns {number}
 */
export const countMeasures = (s) => measureClasses(s).reduce((t, c) => t + c.size, 0);

/**
 * The `j`-th measure of a class.
 * @param {MeasureClass} c
 * @param {number} j
 * @param {number} slots Positions in a measure.
 * @returns {Array.<number>}
 */
function measureOf(c, j, slots) {
  return [c.p, ...unrank(slots - c.p - 1, c.len - 1, j).map((x) => x + c.p + 1)];
}

/**
 * Draws the placements of an exercise. **No measure appears twice** in one
 * exercise, as long as the settings allow it (with a single note and a single
 * allowed position, only one measure exists).
 *
 * For each measure: a number of notes at random, then a first note at random
 * (every start has the same chance; otherwise early starts, which offer more
 * combinations, would come up much more often), then a measure at random
 * among those of that class not drawn yet. Measures already drawn are
 * skipped by their rank in the class, so nothing is listed.
 *
 * @param {ExerciseSettings} s
 * @returns {Array.<Array.<number>>} One list of positions per measure.
 */
export function generateExercise(s) {
  const rnd = mulberry32(s.seed);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const slots = slotsOf(s.meter, s.sub);
  const classes = measureClasses(s);
  /** Ranks already drawn, per class (sorted). */
  const used = classes.map(() => []);
  const out = [];
  for (let m = 0; m < s.measures; m++) {
    const fresh = classes.some((c, i) => used[i].length < c.size);
    // Nothing new left: repetition is unavoidable, every measure is allowed.
    const left = (i) => (fresh ? classes[i].size - used[i].length : classes[i].size);
    const open = classes.map((_, i) => i).filter((i) => left(i) > 0);
    const n = pick([...new Set(open.map((i) => classes[i].len))]);
    const ofN = open.filter((i) => classes[i].len === n);
    const ci = ofN[Math.floor(rnd() * ofN.length)];
    let j = Math.floor(rnd() * left(ci));
    if (fresh) for (const u of used[ci]) if (u <= j) j++; // skip the ranks drawn
    used[ci] = [...used[ci], j].sort((a, b) => a - b);
    out.push(measureOf(classes[ci], j, slots));
  }
  return out;
}
