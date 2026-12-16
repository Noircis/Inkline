/**
 * @module ui/staff/bars
 * @description
 * **Barline submenu** of the palette: single, double, final, end repeat,
 * start repeat, 1st/2nd ending, none. The barline goes after the target note (the end of the
 * logical note if it is split); a start repeat or an ending (2.37) goes before it.
 *
 * With several staves (2.17), the barline is the system's: it is copied to
 * the same measure of every staff ({@link module:score.shareBarline|shareBarline}).
 */

import { state, touch } from '../state.js';
import { chainEnd } from '../../measure-fit.js';
import { pushSnapshot } from '../../history.js';
import { hooks, activeStaff, refit, refitAll, targetIndex } from './shared.js';
import { shareBarline } from '../../score.js';

/** Submenu bar (in index.html). */
export const barBar = /** @type {HTMLElement} */ (document.getElementById('barBar'));

/**
 * Applies a choice from the barline submenu.
 * @param {string} type `'single'|'double'|'final'|'rep'|'rs'|'end'|'none'`
 */
export function applyBar(type) {
  const a = activeStaff();
  if (!a) return;
  const { n, b, block, k } = a;
  /** Copies the barline of the measure of item `i` to every staff, and refits them. */
  const share = (i) => {
    if (i < 0 || !b.items[i]) return;
    shareBarline(block, k, i);
    refitAll(block);
  };
  if (type === 'rs') {
    // A start repeat goes BEFORE a note: on the selection, or on the next note.
    if (state.mode === 'edit' && state.sel != null) {
      pushSnapshot(n);
      const it = b.items[state.sel];
      if (it.rs) delete it.rs;
      else it.rs = true;
      refit(b);
      share(state.sel ?? -1);
      touch(n);
    } else state.input.rs = !state.input.rs;
  } else if (type === 'end') {
    // An ending also goes BEFORE a note. Each tap moves on: 1st ending, 2nd ending, none.
    if (state.mode === 'edit' && state.sel != null) {
      pushSnapshot(n);
      const it = b.items[state.sel];
      const next = nextEnding(it.end);
      if (next) it.end = next;
      else delete it.end;
      refit(b);
      share(state.sel ?? -1);
      touch(n);
    } else state.input.end = nextEnding(state.input.end);
  } else {
    const tgt = targetIndex(b);
    if (tgt < 0) return;
    pushSnapshot(n);
    const it = b.items[chainEnd(b.items, tgt)];
    if (type === 'none') {
      delete it.bar;
      delete it.rs;
      delete it.end;
    } else if (it.bar === type) delete it.bar;
    else it.bar = /** @type {any} */ (type);
    refit(b);
    share(chainEnd(b.items, targetIndex(b)));
    touch(n);
  }
  barBar.hidden = true;
  hooks.redraw(b.id);
  hooks.refreshPalette();
}

/**
 * Ending after `cur` in the cycle 1st ending → 2nd ending → none.
 * @param {number} [cur]
 * @returns {0|1|2}
 */
function nextEnding(cur) {
  return cur === 1 ? 2 : cur === 2 ? 0 : 1;
}

/**
 * Pressed state of the submenu buttons.
 * @param {module:model~StaffBlock} b
 * @param {?module:model~StaffItem} sel Selected note (Edit mode).
 */
export function syncBarMenu(b, sel) {
  const target = b.items[targetIndex(b)] ? b.items[chainEnd(b.items, targetIndex(b))] : null;
  const end = sel ? sel.end || 0 : state.input.end;
  barBar.querySelectorAll('[data-bar]').forEach((x) => {
    const t = /** @type {HTMLElement} */ (x).dataset.bar;
    let on;
    if (t === 'rs') on = sel ? !!sel.rs : state.input.rs;
    else if (t === 'end') on = !!end;
    else on = !!target && t !== 'none' && target.bar === t;
    x.setAttribute('aria-pressed', String(on));
  });
  // The icon shows the ending the next tap gives (or the one set, when pressed).
  const ico = barBar.querySelector('[data-bar=end] .vlt-ico');
  if (ico) ico.textContent = (end || 1) + '.';
}
