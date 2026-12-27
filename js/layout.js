/**
 * @module layout
 * @description
 * **Layout** engine of a staff block: decides where each item goes (line and x),
 * where barlines fall, and where the add zone is. A block may hold several
 * staves (2.17): they are laid out together, one above the other, and the
 * notes that start at the same time are aligned.
 *
 * It is a pure function: same input, same output, no DOM. The SVG renderer
 * ({@link module:render-staff|render-staff}) **and** hit testing (the user's
 * tap, in {@link module:ui/staff/input|ui/staff/input}) both call
 * {@link module:layout.layout|layout} with the same parameters: they are
 * therefore consistent by construction.
 *
 * ## Algorithm
 *
 * 1. **Intrinsic widths**: each item gets a base width from its duration
 *    (proportional engraving: a whole note takes more room than an eighth),
 *    plus room for its accidentals, a note shifted beside the stem (chords),
 *    a dot or a long chord symbol.
 * 2. **Measures and columns**: the measures of every staff, merged
 *    ({@link module:score.scoreMeasures|scoreMeasures}). Inside a measure,
 *    every start time on any staff is a **column**, as wide as its widest
 *    item; the items of a column share their x. With one staff, a column is
 *    an item.
 * 3. **Line breaking**, greedy (*first-fit*) algorithm: a measure goes on the
 *    current line if it fits, otherwise it opens a new line. A measure is
 *    never split in two.
 * 4. **Justification**: each line is stretched by a factor
 *    `sc = availableWidth / usedWidth`, capped at 2.4 to avoid an absurd
 *    stretch. The last line is not stretched, unless the pattern ends with a
 *    final barline **and** the line is already more than 50% full. An
 *    overfull line (measure wider than the screen) is compressed (`sc < 1`).
 * 5. **Final positions** of items, barlines and start repeats.
 *
 * ## Format (2.24)
 *
 * A {@link LayoutFormat} chosen in Settings changes two steps:
 * - `spacing` scales the base widths of step 1 (accidentals, dots and chord
 *   symbols keep their room): narrower measures, more of them on a line;
 * - `perLine` caps the measures of a line in step 3: a line ends after
 *   `perLine` measures, or sooner when the next one does not fit (the notes
 *   never get squeezed). Each line then fills the width whatever the
 *   stretch, and the last line takes its share of the width (3 measures out
 *   of 4: three quarters).
 *
 * ## Vertical reference
 *
 * Each line (system) takes a band of height `SH`, the same for every line, split into one band
 * per staff; the y coordinates inside it are given by
 * {@link module:layout.geom|geom}.
 */

import { EPS, snap } from './util.js';
import { mlen, qlen, STEP_MIN, STEP_MAX, STEP_FIT } from './model.js';
import { headRoom, headsOf } from './noteheads.js';
import { partsOf, partView } from './parts.js';
import { HALF_SPACE, staffRoom, stemDirections, stepY } from './stems.js';
import { scoreMeasures, partEnd, endingSpans } from './score.js';

/**
 * How staves are laid out, chosen in Settings (2.24).
 * @typedef {Object} LayoutFormat
 * @property {number} spacing Factor on the base widths (1: normal).
 * @property {number} perLine Measures per line, or 0 for automatic.
 */

/** Format used when none is given. */
export const DEFAULT_FORMAT = Object.freeze({ spacing: 1, perLine: 0 });

/**
 * Spacings offered in Settings, loosest first.
 * @type {ReadonlyArray.<{key: string, spacing: number}>}
 */
export const SPACINGS = Object.freeze([
  Object.freeze({ key: 'loose', spacing: 1.25 }),
  Object.freeze({ key: 'normal', spacing: 1 }),
  Object.freeze({ key: 'tight', spacing: 0.8 }),
  Object.freeze({ key: 'tighter', spacing: 0.6 }),
]);

/** Measures per line offered in Settings (0: automatic). */
export const PER_LINE = Object.freeze([0, 2, 3, 4, 6, 8]);

/**
 * Format from the stored settings.
 * @param {{staffSpacing: (string|undefined), perLine: (number|undefined)}} meta Stored settings.
 * @returns {LayoutFormat}
 */
export function formatOf(meta) {
  const sp = SPACINGS.find((x) => x.key === meta.staffSpacing);
  return {
    spacing: sp ? sp.spacing : 1,
    perLine: PER_LINE.includes(meta.perLine) ? meta.perLine : 0,
  };
}

/**
 * Narrowest base width of an item once spaced: a head and a little air; more before an accidental
 * or ledger lines, which come close to the stem; more again for its own ledger lines.
 */
const MIN_BASE = 14;
const MIN_BEFORE = 18;
const MIN_LEDGER = 22;

/** Base width (px) per note value, before justification. */
const BASE_WIDTH = { w: 46, h: 34, q: 27, 8: 23, 16: 21 };

/** Width (px) of an item up to the end of its flag, stem up: the next accidental comes right after. */
const FLAG_END = 26;

/** Extra width (px) reserved after the measure depending on the barline type. */
const BAR_EXTRA = { double: 4, final: 6, rep: 14 };

/** Inner measure margins (px) before the first and after the last note. */
const PAD_L = 10;
const PAD_R = 8;

/** Width (px) reserved for the start repeat sign `‖:`. */
const REPEAT_START_W = 16;

/** Width (px) of a key signature accidental. */
export const KEY_ACC_W = 9;

/** Width (px) of the gap opened before the note where the insertion cursor is. */
export const INSERT_GAP = 34;

/** Maximum stretch factor of a justified line. */
const MAX_STRETCH = 2.4;

/** Room (px) on the left of every line for the brace joining several staves. */
export const BRACE_W = 14;

/** Room above the first staff for ending brackets (2.37), only in a block that has endings. */
const VOLTA_H = 18;
/** Height (px) of the band of a staff, and of a rhythm line, before room for high notes. */
const STAFF_H = 124;
const RHYTHM_H = 92;

/**
 * Computed position of an item.
 * @typedef {Object} ItemPos
 * @property {number} sys Line index.
 * @property {number} x X of the notehead (center).
 * @property {number} x0 Start of the item's horizontal zone (for taps).
 * @property {number} x1 End of that zone.
 */

/**
 * A line (system) of the block.
 * @typedef {Object} System
 * @property {number} start X where the music starts (after brace, clef and time signature).
 * @property {number} end X after the last measure.
 * @property {number} used Natural width taken (before justification).
 * @property {number} firstMeasure Number (from 1) of the first measure, shown at the start of the line.
 * @property {Array.<{m: ScoreColumns, w: number}>} ms Measures placed on the line.
 */

/**
 * Layout of one staff of the block.
 * @typedef {Object} PartLayout
 * @property {boolean} rh Rhythm line (a single staff line, no pitches).
 * @property {ItemPos[]} pos One position per item, same index as the staff's `items`.
 * @property {number} padTop Room added at the top of the staff's band for very high notes (2.8.2) and
 *   for what would touch the chord symbols (2.40.8).
 * @property {number} off Top of the staff's band, from the top of the line (system).
 * @property {number} H Height of the staff's band.
 */

/**
 * Result of the layout.
 * @typedef {Object} Layout
 * @property {Array.<PartLayout>} parts One per staff, from the top.
 * @property {number} part Staff being edited (the one the cursor, the add zone and `pos` refer to).
 * @property {boolean} rh `parts[part].rh`.
 * @property {ItemPos[]} pos `parts[part].pos`.
 * @property {number} padTop `parts[part].padTop`.
 * @property {System[]} systems
 * @property {Array.<{sys:number, x:number, type:string}>} bars End-of-measure barlines.
 * @property {Array.<{sys:number, x0:number, x1:number}>} mrects Place of each measure (2.8.4), in written order.
 * @property {Array.<{sys:number, x:number}>} starts Start repeats.
 * @property {Array.<VoltaSegment>} voltas Pieces of ending brackets, one per line crossed (2.37).
 * @property {number} ksw Key signature width (0 without a key signature); the widest of the staves.
 * @property {number} left Room on the left of every line (the brace, with several staves).
 * @property {?number} insertSys Line of the insertion cursor (if it is placed before a note).
 * @property {?number} insertX X of the insertion cursor, `null` if it is at the end of the staff.
 * @property {number} insertW Width of the gap opened for the cursor: less than {@link INSERT_GAP}
 *   on a compressed line.
 * @property {number} appendSys Line of the add zone.
 * @property {number|null} appendX X of the add zone, `null` if the pattern
 *   ends with a final barline.
 * @property {boolean} appendGap The add zone is a narrow gap among the notes of the other staves
 *   (the staff being edited is shorter than they are), not the end of the line.
 * @property {number} appendW Width of that gap (0 at the end of the line).
 * @property {boolean} ended The last measure ends with a final barline.
 * @property {number} SH Height of a line in px (every staff).
 * @property {number} height Total height in px.
 * @property {number} ML Capacity of a measure in quarter notes.
 */

/**
 * A measure ready to be placed: its columns.
 * @typedef {Object} ScoreColumns
 * @property {module:score~ScoreMeasure} sm The merged measure.
 * @property {Array.<Column>} cols Columns, by start time.
 */

/**
 * A column: what starts at the same time on every staff.
 * @typedef {Object} Column
 * @property {number} on Start, in quarter notes from the start of the measure.
 * @property {number} w Natural width (px), gap included.
 * @property {number} left Room left of the heads (accidentals), the widest of the column.
 * @property {number} right Room from there to the next column, the widest of the column.
 * @property {boolean} reach Something reaches left of a plain head: accidental, ledger line, whole note.
 * @property {number} gap Gap opened before the column (insertion cursor or add zone), 0 if none.
 * @property {Array.<{k: number, i: number, end: number}>} items Items of the column: staff, index,
 *   and when the item ends (quarter notes from the start of the measure).
 */

/**
 * Has the item ledger lines?
 * @param {module:model~StaffItem} it
 * @returns {boolean}
 */
const hasLedger = (it) => headsOf(it).some((h) => h.s <= -2 || h.s >= 10);

/**
 * Natural width (px) of an item, on the left (accidentals, shifted head) and from there on.
 * @param {module:model~StaffItem} it
 * @param {boolean} rh Rhythm line (no accidentals).
 * @param {number} spacing Factor on the base width (see {@link LayoutFormat}).
 * @param {{up: boolean, beamed: boolean}} stem
 * @returns {{left: number, right: number}}
 */
function itemWidth(it, rh, spacing, { up, beamed }) {
  const room = headRoom(it, rh, up);
  let right = Math.max(!rh && hasLedger(it) ? MIN_LEDGER : MIN_BASE, BASE_WIDTH[it.d] * spacing) + room.right;
  if (it.dot) right += 8;
  // The flag of an upward stem, on its right.
  if (up && !beamed && (it.d === '8' || it.d === '16')) right = Math.max(right, FLAG_END + room.right);
  if (it.c) right = Math.max(right, chordWidth(it.c)); // the chord symbol must not run into the next one
  return { left: room.left, right };
}

/**
 * Room (px) a chord symbol takes, from the left of its text to the next one.
 * @param {string} c
 * @returns {number}
 */
const chordWidth = (c) => c.length * 8 + 10;

/**
 * X where the music starts: the 1st line carries the clef, key signature AND
 * time signature, the following ones the clef and key signature.
 * @param {boolean} rh Only rhythm lines (narrower clef).
 * @param {boolean} isFirst
 * @param {number} ksw Key signature width.
 * @param {number} left Room for the brace.
 * @returns {number}
 */
function systemStart(rh, isFirst, ksw, left) {
  if (isFirst) return left + (rh ? 46 : 64) + ksw;
  return left + (rh ? 30 : 44) + ksw;
}

/**
 * Key signature width (px) of a staff.
 * @param {module:model~StaffPart} p
 * @returns {number}
 */
function keySigWidth(p) {
  const n = p.clef === 'rhythm' ? 0 : Math.abs(p.ks || 0);
  return n ? n * KEY_ACC_W + 4 : 0;
}

/**
 * Natural width of a measure: margins, optional repeat sign, columns, and
 * room for the closing barline.
 * @param {ScoreColumns} mc
 * @returns {number}
 */
function measureWidth(mc) {
  const content = mc.cols.reduce((sum, c) => sum + c.w, 0);
  return PAD_L + (mc.sm.rs ? REPEAT_START_W : 0) + content + PAD_R + (BAR_EXTRA[mc.sm.type] || 0);
}

/**
 * Step 2: the columns of each measure.
 *
 * Two gaps may be opened, both on the staff being edited: before the item
 * where the insertion cursor is (`gapAt`), and where its next note will go
 * when another staff already has notes there (`tail`, see {@link appendTarget}).
 *
 * @param {module:model~StaffBlock} b
 * @param {Array.<module:score~ScoreMeasure>} measures
 * @param {Array.<module:model~StaffPart>} parts
 * @param {number} ka Staff being edited.
 * @param {?number} gapAt Insertion cursor before this item of staff `ka`.
 * @param {?{m: number, on: number}} tail Narrow add zone.
 * @param {number} spacing Factor on the base widths.
 * @returns {Array.<ScoreColumns>}
 */
function buildColumns(b, measures, parts, ka, gapAt, tail, spacing) {
  const stems = parts.map((_, k) => stemDirections(partView(b, k)));
  return measures.map((sm, mi) => {
    /** @type {Map.<number, Column>} */
    const byOn = new Map();
    const colAt = (on) => {
      const key = Math.round(on * 96);
      if (!byOn.has(key)) byOn.set(key, { on, w: 0, left: 0, right: 0, reach: false, gap: 0, items: [] });
      return byOn.get(key);
    };
    sm.parts.forEach((pm, k) => {
      if (!pm) return;
      const rh = parts[k].clef === 'rhythm';
      pm.idx.forEach((i, j) => {
        const it = parts[k].items[i];
        const col = colAt(pm.on[j]);
        col.items.push({ k, i, end: snap(pm.on[j] + qlen(it)) });
        const w = itemWidth(it, rh, spacing, stems[k][i]);
        col.left = Math.max(col.left, w.left);
        col.right = Math.max(col.right, w.right);
        if (w.left || it.d === 'w' || (!rh && hasLedger(it))) col.reach = true;
        if (k === ka && i === gapAt) col.gap = INSERT_GAP;
      });
    });
    if (tail && tail.m === mi) colAt(tail.on).gap = INSERT_GAP;
    const cols = [...byOn.values()].sort((p, q) => p.on - q.on);
    cols.forEach((c, j) => {
      if (cols[j + 1]?.reach) c.right = Math.max(c.right, MIN_BEFORE);
    });
    cols.forEach((c) => (c.w = c.left + c.right + c.gap));
    return { sm, cols };
  });
}

/**
 * Where the add zone of the staff being edited goes: at the end of the block
 * (`null`), or as a narrow gap at the place of its next note, when the other
 * staves already have notes from there on.
 * @param {Array.<module:score~ScoreMeasure>} measures
 * @param {number} ka
 * @param {number} ML
 * @returns {?{m: number, on: number}}
 */
function appendTarget(measures, ka, ML) {
  if (measures.length === 0 || measures[0].parts.length < 2) return null;
  const end = partEnd(measures, ka, ML);
  if (end.m >= measures.length) return null;
  const busyHere = measures[end.m].parts.some(
    (pm, k) => pm && k !== ka && pm.on.some((on) => on >= end.on - EPS),
  );
  const busyAfter = measures.slice(end.m + 1).some((m) => m.parts.some(Boolean));
  return busyHere || busyAfter ? end : null;
}

/**
 * Step 3: line breaking, greedy (*first-fit*) algorithm. A measure goes on
 * the current line if it fits, otherwise it opens a new line. With a number
 * of measures per line, a line also ends after `perLine` measures.
 * @param {Array.<ScoreColumns>} measures
 * @param {number} W
 * @param {function(boolean): number} startOf Start of a line (`true` for the first).
 * @param {number} perLine Measures per line, 0 for automatic.
 * @returns {System[]}
 */
function breakIntoSystems(measures, W, startOf, perLine) {
  const systems = [];
  const open = () => {
    const sys = { start: startOf(systems.length === 0), ms: [], used: 0, end: 0, firstMeasure: 1 };
    systems.push(sys);
    return sys;
  };
  let sys = open();
  measures.forEach((m) => {
    const w = measureWidth(m);
    const avail = W - sys.start - 4;
    const full = sys.used + w > avail || (perLine > 0 && sys.ms.length >= perLine);
    if (sys.ms.length && full) sys = open();
    sys.ms.push({ m, w });
    sys.used += w;
  });
  return systems;
}

/**
 * Stretch factor of a line (step 4, justification).
 * - overfull line: compress (`< 1`);
 * - full non-final line: stretch to the edge, at most ×{@link MAX_STRETCH};
 * - last line: natural width, except at the end of a pattern more than 50%
 *   full, or a `justify` block (practice): the last line is then stretched
 *   like the others (at most ×{@link MAX_STRETCH}).
 * @param {System} sys
 * @param {number} W
 * @param {boolean} isLast
 * @param {boolean} ended The pattern ends with a final barline.
 * @param {boolean} [justify=false] Stretch the last line too, like the others.
 * @param {number} [perLine=0] Measures per line: every line fills the width
 *   without cap, the last one its share.
 * @returns {number}
 */
function stretchFactor(sys, W, isLast, ended, justify = false, perLine = 0) {
  const avail = W - sys.start - 4;
  if (sys.used > avail) return avail / sys.used;
  if (perLine && sys.used > 0) {
    const share = isLast ? Math.min(1, sys.ms.length / perLine) : 1;
    return Math.max(1, (avail * share) / sys.used);
  }
  if (!isLast && sys.used > 0) return Math.min(avail / sys.used, MAX_STRETCH);
  if (isLast && justify && sys.used > 0) return Math.min(avail / sys.used, MAX_STRETCH);
  if (isLast && ended && sys.used > avail * 0.5) return avail / sys.used;
  return 1;
}

/**
 * Steps 4 and 5: justification of each line and computation of the
 * positions of items, barlines and start repeats. Also fills in each line's
 * `end` and `firstMeasure`.
 *
 * An item's zone (for taps) runs from its column to the column where it ends
 * (or to the end of the measure's columns).
 *
 * @param {System[]} systems
 * @param {Array.<module:model~StaffPart>} parts
 * @param {number} W
 * @param {boolean} ended
 * @param {boolean} justify
 * @param {?{m: number, on: number}} tail Narrow add zone.
 * @param {number} perLine Fixed measures per line, 0 for automatic.
 * @returns {{pos: Array.<ItemPos[]>, bars: Array.<{sys: number, x: number, type: string}>, starts: Array.<{sys: number, x: number}>, measureCount: number, mrects: Array.<{sys: number, x0: number, x1: number}>, insert: ?{sys: number, x: number, w: number}, tailAt: ?{sys: number, x: number, w: number}}}
 */
function placeSystems(systems, parts, W, ended, justify, tail, perLine) {
  const pos = parts.map(() => []);
  let insert = null;
  let tailAt = null;
  const bars = [];
  const starts = [];
  const mrects = [];
  let measureCount = 0;
  systems.forEach((sys, si) => {
    const sc = stretchFactor(sys, W, si === systems.length - 1, ended, justify, perLine);
    sys.firstMeasure = measureCount + 1;
    let x = sys.start;
    sys.ms.forEach(({ m: mc }) => {
      const mi = measureCount;
      measureCount++;
      const measureX = x;
      x += PAD_L * sc;
      if (mc.sm.rs) {
        starts.push({ sys: si, x: measureX + 2 });
        x += REPEAT_START_W * sc;
      }
      /** Last item placed on each staff, waiting for the end of its zone. */
      const open = parts.map(() => null);
      mc.cols.forEach((col) => {
        const colStart = x;
        open.forEach((o, k) => {
          if (o && col.on >= o.end - EPS) {
            o.p.x1 = colStart;
            open[k] = null;
          }
        });
        let w = col.w * sc;
        if (col.gap) {
          // Insertion cursor or add zone before this column: open a gap.
          const gap = col.gap * Math.min(1, sc);
          const at = { sys: si, x: x + gap / 2, w: gap };
          const isTail = !!tail && tail.m === mi && Math.abs(col.on - tail.on) < EPS;
          if (isTail) tailAt = at;
          else insert = at;
          x += gap;
          w -= gap;
        }
        const headOffset = (col.left + 8) * Math.min(1, sc);
        col.items.forEach(({ k, i, end }) => {
          const p = { sys: si, x: x + headOffset, x0: x, x1: x + w };
          pos[k][i] = p;
          open[k] = { p, end };
        });
        x += w;
      });
      open.forEach((o) => o && (o.p.x1 = x));
      x += (PAD_R + (BAR_EXTRA[mc.sm.type] || 0)) * sc;
      if (mc.sm.full) bars.push({ sys: si, x, type: mc.sm.type || 'single' });
      mrects.push({ sys: si, x0: measureX, x1: x });
    });
    sys.end = x;
  });
  return { pos, bars, starts, measureCount, insert, tailAt, mrects };
}

/**
 * Vertical bands of the staves. Each one grows upward for very high notes (above E6 in treble
 * clef), and both ways for whatever would otherwise touch its chord symbols, the staff below or the
 * ending brackets of the next line ({@link module:stems.staffRoom|staffRoom}, 2.40.8).
 * @param {module:model~StaffBlock} b
 * @param {Array.<ItemPos[]>} pos
 * @param {number} [top=0] Room above the first staff (ending brackets, 2.37).
 * @returns {Array.<{rh: boolean, padTop: number, off: number, H: number}>}
 */
function bands(b, pos, top = 0) {
  let off = top;
  return partsOf(b).map((p, k) => {
    const rh = p.clef === 'rhythm';
    const plain = rh ? RHYTHM_H : STAFF_H;
    const room = staffRoom(partView(b, k), pos[k], bandGeom(rh, 0, 0), plain, chordWidth);
    const hi = rh ? 0 : Math.max(0, ...p.items.flatMap((it) => headsOf(it).map((h) => h.s)));
    const padTop = Math.max(room.above, (hi - STEP_FIT) * HALF_SPACE);
    const band = { rh, padTop, off, H: plain + padTop + room.below };
    off += band.H;
    return band;
  });
}

/**
 * A piece of an ending bracket on one line (2.37).
 * @typedef {Object} VoltaSegment
 * @property {number} sys Line.
 * @property {number} x0 Left end.
 * @property {number} x1 Right end.
 * @property {1|2} n Ending number.
 * @property {boolean} first First piece: left hook and number.
 * @property {boolean} close Last piece of a closed ending: right hook.
 */

/**
 * Cuts the ending brackets at line breaks.
 * @param {Array.<module:score~EndingSpan>} spans
 * @param {Array.<{sys:number, x0:number, x1:number}>} mrects Place of each measure.
 * @returns {Array.<VoltaSegment>}
 */
function voltaSegments(spans, mrects) {
  /** @type {Array.<VoltaSegment>} */
  const out = [];
  spans.forEach((sp) => {
    let cur = null;
    for (let m = sp.from; m <= sp.to && mrects[m]; m++) {
      const r = mrects[m];
      if (cur && cur.sys === r.sys) cur.x1 = r.x1;
      else {
        cur = { sys: r.sys, x0: r.x0, x1: r.x1, n: sp.n, first: !cur, close: false };
        out.push(cur);
      }
    }
    if (cur) cur.close = sp.closed;
  });
  return out;
}

/**
 * Lays out a staff block (every staff).
 *
 * @param {module:model~StaffBlock} b Staff block.
 * @param {number} W Available width in px.
 * @param {boolean} [active=false] Block being edited: an add zone wide enough
 *   is then guaranteed, even if it means opening a new empty line.
 * @param {?number} [insertAt=null] Insertion cursor placed before this item of
 *   the staff being edited: a gap of {@link INSERT_GAP} px is opened there
 *   (Write mode).
 * @param {number} [part=0] Staff being edited (2.17).
 * @param {LayoutFormat} [fmt] Spacing and measures per line (2.24).
 * @returns {Layout}
 */
export function layout(b, W, active = false, insertAt = null, part = 0, fmt = DEFAULT_FORMAT) {
  const spacing = fmt.spacing > 0 ? fmt.spacing : 1;
  const perLine = Number.isInteger(fmt.perLine) && fmt.perLine > 0 ? fmt.perLine : 0;
  const parts = partsOf(b);
  const ka = Math.max(0, Math.min(parts.length - 1, part));
  const items = parts[ka].items;
  const gapAt = insertAt != null && insertAt >= 0 && insertAt < items.length ? insertAt : null;
  const ML = mlen(b.time);
  const measures = scoreMeasures(b);
  const ended = measures.length > 0 && measures[measures.length - 1].type === 'final';
  const tail = active ? appendTarget(measures, ka, ML) : null;
  const columns = buildColumns(b, measures, parts, ka, gapAt, tail, spacing);

  const ksw = Math.max(...parts.map(keySigWidth));
  const left = parts.length > 1 ? BRACE_W : 0;
  const allRh = parts.every((p) => p.clef === 'rhythm');
  const startOf = (first) => systemStart(allRh, first, ksw, left);
  const systems = breakIntoSystems(columns, W, startOf, perLine);
  const { pos, bars, starts, measureCount, insert, tailAt, mrects } = placeSystems(
    systems,
    parts,
    W,
    ended,
    !!b.justify,
    tail,
    perLine,
  );

  // Add zone: after the last measure, or on a new empty line
  // if there is not enough room left (only while editing).
  let appendX;
  let appendSys;
  if (tailAt) {
    appendX = tailAt.x;
    appendSys = tailAt.sys;
  } else {
    let last = systems[systems.length - 1];
    if (active && !ended && W - last.end < 48) {
      last = { start: startOf(false), ms: [], used: 0, end: 0, firstMeasure: measureCount + 1 };
      last.end = last.start;
      systems.push(last);
    }
    appendX = ended ? null : last.ms.length ? last.end + 8 : last.start + 6;
    appendSys = systems.length - 1;
  }

  const spans = endingSpans(measures);
  const bandList = bands(b, pos, spans.length ? VOLTA_H : 0);
  const lastBand = bandList[bandList.length - 1];
  const SH = lastBand.off + lastBand.H;
  /** @type {Array.<PartLayout>} */
  const partLayouts = bandList.map((band, k) => ({ ...band, pos: pos[k] }));
  return {
    parts: partLayouts,
    part: ka,
    rh: partLayouts[ka].rh,
    pos: partLayouts[ka].pos,
    padTop: partLayouts[ka].padTop,
    systems,
    bars,
    mrects,
    starts,
    voltas: voltaSegments(spans, mrects),
    ksw,
    left,
    insertSys: insert ? insert.sys : null,
    insertX: insert ? insert.x : null,
    insertW: insert ? insert.w : 0,
    appendSys,
    appendX,
    appendGap: !!tailAt,
    appendW: tailAt ? tailAt.w : 0,
    ended,
    SH,
    height: systems.length * SH,
    ML,
  };
}

/**
 * Vertical references of a staff on a line.
 * @typedef {Object} SystemGeom
 * @property {number} top Top of the staff's band.
 * @property {number} chordY Baseline of chord symbols.
 * @property {number} staffTop Y of the 5th line (top).
 * @property {number} staffBottom Y of the 1st line (bottom); `s = 0` here.
 * @property {number} mid Middle line (3rd line), pivot for stem direction.
 * @property {number} [line] Single line of a rhythm line.
 */

/**
 * Reference y coordinates of staff `k` on line `si`.
 * @param {Layout} L
 * @param {number} si Line index.
 * @param {number} [k=L.part] Staff index (the one being edited by default).
 * @returns {SystemGeom}
 */
export function geom(L, si, k = L.part) {
  const band = L.parts[k] || L.parts[0];
  return bandGeom(band.rh, si * L.SH + band.off, band.padTop);
}

/**
 * Reference y coordinates of a staff in its band.
 * @param {boolean} rh Rhythm line.
 * @param {number} top Top of the band.
 * @param {number} padTop Room added there.
 * @returns {SystemGeom}
 */
function bandGeom(rh, top, padTop) {
  if (rh) {
    const ly = top + 56 + padTop;
    return { top, chordY: top + 20, staffTop: ly, staffBottom: ly, mid: ly, line: ly };
  }
  const st = top + 46 + padTop;
  return { top, chordY: top + 20, staffTop: st, staffBottom: st + 40, mid: st + 20 };
}

/**
 * Which line and which staff a y falls on.
 * @param {Layout} L
 * @param {number} y From the top of the drawing.
 * @returns {{sys: number, k: number}}
 */
export function bandAt(L, y) {
  const sys = Math.max(0, Math.min(L.systems.length - 1, Math.floor(y / L.SH)));
  const inner = y - sys * L.SH;
  let k = L.parts.findIndex((p) => inner >= p.off && inner < p.off + p.H);
  if (k < 0) k = inner < L.parts[0].off ? 0 : L.parts.length - 1;
  return { sys, k };
}

/** Width (px) of the clef zone, at the start of each line: a tap there opens the staff menu. */
const CLEF_ZONE = 30;
/** Room (px) on the left of the add zone at the end of the staff. */
const APPEND_LEFT = 14;

/**
 * Where a note can be written with the finger, in a line: the gap of the cursor, or of the add
 * zone, or everything after the last note. Shared by the hit test and the drag zones.
 * @param {Layout} L
 * @param {'insert'|'append'} zone
 * @returns {?{sys: number, x0: number, x1: number}} `null` without such a zone. `x1` may be infinite.
 */
export function writeZone(L, zone) {
  const x = zone === 'insert' ? L.insertX : L.appendX;
  if (x == null) return null;
  const sys = zone === 'insert' ? L.insertSys : L.appendSys;
  const w = zone === 'insert' ? L.insertW : L.appendW;
  // A little wider than the gap drawn, without reaching the next note.
  const half = (w / 2) * (1 + 4 / INSERT_GAP);
  return w ? { sys, x0: x - half, x1: x + half } : { sys, x0: x - APPEND_LEFT, x1: Infinity };
}

/**
 * What a tap touches (layout units).
 * @typedef {Object} Hit
 * @property {number} sys Line.
 * @property {number} k Staff.
 * @property {SystemGeom} g Geometry of the staff **being edited** on that line.
 * @property {boolean} mine The staff touched is the one being edited.
 * @property {number} hit Item touched on the staff being edited, -1 if none.
 * @property {boolean} inInsert In the gap of the insertion cursor.
 * @property {boolean} inAppend In the add zone.
 * @property {boolean} onClef On the clef, at the start of the line.
 */

/**
 * Hit testing: what is at a point of the drawing.
 * @param {Layout} L
 * @param {number} x
 * @param {number} y
 * @returns {Hit}
 */
export function hitAt(L, x, y) {
  const { sys, k } = bandAt(L, y);
  const mine = k === L.part;
  const within = (z) => mine && !!z && z.sys === sys && x >= z.x0 && x <= z.x1;
  return {
    sys,
    k,
    g: geom(L, sys),
    mine,
    hit: mine ? L.pos.findIndex((p) => p.sys === sys && x >= p.x0 && x < p.x1) : -1,
    inInsert: within(writeZone(L, 'insert')),
    inAppend: within(writeZone(L, 'append')),
    onClef: x < L.left + CLEF_ZONE,
  };
}

/**
 * Y of a position `s` (notehead) on the staff with geometry `g`.
 * On a rhythm line, every note is on the line.
 * @param {Layout} _L
 * @param {SystemGeom} g
 * @param {number} s
 * @returns {number}
 */
export function yOfStep(_L, g, s) {
  return stepY(g, s);
}

/**
 * Vertical hit testing: position `s` closest to a tapped y.
 * Bounded to [{@link module:model.STEP_MIN|STEP_MIN}, {@link module:model.STEP_MAX|STEP_MAX}].
 * @param {SystemGeom} g
 * @param {number} y
 * @returns {number}
 */
export function stepFromY(g, y) {
  return Math.max(STEP_MIN, Math.min(STEP_MAX, Math.round((g.staffBottom - y) / HALF_SPACE)));
}
