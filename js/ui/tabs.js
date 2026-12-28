/**
 * @module ui/tabs
 * @description
 * **Navigation bar** (2.47): Notes, Sheets, Practice, Metronome, Settings, each
 * one with its name. It is part of the header of the four main screens
 * (`list`, `sheets`, `training`, `options`) and of no other: a note or an
 * exercise keeps the whole screen for the music.
 *
 * - Phone, small tablet: fixed at the bottom of the screen, under the thumb
 *   (`--tabs-h` reserves its height).
 * - From 900 px: in the header itself, name next to the pictogram
 *   (`css/tabs.css`).
 *
 * The metronome is not a place but a sheet over the current screen: its
 * button is never the current one, and is wired by the metronome
 * (`data-metro-open`).
 *
 * The dot on Settings reminds that a backup is due
 * ({@link module:ui/tabs.backupDue|backupDue}).
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';
import { getMeta } from '../storage.js';
import { state, app } from './state.js';
import { go, backToList } from './nav.js';
import { GEAR, METRONOME, NOTES, PRACTICE, SHEETS } from './icons.js';

const DAY = 86400000;

/** Days without a backup before the reminder. */
const BACKUP_REMINDER_DAYS = 30;

/**
 * Should a backup be suggested? Yes if there are notes and the last backup
 * (or, failing that, the first use) is more than {@link BACKUP_REMINDER_DAYS}
 * days old.
 * @param {number} [now=Date.now()]
 * @returns {boolean}
 */
export function backupDue(now = Date.now()) {
  if (!Object.keys(state.notes).length) return false;
  const meta = getMeta();
  const ref = meta.lastExport || meta.firstUse || now;
  return now - ref > BACKUP_REMINDER_DAYS * DAY;
}

/**
 * HTML of the bar.
 * @param {module:ui/nav~ScreenName} current Screen shown.
 * @returns {string}
 */
function tabsHtml(current) {
  const due = backupDue();
  const tab = (id, icon, label, attrs, dot = '') =>
    `<button type="button" class="tab" id="${id}" ${attrs}><span class="tab-ico">${icon}${dot}</span><span>${esc(label)}</span></button>`;
  const place = (name) => `data-tab="${name}"${name === current ? ' aria-current="page"' : ''}`;
  return `<nav class="tabs" aria-label="${esc(t('nav.label'))}">${tab('notesBtn', NOTES, t('nav.notes'), place('list'))}${tab('sheetsBtn', SHEETS, t('sheets.title'), place('sheets'))}${tab('trainBtn', PRACTICE, t('home.training'), place('training'))}${tab('metroTab', METRONOME, t('metro.open'), 'data-metro-open')}${tab(
    'optBtn',
    GEAR,
    t('home.options'),
    `${place('options')}${due ? ` aria-label="${esc(t('home.optionsBackup'))}"` : ''}`,
    due ? '<span class="dot" aria-hidden="true"></span>' : '',
  )}</nav>`;
}

/**
 * Header of a main screen: its title, the navigation bar, its main button.
 * @param {module:ui/nav~ScreenName} current
 * @param {string} title
 * @param {string} [action=''] HTML of the main button.
 * @returns {string}
 */
export function mainHeader(current, title, action = '') {
  return `<header class="top"><div class="grow"><h1 class="top-title">${esc(title)}</h1></div>${tabsHtml(current)}${action}</header>`;
}

/** A backup was just made: takes the reminder off the bar. */
export function clearBackupDot() {
  const btn = app.querySelector('#optBtn');
  if (!btn || backupDue()) return;
  btn.removeAttribute('aria-label');
  btn.querySelector('.dot')?.remove();
}

app.addEventListener('click', (e) => {
  const btn = /** @type {?HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-tab]'));
  if (!btn) return;
  const name = /** @type {module:ui/nav~ScreenName} */ (btn.dataset.tab);
  // The current tab: back to the top of the page.
  if (name === state.view.name) window.scrollTo(0, 0);
  else if (name === 'list') backToList();
  else go(name);
});
