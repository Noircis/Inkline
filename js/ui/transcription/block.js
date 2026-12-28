/**
 * @module ui/transcription/block
 * @description
 * **Transcription block in a note** (2.48): name, recording and first passages, all readable without
 * opening anything. "Open" shows the {@link module:ui/transcription/table|editing table}; a tap on a
 * passage opens it there and plays it.
 */

import { esc, oneLine } from '../../util.js';
import { t } from '../../i18n.js';
import { app, blockById, state, touch } from '../state.js';
import { pushSnapshot } from '../../history.js';
import { registerBlockKind, setActive } from '../blocks.js';
import { toolsHtml } from '../common.js';
import { fileTitle, regionRow, sourceText, stripHtml } from './shared.js';
import { openTable } from './open.js';

/** Passages shown in the note; the others are one tap away. */
const SHOWN = 3;

/**
 * What depends on the passages.
 * @param {module:transcription~TranscriptionBlock} b
 * @returns {string}
 */
function bodyHtml(b) {
  if (!b.regions.length) return `<p class="tr-none">${esc(t('trans.none'))}</p>`;
  const more = b.regions.length - SHOWN;
  const total = b.src?.dur || Math.max(...b.regions.map((g) => g.b)) * 1.05;
  return `${stripHtml(b, total)}<div class="tr-rows">${b.regions
    .slice(0, SHOWN)
    .map((g) => regionRow(b, g, false))
    .join(
      '',
    )}</div>${more > 0 ? `<button type="button" class="btn ghost tr-more" data-a="all">${esc(t('trans.more', { n: more }))}</button>` : ''}`;
}

/**
 * Fills the element of the block.
 * @param {module:model~Note} n
 * @param {module:model~Block} block
 * @param {HTMLDivElement} el
 */
function build(n, block, el) {
  const b = /** @type {module:transcription~TranscriptionBlock} */ (block);
  el.innerHTML = `<div class="tr-top"><span class="kind">${esc(t('trans.kind'))}</span></div>
    <div class="tr-head"><div class="tr-names"><input class="tr-title" type="text" maxlength="200" autocomplete="off" aria-label="${esc(t('trans.title'))}" placeholder="${esc(fileTitle(b) || t('trans.title'))}"><small>${esc(sourceText(b))}</small></div><button type="button" class="btn primary" data-a="open">${esc(t('trans.open'))}</button></div>
    <div data-body>${bodyHtml(b)}</div>${toolsHtml()}`;
  const title = /** @type {HTMLInputElement} */ (el.querySelector('.tr-title'));
  title.value = b.title || '';
  title.addEventListener('focus', () => {
    pushSnapshot(n);
    setActive(b.id);
  });
  title.addEventListener('input', () => {
    const v = oneLine(title.value, 200);
    if (v) b.title = v;
    else delete b.title;
    touch(n);
  });
  title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') title.blur();
  });
  el.addEventListener('click', (e) => {
    const hit = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-a]'));
    if (hit) return openTable(state.view.id, b.id, { all: hit.dataset.a === 'all', region: hit.dataset.id });
    if (!(/** @type {HTMLElement} */ (e.target).closest('.tools'))) setActive(b.id);
  });
}

/**
 * Draws the passages again.
 * @param {string} id
 */
function redraw(id) {
  const b = blockById(id);
  if (!b || b.type !== 'transcription') return;
  const body = app.querySelector(`[data-block="${CSS.escape(id)}"] [data-body]`);
  if (body) body.innerHTML = bodyHtml(b);
}

registerBlockKind('transcription', { build, redraw, showPalette: () => {} });
