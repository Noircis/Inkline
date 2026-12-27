/**
 * @module metronome/spiral
 * @description
 * The **spiral** in the middle of the dial (2.45): where the notes of the
 * grouping fall, drawn as an SVG string. Pure, tested under Node. Part of
 * {@link module:metronome|metronome}.
 *
 * One turn is one bar, at the angles of the dial. The note being played is
 * outside, what comes next goes on inside for three bars: a group that goes
 * over the barline is drawn unbroken, and one sees the shift come.
 *
 * ## It turns with the beats (2.46)
 *
 * The spiral starts at the beat being played, not at the barline: on every
 * beat, what was just played leaves, and the same place of the next bar comes
 * outside. So there is always a whole bar to read ahead, at beat 4 as at beat
 * 1, and nothing jumps at once on beat 1. A note is never cut: when one is
 * held over the beat, the spiral starts with it.
 *
 * Around it, a graduation: a long mark on each beat, a short one on each step
 * of the value of the group. It follows the same rule, since the steps may
 * fall elsewhere in the next bar.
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
const EPS = 1e-6;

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
 * @param {number} zero Angle of the start of the spiral.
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
 * A note of the group on the spiral.
 * @typedef {Object} SpiralNote
 * @property {module:metronome/grouping~GroupNote} n
 * @property {number} t0 Start, in turns since the start of the bar.
 * @property {number} t1 End.
 */

/**
 * Notes of the three turns that follow a place of a bar, the note under way
 * there first and whole.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar
 * @param {number} at Place in the bar (0 to 1).
 * @returns {Array.<SpiralNote>}
 */
function notesAhead(s, bar, at) {
  const all = [];
  for (let i = 0; i <= TURNS; i++)
    for (const n of groupingNotes(s, bar + i)) all.push({ n, t0: i + n.a, t1: i + n.b });
  const from = all.findIndex((x) => x.t1 > at + EPS);
  const end = all[from].t0 + TURNS;
  return all
    .slice(from)
    .filter((x) => x.t0 < end - EPS)
    .map((x) => ({ ...x, t1: Math.min(end, x.t1) }));
}

/**
 * The spiral from a place of the phrase. Each note of the first turn has its
 * number in the phrase (`data-gk`), to light it.
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar Bar of the phrase.
 * @param {number} [at=0] Where the spiral starts in that bar (0 to 1): the beat being played.
 * @returns {string} SVG paths.
 */
export function spiralSvg(s, bar, at = 0) {
  const zero = -Math.PI / s.num;
  const marks = [
    ...groupingMarks(s, bar).filter((m) => m.f > at - EPS),
    ...groupingMarks(s, bar + 1).filter((m) => m.f <= at - EPS),
  ];
  const html = marks
    .map((m) => {
      const a = zero + m.f * TURN;
      return `<path class="gt${m.beat ? ' beat' : ''}" d="M${pt(m.beat ? MARK[0] : MARK[1], a)}L${pt(MARK[2], a)}"/>`;
    })
    .join('');
  const notes = notesAhead(s, bar, at);
  const start = notes[0].t0;
  // The radius counts from the start of the spiral, the angle from the start of the bar.
  const angle = zero + start * TURN;
  return (
    html +
    notes
      .map(({ n, t0, t1 }) => {
        const turn = Math.floor(t0 - start + EPS);
        const [r0, r1] = n.level ? NOTE : REST;
        const gap = Math.min(0.002, (n.b - n.a) / 5);
        const a = t0 - start + (n.held ? 0 : gap);
        const b = t1 - start - (n.cut ? 0 : gap);
        const d = [...along(r1, a, b, angle), ...along(r0, a, b, angle).reverse()].join('L');
        const cls = !n.level ? 'rest' : n.first ? 'first' : 'note';
        return `<path class="gn t${turn} ${cls}"${turn ? '' : ` data-gk="${n.k}"`} d="M${d}Z"/>`;
      })
      .reverse()
      .join('')
  );
}
