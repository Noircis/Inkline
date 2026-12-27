/**
 * @module block-click
 * @description
 * **Click on playback** (2.33): a staff, a rhythm line or a chart can play
 * with a metronome click. The setting belongs to the block, stored in its
 * optional `click` field:
 *
 * | Field     | Meaning                                   | Absent        |
 * |-----------|-------------------------------------------|---------------|
 * | `on`      | `true`: the click plays with the block    | off           |
 * | `beats`   | beats that click, one per group of eighths| every beat    |
 * | `accent`  | `false`: no accent on the first beat      | accent        |
 * | `countIn` | `false`: no count-in measure              | count-in      |
 *
 * As everywhere in the model, a field at its default value is absent, and so
 * is the whole object when every field is. The beats follow the grouping of
 * the measure ({@link module:model.groupStarts|groupStarts}): when the time
 * signature changes, beats of another length are dropped, every beat clicks.
 *
 * On a staff, the clicks follow the measures as they are written ({@link clickTimeline}, 2.40.7): a
 * pickup is the end of a measure, and an incomplete measure is as short as its notes.
 */

import { EPS, snap } from './util.js';
import { groupStarts, mlen } from './model.js';
import { scoreMeasures } from './score.js';

/**
 * A block with a click: a staff (or rhythm line) or a chart.
 * @typedef {module:model~StaffBlock|module:model~GridBlock} ClickBlock
 */

/**
 * Click settings of a block, defaults filled in.
 * @typedef {Object} ClickSettings
 * @property {boolean} on
 * @property {Array.<boolean>} beats One per beat of the measure.
 * @property {boolean} accent
 * @property {boolean} countIn
 */

/**
 * Number of beats (groups of eighth notes) in a measure of the block.
 * @param {ClickBlock} b
 * @returns {number}
 */
const beatCount = (b) => groupStarts(b).length;

/**
 * Validates the stored `click` field of a block.
 * @param {*} r
 * @param {ClickBlock} b The block (time signature, grouping).
 * @returns {?Object} `null`: nothing to store.
 */
export function sanitizeClick(r, b) {
  if (!r || typeof r !== 'object') return null;
  const out = {};
  if (r.on === true) out.on = true;
  const n = beatCount(b);
  if (
    Array.isArray(r.beats) &&
    r.beats.length === n &&
    r.beats.every((x) => typeof x === 'boolean') &&
    r.beats.some(Boolean) &&
    !r.beats.every(Boolean)
  )
    out.beats = r.beats.slice();
  if (r.accent === false) out.accent = false;
  if (r.countIn === false) out.countIn = false;
  return Object.keys(out).length ? out : null;
}

/**
 * Click settings of a block.
 * @param {ClickBlock} b
 * @returns {ClickSettings}
 */
export function clickOf(b) {
  const c = sanitizeClick(b.click, b) || {};
  return {
    on: !!c.on,
    beats: c.beats || Array(beatCount(b)).fill(true),
    accent: c.accent !== false,
    countIn: c.countIn !== false,
  };
}

/**
 * Changes the click settings of a block (in place), kept compact.
 * @param {ClickBlock} b
 * @param {Partial<ClickSettings>} patch
 */
export function setClick(b, patch) {
  const c = sanitizeClick({ ...clickOf(b), ...patch }, b);
  if (c) b.click = c;
  else delete b.click;
}

/**
 * Turns a beat on or off; the last beat on stays on.
 * @param {ClickBlock} b
 * @param {number} k
 */
export function toggleBeat(b, k) {
  const beats = clickOf(b).beats.slice();
  beats[k] = !beats[k];
  if (beats.some(Boolean)) setClick(b, { beats });
}

/**
 * Playback options of the click ({@link module:audio~PlayOptions}): none when
 * it is off.
 * @param {ClickBlock} b
 * @returns {module:audio~PlayOptions} Only `beats`, `accent` and `countIn`.
 */
export function clickPlayOptions(b) {
  const c = clickOf(b);
  return c.on ? { beats: c.beats, accent: c.accent, countIn: c.countIn } : {};
}

/**
 * A click: when, and on which beat of the measure (0: the first one, accented).
 * @typedef {Object} ClickTime
 * @property {number} start In quarter notes.
 * @property {number} beat
 */

/**
 * Clicks of a staff block along its playback.
 *
 * Each measure played has its first beat at its start, with two exceptions, whose notes are the
 * **end** of a measure:
 * - a pickup (an incomplete first measure): its last beat is the one before the next measure;
 * - a measure cut in two by a repeat sign (3 beats `:|`, then 1 beat): the second part goes on
 *   with the count of the first.
 *
 * In a loop, the last measure is completed so that the next pass comes at its place: right away
 * when the pickup is what the last measure misses (the usual writing), after the missing beats
 * otherwise.
 *
 * The count-in lasts one measure, in which the pickup takes its place ("1 2 3", pickup). A long
 * pickup would leave less than half a measure to count: one more measure is counted.
 *
 * @param {module:model~StaffBlock} b
 * @param {Array.<module:score~ScorePass>} passes From {@link module:score.scoreEvents|scoreEvents}
 *   or {@link module:score.scoreSegment|scoreSegment}.
 * @param {number} total End of the playback, in quarter notes.
 * @returns {{clicks: Array.<ClickTime>, loopEnd: number, countIn: Array.<ClickTime>, countLen: number}}
 *   `clicks`: every beat up to `loopEnd`, where the next pass of a loop starts (those from `total`
 *   on are only heard in a loop). `countIn`: from the start of the count-in, of length `countLen`.
 */
export function clickTimeline(b, passes, total) {
  const ML = mlen(b.time);
  const starts = groupStarts(b);
  const measures = scoreMeasures(b);
  const short = (m) => measures[m].len < ML - EPS;
  const isPickup = (m) => m === 0 && measures.length > 1 && short(0);
  /** Beats between `from` and `to`, in measures counted from `zero`. */
  const beats = (zero, from, to) => {
    const out = [];
    for (let bar = zero; bar < to - EPS; bar += ML)
      starts.forEach((q, beat) => {
        const start = snap(bar + q);
        if (start > from - EPS && start < to - EPS) out.push({ start: Math.max(start, from), beat });
      });
    return out;
  };

  const clicks = [];
  let zero = 0; // where the current measure starts, or would have
  passes.forEach(({ m, start }, j) => {
    const end = passes[j + 1]?.start ?? total;
    const before = passes[j - 1]?.m;
    const completes =
      before != null &&
      short(before) &&
      short(m) &&
      (measures[before].type === 'rep' || measures[m].rs) &&
      Math.abs(end - zero - ML) < EPS;
    if (isPickup(m)) zero = snap(end - ML);
    else if (!completes) zero = start;
    clicks.push(...beats(zero, start, end));
  });

  // Place of the first note in its measure.
  const lead = passes.length && isPickup(passes[0].m) ? snap(ML - (passes[1]?.start ?? total)) : 0;
  const missing = snap((((lead - (total - zero)) % ML) + ML) % ML);
  const loopEnd = missing > ML - EPS || missing < EPS ? total : snap(total + missing);
  clicks.push(...beats(zero, total, loopEnd));
  const countLen = lead < ML / 2 ? lead + ML : lead;
  return { clicks, loopEnd, countIn: beats(0, 0, countLen), countLen };
}
