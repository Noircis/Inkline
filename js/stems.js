/**
 * @module stems
 * @description
 * **Stems, beams and triplet marks**: how high and how low each note of a staff really reaches.
 * Pure functions, shared by the layout, which keeps enough room around the staff
 * ({@link module:layout.layout|layout}), and by the renderer, which draws them
 * ({@link module:render-staff|render-staff}). Neither can disagree with the other (2.40.8).
 *
 * ## Stem direction
 *
 * Single note: stem up if the head is below the 3rd line (`s < 4`), otherwise down; a chord looks
 * at the middle of its outer notes ({@link module:noteheads.stemUpFor|stemUpFor}). Beamed group:
 * one direction for the whole group, from the average position. Rhythm line: always up.
 */

import { beamGroups, tupletGroups } from './rhythm.js';
import { headsOf, stemUpFor } from './noteheads.js';

/** Half a staff space, in pixels: the vertical gap between two consecutive positions `s`. */
export const HALF_SPACE = 5;

/** Standard stem length (px), a little more than an octave. */
const STEM = 34;

/** Horizontal offset (px) of the stem from the center of the head. */
const STEM_DX = 5.6;

/** Maximum slope of a beam (to stay readable). */
const MAX_BEAM_SLOPE = 0.22;

/** Minimum length of a stem under a beam (px). */
const MIN_BEAMED_STEM = 27;

/** Ink above and below the center of a head, and of its accidental (flat, natural, sharp). */
const HEAD_INK = 6;
const ACC_INK = { '-1': { up: 13, down: 6 }, 0: { up: 11, down: 11 }, 1: { up: 11, down: 11 } };

/** How far a tie goes from the middle of its head. */
const TIE_INK = 17;

/** Ink of a triplet number above its line. */
const TUPLET_UP = 6;

/**
 * A stem: where it is, from its first note to its tip.
 * @typedef {Object} Stem
 * @property {number} sx
 * @property {number} y1 At the note farthest from the tip.
 * @property {number} y2 Tip.
 */

/**
 * A beamed group on one line.
 * @typedef {Object} Beam
 * @property {number} sys Line.
 * @property {boolean} up Stems up.
 * @property {Array.<{i: number, sx: number}>} points Item and stem of each note.
 * @property {number} y Outer edge of the beam at the first stem.
 * @property {number} slope
 */

/**
 * What a note or a rest takes on the staff.
 * @typedef {Object} ItemInk
 * @property {boolean} up Stem up.
 * @property {?Stem} stem `null` for a rest or a whole note.
 * @property {?number} beam Index of its beam.
 * @property {number} top Highest point: head, accidental, stem or beam.
 * @property {number} bottom Lowest point.
 */

/**
 * The mark of a triplet: the number, and a bracket unless a beam already joins the group.
 * @typedef {Object} TupletMark
 * @property {number} sys Line.
 * @property {number} x0
 * @property {number} x1
 * @property {number} y Line of the bracket.
 * @property {boolean} bracket
 */

/**
 * Stems, beams and triplets of a staff.
 * @typedef {Object} StaffInk
 * @property {Array.<Beam>} beams
 * @property {Array.<ItemInk>} items One per item.
 * @property {Array.<TupletMark>} tuplets
 */

/**
 * Y of a position `s` (notehead) on the staff with geometry `g`.
 * On a rhythm line, every note is on the line.
 * @param {module:layout~SystemGeom} g
 * @param {number} s
 * @returns {number}
 */
export function stepY(g, s) {
  return g.line != null ? g.line : g.staffBottom - s * HALF_SPACE;
}

/**
 * Beam groups, further split by line: a beam does not cross a line break.
 * @param {module:model~StaffBlock} b The staff, seen as a block.
 * @param {Array.<module:layout~ItemPos>} pos
 * @returns {number[][]}
 */
function beamGroupsBySystem(b, pos) {
  const groups = [];
  beamGroups(b.items, b.time, b.groups).forEach((group) => {
    let cur = [];
    group.forEach((i) => {
      if (cur.length && pos[i].sys !== pos[cur[0]].sys) {
        if (cur.length >= 2) groups.push(cur);
        cur = [];
      }
      cur.push(i);
    });
    if (cur.length >= 2) groups.push(cur);
  });
  return groups;
}

/**
 * Is the stem of a beamed group up? From the average position of its notes (the middle of the
 * outer notes, for a chord).
 * @param {Array.<{lo: number, hi: number}>} spans
 * @returns {boolean}
 */
const beamUp = (spans) => spans.reduce((acc, n) => acc + (n.lo + n.hi) / 2, 0) / spans.length < 4;

/**
 * Lowest and highest positions of a note or chord.
 * @param {Array.<module:noteheads~Head>} heads
 * @returns {{lo: number, hi: number}}
 */
const spanOf = (heads) => ({ lo: heads[0].s, hi: heads[heads.length - 1].s });

/**
 * Direction of every stem, before anything is placed (a beam never crosses a barline, so it is
 * never cut by a line break).
 * @param {module:model~StaffBlock} b The staff, seen as a block.
 * @returns {Array.<{up: boolean, beamed: boolean}>} One per item; a rest has no stem (`up: false`).
 */
export function stemDirections(b) {
  const rh = b.clef === 'rhythm';
  const heads = b.items.map(headsOf);
  const out = b.items.map((it, i) => ({ up: !it.r && (rh || stemUpFor(heads[i])), beamed: false }));
  beamGroups(b.items, b.time, b.groups).forEach((group) => {
    const up = rh || beamUp(group.map((i) => spanOf(heads[i])));
    group.forEach((i) => (out[i] = { up, beamed: true }));
  });
  return out;
}

/**
 * Stems of a beamed group and line of its beam:
 * 1. common stem direction, from the average position of the heads (the middle of its outer notes,
 *    for a chord);
 * 2. natural slope from the tip of the 1st stem to that of the last, bounded to
 *    ±{@link MAX_BEAM_SLOPE}; a chord counts from its note nearest to the beam;
 * 3. shift of the whole beam so that no stem is shorter than {@link MIN_BEAMED_STEM} px, and the
 *    beam reaches at least the 3rd line.
 * @param {Array.<{i: number, x: number, lo: number, hi: number}>} notes Items of the group, with
 *   their lowest and highest positions.
 * @param {module:layout~SystemGeom} g
 * @returns {{up: boolean, y: number, slope: number, stems: Array.<Stem>}}
 */
function shapeBeam(notes, g) {
  const rh = g.line != null;
  const up = rh || beamUp(notes);
  const points = notes.map((n) => ({
    y: stepY(g, up ? n.hi : n.lo), // note nearest to the beam
    base: stepY(g, up ? n.lo : n.hi), // note where the stem starts
    sx: n.x + (up ? STEM_DX : -STEM_DX),
  }));
  const first = points[0];
  const last = points[points.length - 1];

  const end0 = up ? first.y - (STEM - 2) : first.y + (STEM - 2);
  const end1 = up ? last.y - (STEM - 2) : last.y + (STEM - 2);
  let slope = last.sx > first.sx ? (end1 - end0) / (last.sx - first.sx) : 0;
  slope = Math.max(-MAX_BEAM_SLOPE, Math.min(MAX_BEAM_SLOPE, slope));
  const naturalY = (x) => end0 + slope * (x - first.sx);

  let shift = 0;
  points.forEach((p) => {
    const missing = up ? naturalY(p.sx) - (p.y - MIN_BEAMED_STEM) : p.y + MIN_BEAMED_STEM - naturalY(p.sx);
    if (missing > shift) shift = missing;
    // Like a single stem: the beam reaches at least the 3rd line
    // (very high or very low notes, 2.8.2).
    if (!rh) {
      const toMid = up ? naturalY(p.sx) - g.mid : g.mid - naturalY(p.sx);
      if (toMid > shift) shift = toMid;
    }
  });
  const yAt = (x) => naturalY(x) + (up ? -shift : shift);
  return {
    up,
    y: yAt(first.sx),
    slope,
    stems: points.map((p) => ({ sx: p.sx, y1: p.base + (up ? -1 : 1), y2: yAt(p.sx) })),
  };
}

/**
 * Stem of an unbeamed note or chord. It starts at the note farthest from its tip and reaches at
 * least the middle line (engraving rule).
 * @param {number} x Center of the heads.
 * @param {number} lo Lowest position.
 * @param {number} hi Highest position.
 * @param {boolean} up
 * @param {module:layout~SystemGeom} g
 * @returns {Stem}
 */
function freeStem(x, lo, hi, up, g) {
  let y2 = up ? stepY(g, hi) - STEM : stepY(g, lo) + STEM;
  if (g.line == null) y2 = up ? Math.min(y2, g.mid) : Math.max(y2, g.mid);
  return { sx: x + (up ? STEM_DX : -STEM_DX), y1: stepY(g, up ? lo : hi) + (up ? -1 : 1), y2 };
}

/**
 * Stems, beams and triplet marks of a staff, and the height each item takes.
 * @param {module:model~StaffBlock} b The staff, seen as a block
 *   ({@link module:parts.partView|partView}).
 * @param {Array.<module:layout~ItemPos>} pos Place of each item.
 * @param {function(number): module:layout~SystemGeom} gOf Geometry of the staff on a line.
 * @returns {StaffInk}
 */
export function staffInk(b, pos, gOf) {
  const rh = b.clef === 'rhythm';
  const heads = b.items.map((it) => (rh ? [{ s: 4 }] : headsOf(it)));
  const span = (i) => spanOf(heads[i]);

  /** @type {Array.<Beam>} */
  const beams = [];
  const beamed = new Map();
  beamGroupsBySystem(b, pos).forEach((group) => {
    const { sys } = pos[group[0]];
    const { up, y, slope, stems } = shapeBeam(
      group.map((i) => ({ i, x: pos[i].x, ...span(i) })),
      gOf(sys),
    );
    group.forEach((i, k) => beamed.set(i, { up, stem: stems[k], beam: beams.length }));
    beams.push({ sys, up, y, slope, points: group.map((i, k) => ({ i, sx: stems[k].sx })) });
  });

  const items = b.items.map((it, i) => {
    const g = gOf(pos[i].sys);
    if (it.r)
      return rh
        ? { up: true, stem: null, beam: null, top: g.line - 16, bottom: g.line + 14 }
        : { up: true, stem: null, beam: null, top: g.staffTop, bottom: g.staffBottom };
    const { lo, hi } = span(i);
    /** @type {{up: boolean, stem: ?Stem, beam: ?number}} */
    const own = beamed.get(i) || { up: rh || stemUpFor(heads[i]), stem: null, beam: null };
    if (!own.stem && it.d !== 'w') own.stem = freeStem(pos[i].x, lo, hi, own.up, g);
    const ys = own.stem ? [own.stem.y2] : [];
    heads[i].forEach((h) => {
      const y = stepY(g, h.s);
      const ink = (!rh && ACC_INK[h.a]) || { up: HEAD_INK, down: HEAD_INK };
      ys.push(y - ink.up, y + ink.down);
    });
    return { ...own, top: Math.min(...ys), bottom: Math.max(...ys) };
  });

  const tuplets = tupletGroups(b.items, b.time).map((tg) => {
    const { sys } = pos[tg.idx[0]];
    const onLine = tg.idx.filter((i) => pos[i].sys === sys); // only the 1st line of the group carries the number
    const g = gOf(sys);
    const minTop = Math.min(...onLine.map((i) => items[i].top), rh ? g.line - 30 : g.staffTop);
    const { beam, up } = items[onLine[0]];
    const joined = onLine.length >= 2 && beam != null && up && onLine.every((i) => items[i].beam === beam);
    return {
      sys,
      x0: pos[onLine[0]].x - 8,
      x1: pos[onLine[onLine.length - 1]].x + 8,
      y: minTop - 8,
      bracket: !joined,
    };
  });
  return { beams, items, tuplets };
}

/**
 * Room a staff needs above and below its usual band, so that nothing touches what is written there:
 * the chord symbols above it, and the staff below.
 * @param {module:model~StaffBlock} b The staff, seen as a block.
 * @param {Array.<module:layout~ItemPos>} pos
 * @param {module:layout~SystemGeom} g Geometry of its band without more room.
 * @param {number} H Height of that band.
 * @param {function(string): number} chordWidth Width of a chord symbol.
 * @returns {{above: number, below: number}}
 */
export function staffRoom(b, pos, g, H, chordWidth) {
  const ink = staffInk(b, pos, () => g);
  /** Everything drawn over the staff: line, from x0 to x1, top. */
  const over = [
    ...ink.items.map((it, i) => ({ sys: pos[i].sys, x0: pos[i].x - 20, x1: pos[i].x + 16, top: it.top })),
    ...ink.tuplets.map((m) => ({ sys: m.sys, x0: m.x0, x1: m.x1, top: m.y - TUPLET_UP })),
  ];
  // Ties, above or below their heads.
  let lowest = Math.max(g.staffBottom, ...ink.items.map((it) => it.bottom));
  b.items.forEach((it, i) => {
    if (!it.tie || it.r) return;
    const heads = headsOf(it);
    const { lo, hi } = heads.length ? spanOf(heads) : { lo: 4, hi: 4 };
    const next = pos[i + 1];
    const { sys, x } = pos[i];
    const x1 = next && next.sys === sys ? next.x : Infinity;
    if (heads.length > 1 || !ink.items[i].up) over.push({ sys, x0: x, x1, top: stepY(g, hi) - TIE_INK });
    if (heads.length > 1 || ink.items[i].up) lowest = Math.max(lowest, stepY(g, lo) + TIE_INK);
    // The other half, at the start of the next line.
    if (next && next.sys !== sys && heads.length > 1)
      over.push({ sys: next.sys, x0: 0, x1: next.x, top: stepY(g, hi) - TIE_INK });
  });
  const highest = Math.min(g.staffTop, ...over.map((o) => o.top));
  let above = g.top + 2 - highest;
  b.items.forEach((it, i) => {
    if (!it.c) return;
    const { sys, x } = pos[i];
    const x1 = x - 6 + chordWidth(it.c);
    over.forEach((o) => {
      if (o.sys === sys && o.x0 < x1 && o.x1 > x - 6) above = Math.max(above, g.chordY + 6 - o.top);
    });
  });
  return { above: Math.max(0, Math.ceil(above)), below: Math.max(0, Math.ceil(lowest + 2 - g.top - H)) };
}
