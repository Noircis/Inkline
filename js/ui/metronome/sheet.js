/**
 * @module ui/metronome/sheet
 * @description
 * The sheet: open, close, sub-pages with their own history entry, redraw of the current page.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import { closeOverlay, openOverlay } from '../nav.js';
import { paintLights, renderMini } from './display.js';
import { lightsHtml, mainHtml, stageHtml } from './pages.js';
import { PAGE_BODIES, pageHtml, presetsHtml } from './panels.js';
import { pickSubdivided } from './series.js';
import { M, WIDE, hooks, isWide, notify, sheet, shown, views } from './store.js';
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
  M.pick = 0;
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
  hooks.onClose();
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
  const scrollers = () => [...sheet.querySelectorAll('.mscroll, .metro-stage')];
  const tops = drawn === M.view ? scrollers().map((x) => x.scrollTop) : [];
  const el = /** @type {HTMLInputElement} */ (document.activeElement);
  const k = sheet.contains(el) && drawn === M.view ? el.dataset.k : '';
  return () => {
    scrollers().forEach((x, i) => (x.scrollTop = tops[i] || 0));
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

/**
 * Shows a sub-page from the main page, or in place of the one open (back
 * then returns to the main page).
 * @param {string} page
 */
export function showPage(page) {
  if (page === 'subdiv') pickSubdivided();
  // The time signature is the main page of a wide screen.
  const home = page === 'meter' && isWide();
  if (M.view === 'main') return home ? undefined : openPage(page);
  if (home || (page === 'presets' && M.view !== 'list' && page === M.view)) return closeOverlay();
  if (page === 'presets' && M.view === 'list') return closeOverlay(); // back to the lists
  M.view = page;
  M.editing = null;
  M.sel = null;
  render();
}

/** Redraws the sheet (current page) and the mini-bar. */
export function render() {
  if (M.sheetOpen) {
    sheet.setAttribute('aria-label', t('metro.title'));
    const restore = keepPlace();
    sheet.innerHTML =
      M.view === 'main'
        ? isWide()
          ? pageHtml('meter', PAGE_BODIES.meter())
          : mainHtml()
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

/**
 * Another line of the series sounds: what shows it is drawn again, and
 * nothing else, so that a panel being used stays as it is.
 * @param {number} k
 */
export function showLine(k) {
  M.line = k;
  M.lastK = null;
  const stage = sheet.querySelector('.metro-stage');
  if (stage) {
    const { scrollTop } = stage;
    const across = sheet.querySelector('#mSeries')?.scrollLeft || 0;
    stage.outerHTML = stageHtml();
    sheet.querySelector('.metro-stage').scrollTop = scrollTop;
    const strip = sheet.querySelector('#mSeries');
    if (strip) strip.scrollLeft = across;
    const tile = sheet.querySelector('.mtile[data-page="meter"] .mitem-val');
    if (tile) tile.textContent = `${shown().num}/${shown().den}`;
  } else {
    // A page of a phone: its lights, unless they are the beats being set.
    const lights = sheet.querySelector('.mlights');
    if (lights) lights.outerHTML = lightsHtml();
  }
  renderMini();
  if (views.size) notify();
}

// The screen was turned, or the window resized: one column or two.
WIDE.addEventListener('change', () => {
  if (M.sheetOpen) render();
});
