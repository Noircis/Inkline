/**
 * @module metronome/dial
 * @description
 * The **dial** of the metronome (2.42): one bar as a ring, drawn as an SVG
 * string. Pure, tested under Node. Part of {@link module:metronome|metronome}.
 *
 * - Around the ring, the angle is the time: pulse `i` starts at
 *   `(i - 0.5) × step`, so that the first one is centered at the top. With
 *   swing, the offbeat really moves.
 * - A pulse is a piece of the ring, filled from the inside by its level. The
 *   gap is wider between two groups.
 * - With a subdivision, a thin ring inside shows the clicks of each pulse; a
 *   muted click is empty.
 * - The hits of the polyrhythm are marks inside. Over one bar, each is at its
 *   time; over several bars, they are spread around the whole dial.
 * - In the middle, the tempo, and the tempos 5 above and 5 below.
 *
 * The drawing is {@link SIZE} units wide; the angles are in radians, 0 at the
 * top, clockwise.
 */

import { LEVEL_MAX, TEMPO_MAX, TEMPO_MIN, audible, groupHeads, pulseLevels, unitGlyph } from './meter.js';
import { subOffsets } from './plan.js';
import { esc } from '../util.js';

/** Width and height of the drawing (units). */
export const SIZE = 360;
const C = SIZE / 2;

/** Outer radius of the pulses; inner one without and with the ring of clicks. */
const R1 = 176;
const R0 = 124;
const R0_SUB = 130;
/** The ring of clicks. */
const SUB = [108, 124];
/** Tempo step of the numbers above and below. */
export const DIAL_STEP = 5;

/**
 * A point of the drawing, as "x y".
 * @param {number} r Radius.
 * @param {number} a Angle.
 * @returns {string}
 */
const pt = (r, a) => `${(C + r * Math.sin(a)).toFixed(1)} ${(C - r * Math.cos(a)).toFixed(1)}`;

/**
 * Path of a piece of ring.
 * @param {number} r0
 * @param {number} r1
 * @param {number} a0
 * @param {number} a1
 * @returns {string}
 */
function arc(r0, r1, a0, a1) {
  const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${pt(r0, a0)}Z`;
}

/**
 * Where a pulse is drawn: its angles and its inner radius.
 * @param {module:metronome~MetroSettings} s
 * @param {number} i
 * @returns {{a0: number, a1: number, r0: number}}
 */
export function pulseArc(s, i) {
  const step = (2 * Math.PI) / s.num;
  const heads = groupHeads(s.groups);
  const wide = s.groups.length > 1 && s.groups.some((g) => g > 1);
  const gap = (k) => (wide && heads.includes(k % s.num) ? 0.04 : 0.014);
  return {
    a0: (i - 0.5) * step + gap(i),
    a1: (i + 0.5) * step - gap(i + 1),
    r0: subOffsets(s).length ? R0_SUB : R0,
  };
}

/**
 * Path of the filled part of a pulse.
 * @param {module:metronome~MetroSettings} s
 * @param {number} i
 * @param {number} lv Level, 0 to 4.
 * @returns {string} Empty at 0.
 */
export function pulseFill(s, i, lv) {
  const { a0, a1, r0 } = pulseArc(s, i);
  return lv > 0 ? arc(r0, r0 + ((R1 - r0) * lv) / LEVEL_MAX, a0, a1) : '';
}

/**
 * Click sounding within a pulse: 0 is the pulse itself.
 * @param {module:metronome~MetroSettings} s
 * @param {number} frac Position in the pulse, 0 to 1.
 * @returns {number}
 */
export function clickAt(s, frac) {
  return subOffsets(s).filter((f) => f <= frac + 1e-6).length;
}

/**
 * One pulse of the ring.
 * @param {module:metronome~MetroSettings} s
 * @param {number} i
 * @param {number} v Level (≤ 0: silent).
 * @param {string} label Accessible name.
 * @returns {string}
 */
function pulseHtml(s, i, v, label) {
  const { a0, a1, r0 } = pulseArc(s, i);
  const lv = audible(v);
  // The number is on the fill; above it when the fill is too low to hold it.
  const [x, y] = pt(r0 + (lv === 1 ? 29 : 15), (a0 + a1) / 2).split(' ');
  const cls = `sg${v > 0 ? '' : ' off'}${lv < 2 ? ' low' : ''}`;
  return `<g class="${cls}" data-mbar="${i}" role="button" tabindex="0" aria-label="${esc(label)}"><path class="sb" d="${arc(r0, R1, a0, a1)}"/><path class="sf" d="${pulseFill(s, i, lv)}"/><text x="${x}" y="${Number(y) + 5}">${i + 1}</text></g>`;
}

/**
 * The clicks of the subdivision, on the ring inside.
 * @param {module:metronome~MetroSettings} s
 * @param {Array.<number>} levels Levels of the pulses.
 * @returns {string}
 */
function clicksHtml(s, levels) {
  const offs = [0, ...subOffsets(s)];
  if (offs.length < 2) return '';
  const step = (2 * Math.PI) / s.num;
  let html = '';
  for (let i = 0; i < s.num; i++)
    offs.forEach((f, k) => {
      const start = (i - 0.5) * step;
      const last = k === offs.length - 1;
      const a0 = start + f * step + (k ? 0.006 : 0.03);
      const a1 = start + (last ? 1 : offs[k + 1]) * step - (last ? 0.03 : 0.006);
      const v = k ? s.subLevels[i * (offs.length - 1) + k - 1] : levels[i];
      // Long bars with many clicks: a click is at least a line.
      html += `<path class="sc${k ? '' : ' first'}${v > 0 ? '' : ' off'}" data-click="${i}.${k}" d="${arc(SUB[0], SUB[1], a0, Math.max(a1, a0 + 0.01))}"/>`;
    });
  return html;
}

/**
 * The hits of the polyrhythm.
 * @param {module:metronome~MetroSettings} s
 * @param {string} label Accessible name of the whole.
 * @returns {string}
 */
function hitsHtml(s, label) {
  if (!s.poly.on) return '';
  const inner = subOffsets(s).length > 0;
  const [r0, r1] = inner ? [97, 103] : [110, 117];
  const w = (2 * Math.PI) / s.poly.n;
  const start = -Math.PI / s.num;
  const hits = s.poly.levels
    .map(
      (v, k) =>
        `<path class="mpoly-dot${v > 0 ? '' : ' off'}" d="${arc(r0, r1, start + k * w, start + k * w + Math.min(0.24, w * 0.6))}"/>`,
    )
    .join('');
  return `<g id="mPoly" role="img" aria-label="${esc(label)}">${hits}</g>`;
}

/**
 * The tempos above and below the current one.
 * @param {number} tempo
 * @returns {{up: number, down: number}}
 */
export function neighbours(tempo) {
  return { up: Math.min(TEMPO_MAX, tempo + DIAL_STEP), down: Math.max(TEMPO_MIN, tempo - DIAL_STEP) };
}

/**
 * The whole dial.
 * @param {module:metronome~MetroSettings} s
 * @param {{pulse: function(number, number): string, zone: string, poly: string}} labels
 *   Accessible names: a pulse (its number, its level), the tempo, the polyrhythm.
 * @returns {string} SVG.
 */
export function dialSvg(s, labels) {
  const levels = s.jazz === 'off' ? s.levels : pulseLevels(s);
  const near = neighbours(s.tempo);
  const pulses = levels.map((v, i) => pulseHtml(s, i, v, labels.pulse(i + 1, audible(v)))).join('');
  return `<svg class="dial${s.num > 16 ? ' dense' : ''}" viewBox="0 0 ${SIZE} ${SIZE}"><g id="mBeats">${pulses}${clicksHtml(s, levels)}</g>${hitsHtml(s, labels.poly)}<g id="mTempo" role="button" tabindex="0" aria-label="${esc(labels.zone)}"><circle class="tz" cx="${C}" cy="${C}" r="106"/><text class="nb" id="mUp" x="${C}" y="124">${near.up}</text><text class="nb" id="mDown" x="${C}" y="258">${near.down}</text><path class="cv" d="M171 95l9-8 9 8M171 270l9 8 9-8"/><text class="big" x="${C}" y="211"><tspan class="un">${unitGlyph(s)}</tspan><tspan id="mTempoVal">${s.tempo}</tspan></text></g></svg>`;
}
