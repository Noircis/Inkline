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
 */

import { groupStarts } from './model.js';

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
