/**
 * @module ui/staff/input
 * @description
 * **Taps on the staff** and **input modes** (2.5), modeled on MuseScore's
 * "N" mode:
 *
 * - **Write**: the palette sets the next note; tapping a note puts the
 *   insertion cursor before it; the blue zone inserts a note.
 * - **Edit**: tapping a note selects it; the palette changes it; tapping
 *   higher or lower moves it.
 *
 * **Dragging** (2.8.2): fingers are not always precise. In the insertion zone
 * (Write) or on the selected note (Edit), the note follows the finger as long
 * as it stays down: you hear it change pitch, and a bubble above the finger
 * shows its name. It is placed when the finger lifts. Elsewhere, nothing
 * changes: the page can be scrolled from the staff.
 *
 * After any insertion, the staff is fitted back into measures
 * ({@link module:ui/staff/shared.refit|refit}): a note that overflows is
 * split at the barline and tied.
 *
 * **Chords** (2.17): with the palette's "+♪" on, a tap adds a note to the
 * target note (the one before the cursor, or the selected one) at the tapped
 * pitch, or removes the note already there.
 *
 * **Several staves** (2.17): a tap on another staff of the block makes it the
 * staff being edited; a tap on a clef opens the staff menu
 * ({@link module:ui/staff/part-menu|ui/staff/part-menu}).
 */

import { t } from '../../i18n.js';
import { state, touch } from '../state.js';
import { chainStart, chainEnd } from '../../measure-fit.js';
import { layout, geom, stepFromY, bandAt, INSERT_GAP } from '../../layout.js';
import { pushSnapshot, discardSnapshot } from '../../history.js';
import { pitchName, stepForDegree } from '../../pitch.js';
import * as audio from '../../audio.js';
import { setActive } from '../blocks.js';
import {
  hooks,
  clampCursor,
  refit,
  flash,
  insertIndex,
  activePart,
  activeStaff,
  targetIndex,
} from './shared.js';
import { closeChord } from './chord.js';
import { openPartMenu } from './part-menu.js';
import { partView } from '../../parts.js';
import { STEP_MIN, STEP_MAX } from '../../model.js';
import { toggleHead, moveHeads, moveHead, copyHeads, headsOf, headNear } from '../../noteheads.js';
import { drawnScale, staffFormat } from '../staff-size.js';

/** Width (px) of the clef zone, at the start of each line: a tap there opens the staff menu. */
const CLEF_ZONE = 30;

/**
 * Item to insert, built from the input settings.
 * @param {module:model~StaffBlock} b
 * @param {boolean} rh Rhythm line (no pitch).
 * @param {number} s Staff position of the note (tapped, or typed on a keyboard).
 * @param {number} at Insertion index.
 * @returns {module:model~StaffItem}
 */
function newItem(b, rh, s, at) {
  const inp = state.input;
  /** @type {module:model~StaffItem} */
  const it = { d: inp.d };
  if (inp.dot) it.dot = true;
  if (inp.tup) it.tup = 3;
  const prev = b.items[at - 1];
  // A tie starting from the previous note was aimed at the old neighbor:
  // it no longer makes sense if another note is inserted between the two.
  if (prev && prev.tie && !(inp.tie && !inp.rest)) delete prev.tie;
  if (inp.rest) {
    it.r = true;
  } else if (inp.tie && prev && !prev.r) {
    // Tied note: same pitch(es) as the previous one, the tapped position is ignored.
    prev.tie = true;
    if (!rh) copyHeads(prev, it);
  } else if (!rh) {
    it.s = s;
    if (inp.acc != null) it.a = inp.acc;
  }
  if (inp.rs) it.rs = true;
  if (inp.end) it.end = inp.end;
  return it;
}

/**
 * Inserts a note (or a rest) with the input settings, at position `at`, then
 * fits the staff back into measures. A triplet that would cross a barline is
 * refused (message in the palette).
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} b
 * @param {boolean} rh Rhythm line (no pitch).
 * @param {number} s Staff position of the note.
 * @param {number} at
 * @returns {number} Index of the inserted note (first piece), -1 if refused.
 */
function insertNote(n, b, rh, s, at) {
  const before = b.items.map((it) => ({ ...it }));
  const cursorBefore = state.cursor;
  pushSnapshot(n);
  const it = newItem(b, rh, s, at);
  b.items.splice(at, 0, it);
  // The cursor stays right after the inserted note: you can keep going.
  if (state.cursor != null) state.cursor = at + 1;
  const res = refit(b);
  const idx = res.startOf[at];
  if (it.tup && res.tupCross.has(idx)) {
    b.items = before;
    state.cursor = cursorBefore;
    discardSnapshot(n);
    flash(t('hint.tripletBar'));
    return -1;
  }
  // "Single use" settings consumed; triplet and rest stay on.
  const inp = state.input;
  inp.acc = null;
  inp.rs = false;
  inp.end = 0;
  inp.tie = false;
  touch(n);
  audio.previewItem(b, idx);
  return idx;
}

/**
 * Puts note `h` (and the notes tied to it) at position `s`, without undo or
 * save. A chord moves as a whole. A tie joins two notes of the same pitch:
 * moving a note breaks the tie coming into it, and drags along the notes tied
 * to it.
 * @param {module:model~StaffBlock} b
 * @param {number} h Index of the note.
 * @param {number} s New position of its own note.
 */
function setStep(b, h, s) {
  moveHeads(b.items[h], s);
  const prev = b.items[h - 1];
  if (prev && prev.tie) delete prev.tie;
  for (let k = h; b.items[k] && b.items[k].tie && b.items[k + 1] && !b.items[k + 1].r; k++)
    copyHeads(b.items[k], b.items[k + 1]);
}

/**
 * Where a tap lands: line, staff, item touched, insertion zones. Redoes the
 * layout with the same width, staff and cursor as the render; `x` and `y` are
 * in layout units (the staff may be drawn larger, see ui/staff-size).
 * @param {module:model~StaffBlock} block The whole block.
 * @param {HTMLElement} wrap
 * @param {number} cx X in the window.
 * @param {number} cy Y in the window.
 */
function hitTest(block, wrap, cx, cy) {
  const r = wrap.getBoundingClientRect();
  const W = wrap._W || wrap.clientWidth;
  const zoom = drawnScale(wrap, W);
  const x = (cx - r.left) / zoom;
  const y = (cy - r.top) / zoom;
  const write = state.mode === 'write';
  const ka = activePart(block);
  const b = partView(block, ka);
  const L = layout(block, W, true, write ? state.cursor : null, ka, staffFormat());
  const { sys: si, k } = bandAt(L, y);
  const g = geom(L, si);
  const mine = k === ka;
  const hit = mine
    ? b.items.findIndex((it, i) => L.pos[i].sys === si && x >= L.pos[i].x0 && x < L.pos[i].x1)
    : -1;
  const half = INSERT_GAP / 2 + 2;
  const inAppend =
    mine &&
    L.appendX != null &&
    si === L.appendSys &&
    (L.appendGap ? Math.abs(x - L.appendX) <= half : x >= L.appendX - 14);
  const inInsert = mine && L.insertX != null && si === L.insertSys && Math.abs(x - L.insertX) <= half;
  const onClef = x < L.left + CLEF_ZONE;
  return { x, y, top: r.top, zoom, L, g, k, mine, onClef, hit, inAppend, inInsert };
}

/**
 * Chord mode, Edit mode (2.34): a tap picks a note of a chord (no note is
 * added or removed there), selecting the chord if it was not.
 * @param {module:model~StaffBlock} b The staff being edited.
 * @param {ReturnType<hitTest>} ht
 * @returns {?number} Position of the note picked, `null` otherwise.
 */
function pickHead(b, ht) {
  if (ht.hit < 0) return null;
  const h = chainStart(b.items, ht.hit);
  const was = state.sel;
  state.sel = h;
  state.head = null;
  const it = b.items[h];
  const head = it.r || ht.L.rh ? null : headNear(it, stepFromY(ht.g, ht.y));
  if (!head) {
    if (was === h && !it.r && !ht.L.rh) flash(t('hint.stackPick'));
    audio.previewItem(b, h);
    return null;
  }
  state.head = head.s;
  audio.previewItem(b, h);
  return head.s;
}

/**
 * Chord mode (2.17): a tap adds a note at the tapped pitch to the target note
 * (every piece of it, when it is split at a barline), or removes the note
 * already there. A tap on another note makes it the target.
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} b The staff being edited.
 * @param {ReturnType<hitTest>} ht
 * @returns {?number} Position of the note added (it can then be dragged), `null` otherwise.
 */
function stackTap(n, b, ht) {
  const target = targetIndex(b);
  if (ht.hit >= 0 && chainStart(b.items, ht.hit) !== target) {
    const h = chainStart(b.items, ht.hit);
    if (state.mode === 'edit') state.sel = h;
    else state.cursor = chainEnd(b.items, h) + 1 < b.items.length ? chainEnd(b.items, h) + 1 : null;
    audio.previewItem(b, h);
    return null;
  }
  if (target < 0) return null;
  const first = b.items[target];
  if (ht.L.rh || first.r) {
    flash(t(ht.L.rh ? 'hint.stackRhythm' : 'hint.stackRest'));
    return null;
  }
  const s = stepFromY(ht.g, ht.y);
  pushSnapshot(n);
  const acc = state.input.acc;
  let done = null;
  for (let i = target; i <= chainEnd(b.items, target); i++) done = toggleHead(b.items[i], s, acc) ?? done;
  if (done === 'added' || done === 'removed') {
    state.input.acc = null;
    touch(n);
    audio.previewItem(b, target);
    return done === 'added' ? s : null;
  }
  discardSnapshot(n);
  flash(t(done === 'full' ? 'hint.stackFull' : 'hint.stackLast'));
  return null;
}

/**
 * Chord mode, finger down (2.33.1): the tap is handled at once (add, remove,
 * change target); a note just added can then be dragged like any note just
 * written.
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} block
 * @param {module:model~StaffBlock} b Staff edited.
 * @param {ReturnType<hitTest>} ht
 * @returns {{drag: ?Object, consumed: boolean}}
 */
function stackGesture(n, block, b, ht) {
  const edit = state.mode === 'edit';
  const s = edit ? pickHead(b, ht) : stackTap(n, b, ht);
  hooks.redraw(block.id);
  if (s == null) return { drag: null, consumed: true };
  // Edit mode: the note picked moves (one undo for the gesture).
  if (edit) pushSnapshot(n);
  const h = targetIndex(b);
  return {
    drag: { h, head: true, g: ht.g, top: ht.top, zoom: ht.zoom, s, start: s, fresh: !edit },
    consumed: true,
  };
}

/**
 * Handles a tap on the staff.
 *
 * 1. Activates the block if it was not active (and closes any keyboard).
 * 2. Redoes the layout with the same width and cursor as the render, then
 *    converts the coordinates: line = `floor(y / lineHeight)`, item = the one
 *    whose interval `[x0, x1)` contains x, pitch =
 *    {@link module:layout.stepFromY|stepFromY}.
 * 3. **Write mode**:
 *    - **blue zone** (at the cursor, or at the end of the staff): inserts a
 *      note with the input settings, at the tapped pitch;
 *    - **a note**: puts the cursor just before it (nothing is changed);
 *    - **end of staff**, when the cursor is in the middle: brings the cursor
 *      back there.
 * 4. **Edit mode**:
 *    - **the note already selected**: moves it to the tapped pitch;
 *    - **another note**: selects it;
 *    - elsewhere: deselects.
 *
 * A note split by a barline is handled as a whole: it is selected, or the
 * cursor placed, always on its first piece.
 *
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} b
 * @param {MouseEvent} e
 */
function staffTap(n, block, e) {
  const wasActive = state.activeId === block.id;
  if (!wasActive) {
    setActive(block.id);
    const ae = /** @type {HTMLElement} */ (document.activeElement);
    if (ae && ae.blur && ae !== document.body) ae.blur();
  }
  const wrap = /** @type {HTMLElement} */ (e.currentTarget);
  const ht = hitTest(block, wrap, e.clientX, e.clientY);
  const { y, L, g, hit, inAppend, inInsert } = ht;

  // Another staff of the block, or a clef: change the staff being edited.
  if (!ht.mine || (ht.onClef && wasActive)) {
    if (!ht.mine) selectPart(block, ht.k);
    if (ht.onClef && wasActive) openPartMenu(block, ht.k);
    hooks.redraw(block.id);
    return;
  }
  const b = partView(block, ht.k);
  clampCursor(b);

  if (state.input.stack) {
    if (state.mode === 'edit') pickHead(b, ht);
    else stackTap(n, b, ht);
  } else if (state.mode === 'write') {
    if (inInsert) {
      insertNote(n, b, L.rh, stepFromY(g, y), state.cursor);
    } else if (hit >= 0) {
      state.cursor = chainStart(b.items, hit);
    } else if (inAppend) {
      if (state.cursor != null) state.cursor = null;
      else insertNote(n, b, L.rh, stepFromY(g, y), b.items.length);
    }
  } else if (hit >= 0) {
    const h = chainStart(b.items, hit);
    if (state.sel === h && !b.items[h].r && !L.rh) {
      const s = stepFromY(g, y);
      if (s !== b.items[h].s) {
        pushSnapshot(n);
        setStep(b, h, s);
        touch(n);
      }
    } else state.sel = h;
    audio.previewItem(b, h);
  } else {
    state.sel = null;
  }
  hooks.redraw(block.id);
}

/**
 * Makes staff `k` the one being edited: the cursor goes to its end, nothing
 * is selected.
 * @param {module:model~StaffBlock} block
 * @param {number} k
 */
export function selectPart(block, k) {
  if (state.part === k) return;
  closeChord();
  state.part = k;
  state.cursor = null;
  state.sel = null;
}

/**
 * Zones where a drag can start, laid as invisible overlays on the staff
 * (`touch-action: none`). The browser decides to scroll the page as soon as
 * the finger touches the screen, before our handlers even run: it must
 * therefore be told in advance where the finger is used to place a note.
 * Everywhere else, the page scrolls as before.
 *
 * Same zones as {@link hitTest}: the insertion zone and the add zone (Write),
 * the selected note (Edit), over the full height of the line. In chord mode
 * (2.33.2), also the note the chord is built on: a note added there follows
 * the finger, and the page must not scroll under it.
 *
 * Only on the staff being edited.
 *
 * @param {module:model~StaffBlock} block The whole block.
 * @param {number} W Render width.
 * @param {number} [zoom=1] Drawn scale of the staff.
 * @returns {string} HTML of the overlays (empty if none).
 */
export function dragZonesHtml(block, W, zoom = 1) {
  if (state.activeId !== block.id) return '';
  const ka = activePart(block);
  const b = partView(block, ka);
  if (b.clef === 'rhythm') return '';
  const write = state.mode === 'write';
  const L = layout(block, W, true, write ? state.cursor : null, ka, staffFormat());
  const band = L.parts[ka];
  const zone = (sys, x0, x1) =>
    `<div class="drag-zone" style="left:${zoom * Math.max(0, x0)}px;top:${zoom * (sys * L.SH + band.off)}px;width:${zoom * Math.max(0, Math.min(W, x1) - Math.max(0, x0))}px;height:${zoom * band.H}px"></div>`;
  /** Zones over a note and its pieces (a note split at a barline). */
  const noteZones = (h) => {
    if (h == null || h < 0 || !b.items[h] || b.items[h].r) return '';
    let out = '';
    for (let i = h; i <= chainEnd(b.items, h); i++)
      if (L.pos[i]) out += zone(L.pos[i].sys, L.pos[i].x0, L.pos[i].x1);
    return out;
  };
  const half = INSERT_GAP / 2 + 2;
  let writeZone = '';
  if (write) {
    if (L.insertX != null) writeZone = zone(L.insertSys, L.insertX - half, L.insertX + half);
    else if (L.appendX != null && state.cursor == null)
      writeZone = L.appendGap
        ? zone(L.appendSys, L.appendX - half, L.appendX + half)
        : zone(L.appendSys, L.appendX - 14, W);
  }
  if (state.input.stack) return noteZones(targetIndex(b)) + writeZone;
  return write ? writeZone : noteZones(state.sel);
}

/** Bubble showing the note name during a drag (created on first use). */
let tip = null;

/**
 * Shows (or hides, with empty `text`) the bubble above the finger.
 * @param {string} text
 * @param {number} [cx]
 * @param {number} [cy]
 */
function showTip(text, cx = 0, cy = 0) {
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'pitch-tip';
    tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);
  }
  tip.hidden = !text;
  if (!text) return;
  tip.textContent = text;
  tip.style.left = `${cx}px`;
  tip.style.top = `${cy - 44}px`; // above the finger, which hides the note
}

/**
 * A note being dragged.
 * @typedef {Object} Drag
 * @property {number} h Index of the note.
 * @property {Object} g Geometry of its staff (frozen for the gesture).
 * @property {number} top Top of the staff on screen when the gesture began.
 * @property {number} zoom Drawn scale of the staff.
 * @property {number} id Pointer.
 * @property {number} s Current position.
 * @property {number} start Position at the start.
 * @property {boolean} fresh Note just written (its undo is already taken).
 * @property {boolean} [head] Chord mode: only the note just added moves, not the whole chord.
 */

/**
 * Write mode, finger down: writes a note at the cursor (or at the end), which
 * can then be dragged, unless it cannot move (rest, tied note, rhythm line).
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} block
 * @param {module:model~StaffBlock} b Staff edited.
 * @param {Object} ht Hit test of the tap.
 * @returns {{drag: ?Object, consumed: boolean}} `consumed`: the click that follows is ignored.
 */
function writeGesture(n, block, b, ht) {
  const at = ht.inInsert
    ? state.cursor
    : ht.hit < 0 && ht.inAppend && state.cursor == null
      ? b.items.length
      : null;
  if (at == null) return { drag: null, consumed: false };
  const tie = state.input.tie && !state.input.rest;
  const h = insertNote(n, b, ht.L.rh, stepFromY(ht.g, ht.y), at);
  hooks.redraw(block.id);
  if (h < 0 || b.items[h].r || ht.L.rh || tie) return { drag: null, consumed: true };
  const s = b.items[h].s;
  return { drag: { h, g: ht.g, top: ht.top, zoom: ht.zoom, s, start: s, fresh: true }, consumed: true };
}

/**
 * Edit mode, finger down on the selected note: it can be dragged (one undo
 * for the whole gesture).
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} b Staff edited.
 * @param {Object} ht Hit test of the tap.
 * @returns {{drag: ?Object, consumed: boolean}}
 */
function editGesture(n, b, ht) {
  if (ht.hit < 0) return { drag: null, consumed: false };
  const h = chainStart(b.items, ht.hit);
  if (state.sel !== h || b.items[h].r || ht.L.rh) return { drag: null, consumed: false };
  pushSnapshot(n);
  const s = b.items[h].s;
  return { drag: { h, g: ht.g, top: ht.top, zoom: ht.zoom, s, start: s, fresh: false }, consumed: true };
}

/**
 * Wires touch on a staff's area: note dragging (2.8.2) and simple taps
 * ({@link staffTap}).
 *
 * A drag starts on `pointerdown`:
 * - **Write**, in the insertion zone (or the add zone at the end of the
 *   staff): the note is inserted right away, at the finger's pitch;
 * - **Edit**, on the note already selected: it goes to the finger's pitch.
 *
 * Then, as long as the finger stays down, the note follows (`pointermove`);
 * it is placed when the finger lifts. The whole gesture counts as a single
 * undo. During the gesture, page scrolling is blocked (`touchmove`
 * cancelled); everywhere else on the staff, the page scrolls normally.
 *
 * The vertical reference is frozen at the start of the gesture: if the staff
 * grows (very high note), the note does not run away under the finger.
 *
 * A tap that does not start a drag stays a simple `click` ({@link staffTap}):
 * place the cursor, select, deselect.
 *
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} block The whole block.
 * @param {HTMLElement} wrap
 */
export function bindStaffInput(n, block, wrap) {
  /** The staff being edited, seen as a block (it may change between gestures). */
  let b = block;
  /**
   * Gesture in progress.
   * @type {?Drag}
   */
  let drag = null;
  /** The `click` following a gesture must not be handled a second time. */
  let consumed = false;

  wrap.addEventListener('pointerdown', (e) => {
    consumed = false;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Inactive or collapsed block: the first tap activates it (see staffTap / fold).
    if (state.activeId !== block.id || wrap.closest('.folded')) return;
    b = partView(block, activePart(block));
    clampCursor(b);
    const ht = hitTest(block, wrap, e.clientX, e.clientY);
    // Another staff, or a clef: handled by the tap (see staffTap).
    if (!ht.mine || ht.onClef) return;
    const start = state.input.stack
      ? stackGesture(n, block, b, ht)
      : state.mode === 'write'
        ? writeGesture(n, block, b, ht)
        : editGesture(n, b, ht);
    consumed = start.consumed;
    if (!start.drag) return;
    drag = { ...start.drag, id: e.pointerId };
    if (!drag.fresh) {
      // Edit mode: the selected note jumps under the finger.
      moveTo(stepFromY(ht.g, ht.y));
      audio.previewItem(b, drag.h);
    }
    try {
      wrap.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
    showTip(tipText(), e.clientX, e.clientY);
  });

  /** Name of the note being dragged, with its accidental. */
  function tipText() {
    const head = headsOf(b.items[drag.h]).find((x) => x.s === drag.s);
    return pitchName(b.clef, drag.s, head ? head.a : b.items[drag.h].a, b.ks);
  }

  /**
   * Puts the gesture's note at position `s` and redraws.
   * @param {number} s
   * @returns {boolean} The pitch changed.
   */
  function moveTo(s) {
    if (s === drag.s) return false;
    if (drag.head) {
      // Only the note just added, on every piece of a note split at a barline.
      let moved = false;
      for (let i = drag.h; i <= chainEnd(b.items, drag.h); i++)
        moved = moveHead(b.items[i], drag.s, s) || moved;
      if (!moved) return false;
      drag.s = s;
      if (state.mode === 'edit') state.head = s;
      hooks.redraw(block.id);
      return true;
    }
    drag.s = s;
    setStep(b, drag.h, s);
    drag.s = b.items[drag.h].s; // a chord may stop at the edge of the staff
    hooks.redraw(block.id);
    return true;
  }

  wrap.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (moveTo(stepFromY(drag.g, (e.clientY - drag.top) / drag.zoom))) audio.previewItem(b, drag.h);
    showTip(tipText(), e.clientX, e.clientY);
  });

  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.s !== drag.start) touch(n);
    else if (!drag.fresh) discardSnapshot(n); // touched without changing anything
    drag = null;
    showTip('');
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
  // During a drag, the finger moves the note, not the page.
  wrap.addEventListener(
    'touchmove',
    (e) => {
      if (drag) e.preventDefault();
    },
    { passive: false },
  );
  wrap.addEventListener('click', (e) => {
    if (consumed) {
      consumed = false;
      return;
    }
    staffTap(n, block, /** @type {MouseEvent} */ (e));
  });
}

/**
 * Changes mode. Switching to Edit selects the note just before the cursor;
 * returning to Write puts the cursor just after the note that was selected:
 * you pick up where you left off.
 * @param {'write'|'edit'} mode
 */
export function setMode(mode) {
  const a = activeStaff();
  if (!a || state.mode === mode) return;
  const { b } = a;
  closeChord();
  state.head = null;
  if (mode === 'edit') {
    const i = insertIndex(b) - 1;
    state.sel = i >= 0 ? chainStart(b.items, i) : null;
    state.cursor = null;
  } else {
    const after = state.sel != null ? chainEnd(b.items, state.sel) + 1 : null;
    state.cursor = after != null && after < b.items.length ? after : null;
    state.sel = null;
  }
  state.mode = mode;
  hooks.redraw(b.id);
}

// ---------- Computer keyboard (2.34.2) ----------

/** Middle line of the staff: the first note typed comes near it. */
const MIDDLE = 4;

/**
 * A note name typed (A to G). Write mode: a note at the cursor, near the
 * previous one, with the palette's settings. Edit mode: the selected note
 * takes that name, near where it is.
 * @param {number} degree 0 = C … 6 = B.
 * @returns {boolean} Handled.
 */
export function typeNote(degree) {
  const a = activeStaff();
  if (!a || state.input.stack) return false;
  const { n, b, block } = a;
  clampCursor(b);
  if (state.mode === 'write') {
    const at = state.cursor ?? b.items.length;
    let ref = MIDDLE;
    for (let i = at - 1; i >= 0; i--)
      if (!b.items[i].r && b.items[i].s != null) {
        ref = b.items[i].s;
        break;
      }
    insertNote(n, b, b.clef === 'rhythm', stepForDegree(b.clef, degree, ref), at);
    hooks.redraw(block.id);
    return true;
  }
  const h = state.sel;
  if (h == null || !b.items[h] || b.items[h].r || b.clef === 'rhythm') return false;
  const s = stepForDegree(b.clef, degree, b.items[h].s);
  if (s === b.items[h].s) return true;
  pushSnapshot(n);
  setStep(b, h, s);
  touch(n);
  hooks.redraw(block.id);
  audio.previewItem(b, h);
  return true;
}

/**
 * ↑ or ↓: the note one step higher or lower. Edit mode: the selected note;
 * Write mode: the note just written (before the cursor).
 * @param {number} delta +1 or -1.
 * @returns {boolean} Handled.
 */
export function nudgeNote(delta) {
  const a = activeStaff();
  if (!a || a.b.clef === 'rhythm') return false;
  const { n, b, block } = a;
  const h = targetIndex(b);
  if (h < 0 || !b.items[h] || b.items[h].r) return false;
  const s = b.items[h].s + delta;
  if (s < STEP_MIN || s > STEP_MAX) return true;
  pushSnapshot(n);
  setStep(b, h, s);
  touch(n);
  hooks.redraw(block.id);
  audio.previewItem(b, h);
  return true;
}
