/**
 * @module ui/metronome/targets
 * @description
 * Where the main page keeps its settings (2.16): the note under the sheet, or a practice item. Loads them once per visit, saves or forgets them, settings from a block.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import { t } from '../../i18n.js';
import { applyPreset, fromBlock, presetPart, sameAsStored } from '../../metronome.js';
import { esc } from '../../util.js';
import { closeOverlay } from '../nav.js';
import { blockById, curNote, state, touch } from '../state.js';
import { save } from './settings.js';
import { M, hooks } from './store.js';

/**
 * Where the main page can keep its settings: what the screen under the sheet
 * shows (2.16).
 * @typedef {Object} MetroTarget
 * @property {?Object} stored Settings it holds (preset part), if any.
 * @property {Object} visit Identity of this visit: settings load once per visit.
 * @property {boolean} autoload Load its settings when the sheet opens from the header.
 * @property {{save: string, update: string, saved: string, forget: string, loaded: string}} labels
 *   i18n keys of the button, its states, the remove button and the banner.
 * @property {function(Object)} save Stores settings (preset part).
 * @property {function()} [forget] Removes them; absent when they cannot be.
 */

/** @type {Object.<string, function(): ?MetroTarget>} */
const targets = {};

/**
 * Declares what a screen offers to keep the metronome settings in.
 * @param {string} screen Screen name.
 * @param {function(): ?MetroTarget} fn Called when the sheet is drawn.
 */
export function registerMetroTarget(screen, fn) {
  targets[screen] = fn;
}

/**
 * Target of the screen under the sheet, if any.
 * @returns {?MetroTarget}
 */
export function target() {
  const fn = targets[state.view.name];
  return fn ? fn() : null;
}

// The note screen keeps its settings in the note (2.15).
registerMetroTarget('note', () => {
  const n = curNote();
  if (!n) return null;
  return {
    stored: n.metro || null,
    visit: state.view,
    autoload: true,
    labels: {
      save: 'metro.noteSave',
      update: 'metro.noteUpdate',
      saved: 'metro.noteSaved',
      forget: 'metro.noteForget',
      loaded: 'metro.fromNote',
    },
    save: (part) => {
      n.metro = part;
      touch(n);
    },
    forget: () => {
      delete n.metro;
      touch(n);
    },
  };
});

/**
 * Save button of the main page (when the screen offers a target): "saved"
 * when it already holds these settings, with a button to remove them.
 * @returns {string}
 */
export function targetHtml() {
  const tg = target();
  if (!tg) return '';
  const forget =
    tg.stored && tg.forget
      ? `<button type="button" class="btn icon-btn" data-m="targetForget" aria-label="${esc(t(tg.labels.forget))}">&#x2715;</button>`
      : '';
  if (sameAsStored(M.s, tg.stored))
    return `<div class="mnote"><span class="mnote-ok">&#10003; ${esc(t(tg.labels.saved))}</span>${forget}</div>`;
  return `<div class="mnote"><button type="button" class="btn" data-m="targetSave">${esc(t(tg.stored ? tg.labels.update : tg.labels.save))}</button>${forget}</div>`;
}

/**
 * Opened from the header of a note that holds settings: they are loaded,
 * with the banner to undo. Not while playing (the sound would change under
 * the player), once per visit of the note.
 */
export function loadTargetSettings() {
  const tg = target();
  if (!tg || !tg.autoload || !tg.stored || engine.isRunning() || M.loadedFor === tg.visit) return;
  M.loadedFor = tg.visit;
  M.pick = 0;
  if (sameAsStored(M.s, tg.stored)) return;
  const prev = M.s;
  M.s = applyPreset(M.s, { s: tg.stored });
  save();
  M.banner = { text: t(tg.labels.loaded), prev };
}

/**
 * Metronome button of a block: its settings, the banner to undo, the sheet.
 * @param {string} id Block id.
 */
export function openFromBlock(id) {
  const b = blockById(id);
  if (!b || (b.type !== 'staff' && b.type !== 'grid')) return;
  const prev = M.s;
  M.s = fromBlock(M.s, /** @type {any} */ (b));
  save();
  if (M.sheetOpen) closeOverlay(); // reopened below on the main page
  hooks.openSheet();
  M.banner = { text: t('metro.fromBlock'), prev };
  hooks.render();
}

/** Stores the musical settings in the note (or item) under the sheet. */
export function saveToTarget() {
  const tg = target();
  if (!tg) return;
  tg.save(presetPart(M.s));
  M.loadedFor = tg.visit;
  M.banner = null;
  hooks.render();
}
