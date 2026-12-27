/**
 * @module metronome/spiral
 * @description
 * The **spiral** in the middle of the dial (2.45): where the notes of the
 * grouping fall, drawn as an SVG string. Pure, tested under Node. Part of
 * {@link module:metronome|metronome}.
 *
 * One turn is one bar, at the angles of the dial. The bar being played is
 * outside, the next two go on inside: a group that goes over the barline is
 * drawn unbroken, and one sees the shift come. Around it, a graduation: a long
 * mark on each beat, a short one on each step of the value of the group.
 */

import { groupingMarks, groupingNotes } from './grouping.js';

/** Turns drawn. */
const TURNS = 3;
/** Radius the spiral loses on each turn. */
const PITCH = 14;
/** At the start: radii of the notes that sound, of the silent ones; the graduation. */
const NOTE = [122, 132];
const REST = [126, 127.5];
const MARK = [135, 138, 145];

const TURN = 2 * Math.PI;

/**
 * A point of the dial (360 units wide), as "x y".
 * @param {number} r Radius.
 * @param {number} a Angle, 0 at the top, clockwise.
 * @returns {string}
 */
const pt = (r, a) => `${(180 + r * Math.sin(a)).toFixed(1)} ${(180 - r * Math.cos(a)).toFixed(1)}`;

/**
 * Points along the spiral.
 * @param {number} r Radius at the start of the spiral.
 * @param {number} t0 From, in turns.
 * @param {number} t1 To, in turns.
 * @param {number} zero Angle of the start of a bar.
 * @returns {Array.<string>}
 */
function along(r, t0, t1, zero) {
  const n = Math.max(2, Math.ceil((t1 - t0) * 60));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n;
    return pt(r - PITCH * t, zero + t * TURN);
  });
}

/**
 * The spiral from a bar of the phrase. Each note of the first turn has its
 * number in the phrase (`data-gk`), to light it.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar
 * @returns {string} SVG paths.
 */
export function spiralSvg(s, bar) {
  const zero = -Math.PI / s.num;
  let html = groupingMarks(s, bar)
    .map((m) => {
      const a = zero + m.f * TURN;
      return `<path class="gt${m.beat ? ' beat' : ''}" d="M${pt(m.beat ? MARK[0] : MARK[1], a)}L${pt(MARK[2], a)}"/>`;
    })
    .join('');
  for (let turn = TURNS - 1; turn >= 0; turn--)
    for (const n of groupingNotes(s, bar + turn)) {
      const [r0, r1] = n.level ? NOTE : REST;
      const gap = Math.min(0.002, (n.b - n.a) / 5);
      const t0 = turn + n.a + (n.held ? 0 : gap);
      const t1 = turn + n.b - (n.cut ? 0 : gap);
      const d = [...along(r1, t0, t1, zero), ...along(r0, t0, t1, zero).reverse()].join('L');
      const cls = !n.level ? 'rest' : n.first ? 'first' : 'note';
      html += `<path class="gn t${turn} ${cls}"${turn ? '' : ` data-gk="${n.k}"`} d="M${d}Z"/>`;
    }
  return html;
}
