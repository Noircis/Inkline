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
import { PAGE_BODIES, mainHtml, pageHtml, presetsHtml } from './pages.js';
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
  openOverlay(() => {
    M.view = from;
    M.editing = null;
    render();
  });
  render();
  sheet.scrollTo(0, 0);
}

/** Redraws the sheet (current page) and the mini-bar. */
export function render() {
  if (M.sheetOpen) {
    sheet.setAttribute('aria-label', t('metro.title'));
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
    sheet.classList.toggle('main', M.view === 'main');
    M.lastK = null;
    paintLights(engine.position());
  }
  renderMini();
  notify();
}
