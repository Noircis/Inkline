/**
 * @module util
 * @description
 * Small dependency-free helpers shared by every module.
 *
 * None of them touches the DOM: they can be used as is in Node tests.
 */

/**
 * Longest text that a field accepts (characters), by kind of field. Every field of the app has a limit:
 * one huge paste could freeze the app, again at each opening since it is saved.
 *
 * `title` and `text` are those of a received note (`sanitize.js`): what is written can be shared whole.
 * `paste`: a whole tunebook or playlist.
 */
export const FIELD_MAX = {
  search: 200,
  title: 1000,
  text: 200000,
  comment: 20000,
  chords: 2000,
  paste: 3000000,
};

/** Tolerance used to compare durations stored as floats (in quarter notes). */
export const EPS = 1e-6;

/**
 * Generates a short id, unique enough for local use (one user's notes and
 * blocks).
 *
 * Format: 8 random base-36 characters, followed by the last 4 base-36
 * characters of the timestamp. No cryptographic guarantee: that is not the goal.
 *
 * @returns {string} Id, e.g. `"k3j9x0aa1b2c"`.
 */
export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/**
 * Mathematical modulo (always non-negative), unlike JavaScript's `%`
 * operator, which keeps the sign of the dividend.
 *
 * @example
 * mod(-1, 7) // 6  (whereas -1 % 7 === -1)
 *
 * @param {number} a Dividend.
 * @param {number} n Divisor (strictly positive).
 * @returns {number} Remainder in [0, n).
 */
export function mod(a, n) {
  return ((a % n) + n) % n;
}

/**
 * Clamps a value to a closed interval.
 *
 * @param {number} v Value.
 * @param {number} lo Lower bound.
 * @param {number} hi Upper bound.
 * @returns {number} `v` brought back into [lo, hi].
 */
export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Rounds a time position to cancel accumulated floating-point error.
 * Without it, three triplet eighths (3 × 1/3) would sometimes add up to
 * 0.9999999999 instead of 1, and the measure would never count as full.
 *
 * @param {number} x Position in quarter notes.
 * @returns {number} Position rounded to 1e-9.
 */
export function snap(x) {
  return Math.round(x * 1e9) / 1e9;
}

/**
 * Is it a valid id: 1 to 32 lowercase letters and digits? `constructor` is refused: things are
 * kept in objects by id, and every object already has that one.
 * @param {*} v
 * @returns {boolean}
 */
export function isId(v) {
  return typeof v === 'string' && /^[a-z0-9]{1,32}$/.test(v) && v !== 'constructor';
}

/**
 * Trims a text and bounds its length. What is left has no outer space either, so that cutting it
 * again changes nothing, and no half of a two-unit character (emoji).
 * @param {string} s
 * @param {number} max
 * @returns {string}
 */
export function cut(s, max) {
  return s
    .trim()
    .slice(0, max)
    .replace(/[\ud800-\udbff]$/, '')
    .trim();
}

/**
 * Cleans a typed name: one line, spaces reduced, bounded ({@link cut}).
 * @param {*} v
 * @param {number} max
 * @returns {string} Empty if it is not a text.
 */
export function oneLine(v, max) {
  return typeof v === 'string' ? cut(v.replace(/\s+/g, ' '), max) : '';
}

/**
 * Characters that XML forbids, even escaped: control characters and halves of a pair. One of them
 * in a drawing (pasted in a chord symbol) and the image or PDF export fails.
 */
// eslint-disable-next-line no-control-regex
const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|\p{Surrogate}/gu;

/**
 * Escapes a string before inserting it into HTML or SVG built with template
 * strings (protection against tag injection). Characters forbidden in XML are dropped.
 *
 * @param {*} s Value to escape (converted to a string).
 * @returns {string} String safe between tags or inside a double-quoted attribute.
 */
export function esc(s) {
  return String(s)
    .replace(NOT_XML, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
