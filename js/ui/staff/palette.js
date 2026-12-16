/**
 * @module ui/staff/palette
 * @description
 * Staff **palette**, fixed at the bottom of the screen: mode (Write / Edit),
 * durations, dot, triplet, rest, tie, accidentals, chord mode "+♪" (2.17),
 * barlines, chord symbol, navigation, undo, erase.
 *
 * Each button acts according to the mode:
 * - **Write**: it sets the **next** note
 *   (see {@link module:ui/state~InputSettings|InputSettings});
 * - **Edit**: it changes the **selected note**. Changing its duration keeps
 *   what follows in place (compensated by rests, see
 *   {@link module:measure-fit.resizeEvent|resizeEvent}).
 *
 * Every change is preceded by `pushSnapshot` (undo) and followed by `touch`
 * (save), a refit into measures and a redraw.
 */

import { t } from '../../i18n.js';
import { state, touch } from '../state.js';
import { pitchName } from '../../pitch.js';
import { resizeEvent, chainStart, chainEnd } from '../../measure-fit.js';
import { pushSnapshot } from '../../history.js';
import * as audio from '../../audio.js';
import { syncPaletteSpace } from '../common.js';
import { setActive, undo } from '../blocks.js';
import {
  hooks,
  staffUi,
  flash,
  activeStaff,
  refit,
  insertIndex,
  logicalValue,
  withSel,
  selectedHead,
} from './shared.js';
import { setMode } from './input.js';
import { barBar, applyBar, syncBarMenu } from './bars.js';
import { openChord, closeChord } from './chord.js';
import { closePartMenu } from './part-menu.js';
import { headsOf, copyHeads, toggleHead, toggleHeadAccidental } from '../../noteheads.js';

const pal = /** @type {HTMLElement} */ (document.getElementById('palette'));

/** Unicode glyphs of the duration buttons, in note mode and in rest mode. */
const GLYPHS = {
  note: { w: '\u{1D15D}', h: '\u{1D15E}', q: '\u{1D15F}', 8: '\u{1D160}', 16: '\u{1D161}' },
  rest: { w: '\u{1D13B}', h: '\u{1D13C}', q: '\u{1D13D}', 8: '\u{1D13E}', 16: '\u{1D13F}' },
};

/** Accessible names of the duration buttons. */
const LABELS = {
  note: (d) => t('dur.' + d),
  rest: (d) => t('rest.' + d),
};

/**
 * Shows or hides the staff palette.
 * @param {boolean} on
 */
export function showStaffPalette(on) {
  if (!on) {
    closeChord();
    closePartMenu();
    barBar.hidden = true;
  }
  pal.hidden = !on;
  if (on) updateStaffPalette();
}

/**
 * Values the palette must show: those of the selected note (Edit mode; a
 * note split by a barline shows its whole value), otherwise the input
 * settings.
 * @param {module:model~StaffBlock} b
 * @returns {{sel: ?Object, d: string, dot: boolean, rest: boolean, acc: ?number, tup: boolean, tie: boolean}}
 */
function shownValues(b) {
  const inp = state.input;
  const sel =
    state.mode === 'edit' && state.sel != null && b.items[state.sel]
      ? { ...b.items[state.sel], ...logicalValue(b, state.sel) }
      : null;
  if (!sel) return { sel, d: inp.d, dot: inp.dot, rest: inp.rest, acc: inp.acc, tup: inp.tup, tie: inp.tie };
  return {
    sel,
    d: sel.d,
    dot: !!sel.dot,
    rest: !!sel.r,
    acc: headAccidental(b, sel),
    tup: !!sel.tup,
    tie: !!b.items[chainEnd(b.items, state.sel)].tie && !b.items[chainEnd(b.items, state.sel)].auto,
  };
}

/**
 * Accidental shown for the selected note: the picked note's in a chord (2.34),
 * otherwise the note's own.
 * @param {module:model~StaffBlock} b
 * @param {module:model~StaffItem} sel
 * @returns {?number}
 */
function headAccidental(b, sel) {
  const s = selectedHead(b);
  if (s == null) return sel.a ?? null;
  const h = headsOf(sel).find((x) => x.s === s);
  return h && h.a != null ? h.a : null;
}

/**
 * Help message, from the most specific to the most general.
 * @param {module:model~StaffBlock} b
 * @param {ReturnType<shownValues>} v
 * @returns {string}
 */
function helpText(b, v) {
  if (staffUi.notice) return staffUi.notice;
  const inp = state.input;
  const rh = b.clef === 'rhythm';
  const last = b.items[b.items.length - 1];
  if (inp.stack && !rh) return t(state.mode === 'edit' ? 'hint.stackEdit' : 'hint.stack');
  if (v.sel) {
    if (v.sel.r) return t('hint.restSelected');
    if (rh) return t('hint.noteSelected');
    const names = headsOf(v.sel).map((h) => pitchName(b.clef, h.s, h.a, b.ks));
    return names.join(' ') + ' · ' + t('hint.moveNote');
  }
  if (state.mode === 'edit') return t('hint.editMode');
  if (state.cursor != null) return t('hint.insertBefore', { n: state.cursor + 1 });
  if (last && last.bar === 'final') return t('hint.finished');
  if (inp.tie) return t('hint.tie');
  if (inp.rs) return t('hint.repeat');
  if (inp.end) return t('hint.ending', { what: t('grid.endingN', { n: inp.end }) });
  if (v.rest) return t('hint.restMode', { rest: LABELS.rest(v.d).toLowerCase() });
  if (inp.tup) return t('hint.tripletMode');
  return rh ? t('hint.addRhythm') : t('hint.addStaff');
}

/**
 * Brings the palette in line with the mode, the selection or the input
 * settings: pressed buttons, glyphs (note or rest), help message.
 */
function updateStaffPalette() {
  const a = activeStaff();
  if (!a) return;
  const { b } = a;
  const editing = state.mode === 'edit';
  const v = shownValues(b);
  const kind = v.rest ? 'rest' : 'note';

  pal.querySelectorAll('[data-mode]').forEach((x) => {
    x.setAttribute('aria-checked', String(/** @type {HTMLElement} */ (x).dataset.mode === state.mode));
  });
  pal
    .querySelector('[data-act=del]')
    .setAttribute('aria-label', editing ? t('pal.deleteSelected') : t('pal.deleteBefore'));
  pal.querySelectorAll('[data-dur]').forEach((x) => {
    const k = /** @type {HTMLElement} */ (x).dataset.dur;
    x.setAttribute('aria-pressed', String(k === v.d));
    x.textContent = GLYPHS[kind][k];
    x.setAttribute('aria-label', LABELS[kind](k));
    x.classList.toggle('restmode', v.rest);
  });
  const press = (sel, on) => pal.querySelector(sel).setAttribute('aria-pressed', String(on));
  press('[data-act=dot]', v.dot);
  press('[data-act=rest]', v.rest);
  press('[data-act=tup]', v.tup);
  press('[data-act=tie]', v.tie);
  press('[data-act=stack]', state.input.stack);
  /** @type {HTMLElement} */ (pal.querySelector('[data-act=stack]')).hidden = b.clef === 'rhythm';
  press('[data-act=bar]', !barBar.hidden);
  pal.querySelectorAll('[data-acc]').forEach((x) => {
    /** @type {HTMLElement} */ (x).hidden = b.clef === 'rhythm';
    x.setAttribute('aria-pressed', String(v.acc != null && String(v.acc) === x.dataset.acc));
  });
  syncBarMenu(b, v.sel);
  document.getElementById('palInfo').textContent = helpText(b, v);
  syncPaletteSpace();
}

hooks.refreshPalette = updateStaffPalette;

// ---------- Actions ----------

/**
 * Edit mode: changes the duration of the selected note, keeping what follows
 * in place ({@link module:measure-fit.resizeEvent|resizeEvent}).
 * @param {function({d: string, dot: boolean, tup: boolean}): {d: string, dot: boolean, tup: boolean}} change
 * @returns {boolean} `false` outside Edit mode or with no selection.
 */
function resizeSel(change) {
  if (state.mode !== 'edit') return false;
  const a = activeStaff();
  if (!a || state.sel == null || !a.b.items[state.sel]) return false;
  const { n, b } = a;
  const value = change(logicalValue(b, state.sel));
  const res = resizeEvent(b.items, b.time, state.sel, value);
  if (value.tup && res.tupCross.has(res.index)) {
    flash(t('hint.tripletBar'));
    return true;
  }
  pushSnapshot(n);
  b.items = res.items;
  state.sel = res.index;
  touch(n);
  hooks.redraw(b.id);
  audio.previewItem(b, state.sel);
  return true;
}

/**
 * Toggles an input setting (Write mode) then refreshes the palette.
 * @param {function(module:ui/state~InputSettings)} fn
 */
function setInput(fn) {
  fn(state.input);
  updateStaffPalette();
}

/**
 * Tie: in Edit mode, on the selected note (the next note takes its pitch and
 * loses its accidental); in Write mode, the next note will be tied to the one
 * before the cursor.
 * @param {module:model~StaffBlock} b
 */
function toggleTie(b) {
  const done = withSel((first, blk) => {
    // The user's tie starts from the end of the logical note.
    const it = blk.items[chainEnd(blk.items, state.sel)];
    if (it.r || it.auto) return;
    if (it.tie) {
      delete it.tie;
      return;
    }
    it.tie = true;
    const next = blk.items[chainEnd(blk.items, state.sel) + 1];
    if (next && !next.r) copyHeads(it, next);
  });
  if (done) audio.previewItem(b, state.sel);
  else {
    const prev = b.items[insertIndex(b) - 1];
    if (prev && !prev.r) setInput((inp) => (inp.tie = !inp.tie));
  }
}

/**
 * Note ⇄ rest (the whole logical note, all its pieces).
 * @param {module:model~StaffItem} it First piece.
 * @param {module:model~StaffBlock} blk
 */
function toggleRestOf(it, blk) {
  const toNote = !!it.r;
  for (let k = state.sel; k <= chainEnd(blk.items, state.sel); k++) {
    const p = blk.items[k];
    if (toNote) {
      delete p.r;
      if (blk.clef !== 'rhythm') p.s = it.s ?? 4;
      if (p.auto) p.tie = true;
    } else {
      p.r = true;
      delete p.tie;
      delete p.a;
      delete p.x;
    }
  }
}

/**
 * ◀ ▶: moves the cursor (Write) or the selection (Edit), from one logical
 * note to the next (never into the middle of a split note).
 * @param {module:model~StaffBlock} b
 * @param {boolean} back
 */
function step(b, back) {
  if (!b.items.length) return;
  if (state.mode === 'write') {
    const cur = insertIndex(b);
    const c = back
      ? cur > 0
        ? chainStart(b.items, cur - 1)
        : 0
      : cur < b.items.length
        ? chainEnd(b.items, cur) + 1
        : cur;
    state.cursor = c >= b.items.length ? null : c;
    hooks.redraw(b.id);
    return;
  }
  if (state.sel == null) state.sel = chainStart(b.items, back ? b.items.length - 1 : 0);
  else if (back) state.sel = chainStart(b.items, Math.max(0, state.sel - 1));
  else {
    const nx = chainEnd(b.items, state.sel) + 1;
    if (nx < b.items.length) state.sel = nx;
  }
  hooks.redraw(b.id);
  audio.previewItem(b, state.sel);
}

/**
 * ⌫: in Write mode, erases the note just before the cursor; in Edit mode,
 * the selected note (failing that, the last one). A split note is erased
 * entirely.
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} b
 */
function erase(n, b) {
  if (!b.items.length) return;
  if (eraseHead(n, b)) return;
  const write = state.mode === 'write';
  const last = write
    ? insertIndex(b) - 1
    : state.sel != null
      ? chainEnd(b.items, state.sel)
      : b.items.length - 1;
  if (last < 0) return;
  const i = chainStart(b.items, last);
  pushSnapshot(n);
  b.items.splice(i, last - i + 1);
  if (write && state.cursor != null) state.cursor = i;
  // A tie that led to the deleted note no longer makes sense.
  if (b.items[i - 1] && b.items[i - 1].tie && (!b.items[i] || b.items[i].r)) delete b.items[i - 1].tie;
  if (state.sel != null)
    state.sel = b.items.length ? chainStart(b.items, Math.min(i, b.items.length - 1)) : null;
  if (state.cursor != null && state.cursor >= b.items.length) state.cursor = null;
  refit(b);
  touch(n);
  hooks.redraw(b.id);
}

/**
 * ⌫ in chord mode, Edit mode, with a note of the chord picked (2.34): only
 * that note is removed, on every piece of the note. The last note of a chord
 * is erased as a whole note.
 * @param {module:model~Note} n
 * @param {module:model~StaffBlock} b
 * @returns {boolean} Handled.
 */
function eraseHead(n, b) {
  const s = selectedHead(b);
  if (s == null || headsOf(b.items[state.sel]).length < 2) return false;
  pushSnapshot(n);
  for (let i = state.sel; i <= chainEnd(b.items, state.sel); i++) toggleHead(b.items[i], s);
  state.head = null;
  touch(n);
  hooks.redraw(b.id);
  audio.previewItem(b, state.sel);
  return true;
}

/**
 * The palette's `data-act` buttons.
 * @type {Object.<string, function(module:model~Note, module:model~StaffBlock)>}
 */
const ACTIONS = {
  bar: () => {
    barBar.hidden = !barBar.hidden;
    if (!barBar.hidden) closeChord();
    updateStaffPalette();
  },
  dot: () => resizeSel((v) => ({ ...v, dot: !v.dot })) || setInput((inp) => (inp.dot = !inp.dot)),
  tup: () => resizeSel((v) => ({ ...v, tup: !v.tup })) || setInput((inp) => (inp.tup = !inp.tup)),
  tie: (n, b) => toggleTie(b),
  rest: () => withSel(toggleRestOf) || setInput((inp) => (inp.rest = !inp.rest)),
  prev: (n, b) => step(b, true),
  next: (n, b) => step(b, false),
  undo: () => undo(),
  del: (n, b) => erase(n, b),
  chord: (n, b) => b.items.length && openChord(b),
  stack: (n, b) => {
    setInput((inp) => (inp.stack = !inp.stack));
    state.head = null;
    hooks.redraw(b.id); // the drag zones depend on it
  },
};

/**
 * Duration button (whole… sixteenth).
 * @param {string} d
 */
function onDuration(d) {
  if (!resizeSel((v) => ({ ...v, d }))) setInput((inp) => (inp.d = /** @type {any} */ (d)));
}

/**
 * Accidental button (♭ ♮ ♯).
 * @param {module:model~StaffBlock} b
 * @param {number} a
 */
function onAccidental(b, a) {
  const s = selectedHead(b);
  const done = withSel((it) => {
    if (it.r) return;
    if (s != null) toggleHeadAccidental(it, s, a);
    else if (it.a === a) delete it.a;
    else it.a = a;
  });
  if (done) audio.previewItem(b, state.sel);
  else setInput((inp) => (inp.acc = inp.acc === a ? null : a));
}

// Wiring, only once when the module loads.
pal.addEventListener('click', (e) => {
  const btn = /** @type {HTMLElement} */ (e.target).closest('button');
  const a = activeStaff();
  if (!btn || !a) return;
  if (btn.dataset.mode) setMode(/** @type {'write'|'edit'} */ (btn.dataset.mode));
  else if (btn.dataset.bar) applyBar(btn.dataset.bar);
  else if (btn.dataset.dur) onDuration(btn.dataset.dur);
  else if (btn.hasAttribute('data-acc')) onAccidental(a.b, Number(btn.dataset.acc));
  else if (ACTIONS[btn.dataset.act]) ACTIONS[btn.dataset.act](a.n, a.b);
});
document.getElementById('palDone').onclick = () => setActive(null);
