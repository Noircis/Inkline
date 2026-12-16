/**
 * @module ui/zoom
 * @description
 * **Zoom of the staves** (2.39): one setting for the whole app, from 50 to 140 %
 * ({@link module:ui/staff-size.ZOOMS|ZOOMS}). Smaller, more measures fit on a line (reading a
 * sheet); larger, notes are easier to place with a finger.
 *
 * The note and sheet screens show a chip with the current zoom under the title; it opens a slider.
 * Settings > Display has the same slider.
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';
import { ZOOMS, zoomPercent, setZoom } from './staff-size.js';
import { LOUPE } from './icons.js';

/**
 * A slider over the zoom steps, with the value shown next to it.
 * @param {string} id Id of the input.
 * @returns {string}
 */
export function zoomSliderHtml(id) {
  const k = Math.max(0, ZOOMS.indexOf(zoomPercent()));
  return `<label class="zoom-slider"><span class="sr">${esc(t('zoom.label'))}</span><input type="range" id="${esc(id)}" min="0" max="${ZOOMS.length - 1}" step="1" value="${k}"><output data-zoom-val>${ZOOMS[k]} %</output></label>`;
}

/**
 * Wires a zoom slider: each step is stored at once, then `changed` redraws.
 * @param {HTMLElement} root Element holding the slider.
 * @param {string} id Id of the input.
 * @param {function(number)} changed Receives the new zoom in percent.
 */
export function bindZoomSlider(root, id, changed) {
  const input = /** @type {HTMLInputElement} */ (root.querySelector('#' + CSS.escape(id)));
  const out = root.querySelector('[data-zoom-val]');
  input.addEventListener('input', () => {
    const z = ZOOMS[Number(input.value)] || 100;
    setZoom(z);
    out.textContent = `${z} %`;
    changed(z);
  });
}

/**
 * Chip under a note's title: the current zoom; a tap shows or hides the slider below it.
 * @returns {string}
 */
export function zoomChipHtml() {
  return `<button type="button" class="chip zoom-chip" id="zoomBtn" aria-expanded="false" aria-controls="zoomBar" aria-label="${esc(t('zoom.label'))}">${LOUPE}<span data-zoom-chip>${zoomPercent()} %</span></button>`;
}

/**
 * The slider bar opened by the chip (hidden at first).
 * @returns {string}
 */
export function zoomBarHtml() {
  return `<div class="zoom-bar" id="zoomBar" hidden>${zoomSliderHtml('zoomIn')}</div>`;
}

/**
 * Wires the chip and its bar on a note screen.
 * @param {HTMLElement} root The screen.
 * @param {function()} redraw Redraws the staves.
 */
export function bindZoomChip(root, redraw) {
  const btn = /** @type {HTMLElement} */ (root.querySelector('#zoomBtn'));
  const bar = /** @type {HTMLElement} */ (root.querySelector('#zoomBar'));
  btn.addEventListener('click', () => {
    bar.hidden = !bar.hidden;
    btn.setAttribute('aria-expanded', String(!bar.hidden));
  });
  bindZoomSlider(bar, 'zoomIn', (z) => {
    root.querySelector('[data-zoom-chip]').textContent = `${z} %`;
    redraw();
  });
}
