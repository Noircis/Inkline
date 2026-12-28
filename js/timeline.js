/**
 * @module timeline
 * @description
 * **Timeline of a transcription** (2.48): what the picture needs, without drawing it. As in a video
 * editor, the line of "now" stays in the middle and time slides under it, so a place on the screen is
 *
 *     x = width / 2 + (time − position) × scale
 *
 * with a scale in pixels per millisecond. Times are in milliseconds.
 */

import { clamp } from './util.js';

/** Scales allowed (px per ms): about 3 minutes on a phone, down to 2 seconds. */
export const SCALE_MIN = 0.002;
export const SCALE_MAX = 0.2;
/** Scale when a recording is opened: about 16 seconds on a phone. */
export const SCALE_DEFAULT = 0.024;

/** Steps between two written times of the ruler, with the small marks between them. */
const STEPS = [
  [500, 100],
  [1000, 200],
  [2000, 500],
  [5000, 1000],
  [10000, 2000],
  [30000, 5000],
  [60000, 10000],
];

/** Room a written time needs (px). */
const LABEL_WIDTH = 60;

/**
 * Steps of the ruler at a scale: written times never touch.
 * @param {number} scale (px per ms)
 * @returns {{major: number, minor: number}} (ms)
 */
export function rulerSteps(scale) {
  const [major, minor] = STEPS.find(([ms]) => ms * scale >= LABEL_WIDTH) || STEPS.at(-1);
  return { major, minor };
}

/**
 * Keeps a scale within its bounds.
 * @param {number} scale
 * @returns {number}
 */
export const cleanScale = (scale) => clamp(scale, SCALE_MIN, SCALE_MAX);

/**
 * Lane of each region, so that those that overlap are drawn one under the other. Each region takes
 * the first lane that is free when it starts.
 * @param {Array.<module:transcription~Region>} regions Sorted by start.
 * @param {number} [max] Most lanes: past it, the last one holds what is left.
 * @returns {Array.<number>} Lane of each region, from 0.
 */
export function lanesOf(regions, max = Infinity) {
  const ends = [];
  return regions.map((g) => {
    const free = ends.findIndex((end) => end <= g.a);
    const lane = Math.min(free < 0 ? ends.length : free, max - 1);
    ends[lane] = Math.max(g.b, ends[lane] || 0);
    return lane;
  });
}

/**
 * A time as text: "1:04.2". Rounded down, as a clock: a second counts once it is over.
 * @param {number} ms
 * @param {string} [point] Decimal mark; without it, whole seconds.
 * @returns {string}
 */
export function clockText(ms, point = '') {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const s = Math.floor(tenths / 10);
  const two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}${point ? point + (tenths % 10) : ''}`;
}
