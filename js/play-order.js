/**
 * @module play-order
 * @description
 * **Playback order of the measures** (2.40.3): repeats and endings unrolled, the same way for a
 * chord chart ({@link module:grid.gridPlayOrder|gridPlayOrder}) and for staves
 * ({@link module:score.scorePlayOrder|scorePlayOrder}). Pure.
 *
 * ## Rules
 *
 * - An end repeat met for the first time goes back to the last start repeat, or to the measure
 *   after the previous repeat, or to the beginning. The next time it is met, playback goes on.
 * - Each time back is one more **pass**. On pass `p`, an ending numbered below `p` is skipped: the
 *   playback jumps to the highest ending of the same repeat that is not above `p`. So
 *   `|: A |1 B :|2 C :|3 D |` gives A B A C A D.
 * - A jump only passes over measures **already played**, and never over a start repeat. A 1st
 *   ending without a 2nd one is thus played again, and no measure is ever left out.
 *
 * Every end repeat goes back once, so the playback always ends.
 */

/**
 * What the playback needs to know about a measure.
 * @typedef {Object} RepeatMarks
 * @property {boolean} [rs] Starts with a start repeat.
 * @property {boolean} [rep] Ends with an end repeat.
 * @property {number} [end] Starts an ending: its number.
 * @property {boolean} [stop] Playback stops after it (once its repeat is done).
 */

/**
 * Longest playback, in measures: a guard against a crafted file with hundreds of nested endings.
 */
const ORDER_MAX = 20000;

/**
 * The ending to play instead of the one starting at measure `i`, on a later pass.
 * @param {Array.<RepeatMarks>} marks
 * @param {number} i
 * @param {number} pass
 * @param {Set.<number>} played Measures already played.
 * @returns {number} Its first measure, or `i` when there is none.
 */
function endingFor(marks, i, pass, played) {
  let best = i;
  for (let k = i + 1; k < marks.length && !marks[k].rs && played.has(k - 1); k++) {
    const n = marks[k].end;
    if (!n) continue;
    if (n <= marks[best].end) break; // endings of another repeat
    if (n <= pass) best = k;
  }
  return best;
}

/**
 * Measures in the order they are played.
 * @param {Array.<RepeatMarks>} marks One entry per measure.
 * @returns {number[]} Measure indices, possibly repeated.
 */
export function playOrder(marks) {
  const order = [];
  const played = new Set();
  const done = new Set(); // end repeats already taken
  let start = 0; // where the next end repeat goes back to
  let pass = 1;
  let i = 0;
  while (i < marks.length && order.length < ORDER_MAX) {
    const m = marks[i];
    if (m.rs && i !== start) {
      start = i;
      pass = 1;
    }
    if (m.end && m.end < pass) i = endingFor(marks, i, pass, played);
    order.push(i);
    played.add(i);
    if (marks[i].rep && !done.has(i)) {
      done.add(i);
      i = start;
      pass++;
      continue;
    }
    if (marks[i].stop) break;
    if (marks[i].rep) {
      start = i + 1;
      pass = 1;
    }
    i++;
  }
  return order;
}
