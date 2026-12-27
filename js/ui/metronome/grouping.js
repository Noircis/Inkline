/**
 * @module ui/metronome/grouping
 * @description
 * Pieces of the grouping (2.45) shown in several places: its values as notes,
 * how far the phrase is, the notes of the bar in the mini-bar, and their
 * lights, on the audio clock.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import { t } from '../../i18n.js';
import { groupingBars, groupingNoteAt, groupingNotes, pulseSeconds, spiralSvg } from '../../metronome.js';
import { M, mini, sheet } from './store.js';

/** Flags of a single note, or beams of a triplet. */
const FLAGS = { e: 1, et: 1, s: 2, st: 2 };

/**
 * A value as notes: one, or three under a 3.
 * @param {string} v One of the values of the grouping.
 * @returns {string} SVG.
 */
export function valueGlyph(v) {
  const trip = v.endsWith('t');
  const open = v[0] === 'h';
  const flags = FLAGS[v] || 0;
  let html = (trip ? [9, 25, 41] : [25])
    .map(
      (x) =>
        `<ellipse class="${open ? 'open' : 'full'}" cx="${x}" cy="30.5" rx="4.6" ry="3.4" transform="rotate(-20 ${x} 30.5)"/><path d="M${x + 4.4} 30V13"/>`,
    )
    .join('');
  for (let f = 0; f < flags; f++)
    html += trip
      ? `<path class="beam" d="M12.6 ${14 + f * 5}H46.2"/>`
      : `<path d="M29.4 ${13 + f * 5}c1 4 6 4.5 5 10"/>`;
  if (trip)
    html += `<text x="29.4" y="9">3</text>${flags ? '' : '<path d="M13.4 10V6.5H23M36 6.5h9.4V10"/>'}`;
  return `<svg class="gval" viewBox="0 ${trip ? 0 : 5} 54 36" aria-hidden="true">${html}</svg>`;
}

/** Phrases up to this many bars have one mark a bar. */
const STEPS_MAX = 16;

/**
 * How far the phrase is: one mark a bar, or a plain bar when it is long.
 * @returns {string}
 */
export function phraseHtml() {
  const n = groupingBars(M.s);
  return n > STEPS_MAX
    ? '<span class="mramp-bar" aria-hidden="true"><span id="mPhraseFill"></span></span>'
    : `<span class="gsteps" id="mPhrase" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
}

/**
 * Bar of the phrase, as text.
 * @param {number} bar From 0.
 * @returns {string}
 */
export const phraseText = (bar) => t('metro.groupBar', { n: bar + 1, total: groupingBars(M.s) });

/**
 * The notes of a bar on a line, for the mini-bar.
 * @param {number} bar
 * @returns {string}
 */
export function stripHtml(bar) {
  return groupingNotes(M.s, bar)
    .map((n) => {
      const cls = !n.level ? 'rest' : n.first ? 'first' : 'note';
      return `<i class="${cls}" data-gk="${n.k}" style="left:${(n.a * 100).toFixed(2)}%;width:${((n.b - n.a) * 100).toFixed(2)}%"></i>`;
    })
    .join('');
}

/**
 * Bar of the phrase and note under way, on the audio clock.
 * @param {?{beat: number, phrase: number, into: number, tempo: number}} p
 * @returns {?{bar: number, k: number}} `null` without grouping, or when nothing sounds.
 */
export function noteOf(p) {
  if (!p || !M.s.grouping.on) return null;
  const bar = p.phrase % groupingBars(M.s);
  const beat = p.beat + Math.min(0.999999, Math.max(0, p.into / pulseSeconds(M.s, p.tempo)));
  return { bar, k: groupingNoteAt(M.s, bar, Math.min(0.999999, beat / M.s.num)) };
}

/**
 * Bar drawn last in the sheet and in the mini-bar. A redraw starts from bar 0.
 */
const drawnBar = new WeakMap();

/**
 * Draws the bar being played where it is not drawn yet.
 * @param {string} sel The element drawn.
 * @param {HTMLElement} root
 * @param {number} bar
 * @param {function(number): string} html
 * @returns {?Element}
 */
function drawBar(sel, root, bar, html) {
  const el = root.querySelector(sel);
  if (el && (drawnBar.get(el) || 0) !== bar) {
    el.innerHTML = html(bar);
    drawnBar.set(el, bar);
  }
  return el;
}

/**
 * Lights the note under way on the spiral and in the mini-bar, and shows the
 * bar of the phrase.
 * @param {?{beat: number, phrase: number, into: number, tempo: number, silent: boolean}} p
 */
export function paintGrouping(p) {
  if (!M.s.grouping.on) return;
  const at = noteOf(p);
  const bar = at ? at.bar : 0;
  for (const el of [
    drawBar('#mSpiral', sheet, bar, (b) => spiralSvg(M.s, b)),
    drawBar('#mmGroup', mini, bar, stripHtml),
  ]) {
    if (!el) continue;
    el.querySelectorAll('[data-gk]').forEach((x) =>
      x.classList.toggle('on', !!at && /** @type {HTMLElement} */ (x).dataset.gk === String(at.k)),
    );
    el.classList.toggle('silent-bar', !!p && p.silent);
  }
  const total = groupingBars(M.s);
  const text = sheet.querySelector('#mPhraseText');
  if (text) text.textContent = phraseText(bar);
  const wheel = sheet.querySelector('#mWheelBar');
  if (wheel) wheel.textContent = `${bar + 1}/${total}`;
  sheet.querySelectorAll('#mPhrase i').forEach((x, i) => x.classList.toggle('done', !!at && i <= bar));
  const fill = /** @type {HTMLElement} */ (sheet.querySelector('#mPhraseFill'));
  if (fill) fill.style.width = at ? `${Math.round((100 * (bar + 1)) / total)}%` : '0';
}
