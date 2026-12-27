/**
 * @module ui/metronome/sheet
 * @description
 * The sheet: open, close, sub-pages with their own history entry, redraw of the current page.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import { openOverlay } from '../nav.js';
import { paintLights, renderMini } from './display.js';
import { mainHtml } from './pages.js';
import { PAGE_BODIES, pageHtml, presetsHtml } from './panels.js';
import { M, notify, sheet } from './store.js';
import { loadTargetSettings } from './targets.js';

/**
 * Opens the sheet over the current screen, on its main page.
 * @param {boolean} [fromHeader=false] Opened from the header button: a note's
 *   own settings are loaded (unless already playing).
 */
export function openSheet(fromHeader = false) {
  if (M.sheetOpen) return;
  if (fromHeader) loadTargetSettings();
  M.sheetOpen = true;
  M.view = 'main';
  M.editing = null;
  sheet.hidden = false;
  document.documentElement.classList.add('metro-open');
  openOverlay(hideSheet);
  render();
}

/** Hides the sheet (called by the history `popstate`). */
function hideSheet() {
  M.sheetOpen = false;
  M.view = 'main';
  M.banner = null;
  sheet.hidden = true;
  sheet.innerHTML = '';
  document.documentElement.classList.remove('metro-open');
  renderMini();
}

/**
 * Opens a sub-page, with its own history entry (Android back returns to the
 * main page).
 * @param {string} page
 */
export function openPage(page) {
  const from = M.view; // back returns there (the lists page, for a list)
  M.view = page;
  M.editing = null;
  M.sel = null;
  openOverlay(() => {
    M.view = from;
    M.editing = null;
    M.sel = null;
    render();
  });
  render();
}

/**
 * What a redraw must not lose on the same page: how far it is scrolled, and
 * the control the keyboard is on.
 * @returns {function()} Puts them back.
 */
function keepPlace() {
  const scroller = sheet.querySelector('.mscroll, .metro-stage');
  const top = scroller && drawn === M.view ? scroller.scrollTop : 0;
  const el = /** @type {HTMLInputElement} */ (document.activeElement);
  const k = sheet.contains(el) && drawn === M.view ? el.dataset.k : '';
  return () => {
    const next = sheet.querySelector('.mscroll, .metro-stage');
    if (next) next.scrollTop = top;
    if (!k) return;
    const same = [...sheet.querySelectorAll('[data-k]')].find((x) => {
      const c = /** @type {HTMLInputElement} */ (x);
      return c.dataset.k === k && (c.type !== 'radio' || c.value === el.value);
    });
    if (same) /** @type {HTMLElement} */ (same).focus({ preventScroll: true });
  };
}

/** Page drawn last. */
let drawn = '';

/** Redraws the sheet (current page) and the mini-bar. */
export function render() {
  if (M.sheetOpen) {
    sheet.setAttribute('aria-label', t('metro.title'));
    const restore = keepPlace();
    sheet.innerHTML =
      M.view === 'main'
        ? mainHtml()
        : M.view === 'presets'
          ? presetsHtml()
          : M.view === 'lists'
            ? lists.listsPageHtml()
            : M.view === 'list'
              ? lists.listPageHtml()
              : pageHtml(M.view, PAGE_BODIES[M.view]());
    restore();
    drawn = M.view;
    M.lastK = null;
    paintLights(engine.position());
  }
  renderMini();
  notify();
}
