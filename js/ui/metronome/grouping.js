/**
 * @module ui/metronome/grouping
 * @description
 * Pieces of the grouping (2.45) shown in several places: its values as notes,
 * how far the phrase is, the notes of the bar in the mini-bar, the phrase
 * written as a rhythm (2.46), and their lights, on the audio clock.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import { t } from '../../i18n.js';
import { esc } from '../../util.js';
import { geom } from '../../layout.js';
import { staffSvg } from '../../render-staff.js';
import {
  groupingBars,
  groupingBlock,
  groupingNoteAt,
  groupingNotes,
  lineView,
  pulseSeconds,
  spiralSvg,
  wheelSvg,
  writtenAt,
} from '../../metronome.js';
import { staffFormat, staffWidth } from '../staff-size.js';
import { M, mini, sheet, shown, views } from './store.js';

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
  const n = groupingBars(shown());
  return n > STEPS_MAX
    ? '<span class="mramp-bar" aria-hidden="true"><span id="mPhraseFill"></span></span>'
    : `<span class="gsteps" id="mPhrase" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
}

/**
 * Bar of the phrase, as text.
 * @param {number} bar From 0.
 * @returns {string}
 */
export const phraseText = (bar) => t('metro.groupBar', { n: bar + 1, total: groupingBars(shown()) });

/**
 * The notes of a bar on a line, for the mini-bar.
 * @param {number} bar
 * @returns {string}
 */
export function stripHtml(bar) {
  return groupingNotes(shown(), bar)
    .map((n) => {
      const cls = !n.level ? 'rest' : n.first ? 'first' : 'note';
      return `<i class="${cls}" data-gk="${n.k}" style="left:${(n.a * 100).toFixed(2)}%;width:${((n.b - n.a) * 100).toFixed(2)}%"></i>`;
    })
    .join('');
}

// ---------- Written as a rhythm (2.46) ----------

/**
 * Is the grouping shown written? Chosen, and possible ({@link module:metronome/written|written}).
 * @returns {boolean}
 */
export const showsWritten = () => shown().written && !!groupingBlock(shown());

/**
 * Choice between the spiral and the rhythm.
 * @returns {string}
 */
export function viewChoice() {
  const on = showsWritten();
  const can = !!groupingBlock(shown());
  const tab = (v, label, off) =>
    `<button type="button" role="radio" data-gview="${v}" aria-checked="${(v === 'rhythm') === on}"${off ? ' disabled' : ''}>${esc(label)}</button>`;
  return `<div class="seg gviews" role="radiogroup" aria-label="${esc(t('metro.groupView'))}">${tab('wheel', t('metro.groupWheel'), false)}${tab('rhythm', t('metro.groupWritten'), !can)}</div>`;
}

/** Box of the written phrase: drawn by {@link paintGrouping}, once its width is known. */
export const scoreHtml = () =>
  `<div class="gscore" tabindex="0" role="group" aria-label="${esc(t('metro.groupWritten'))}"></div>`;

/**
 * The grouping, for a screen of its own: the choice, then the spiral or the rhythm.
 * @returns {string}
 */
export function groupingViewHtml() {
  return `${viewChoice()}${showsWritten() ? scoreHtml() : wheelSvg(shown())}<p class="gphrase mhint">${esc(phraseText(0))}</p>`;
}

/**
 * Where the items of each written phrase are, and the item lit last.
 * @type {WeakMap.<Element, {places: Array.<module:metronome/written~WrittenPlace>, lines: Array.<number>, height: number, lit: number}>}
 */
const scores = new WeakMap();

/**
 * Draws the phrase in its box. The first note of each group has an accent
 * under it: the groups show over the barlines.
 * @param {HTMLElement} el
 */
function drawScore(el) {
  const w = groupingBlock(shown());
  if (!w || !el.clientWidth) return;
  const { svg, L } = staffSvg(w.block, staffWidth(el), { fmt: staffFormat() });
  const { pos } = L.parts[0];
  const marks = w.places
    .map((p, i) => {
      if (!p.first) return '';
      const y = geom(L, pos[i].sys).line + 20;
      return `<path class="gacc" d="M${pos[i].x - 5} ${y - 3.5}l10 3.5-10 3.5"/>`;
    })
    .join('');
  el.innerHTML = svg.replace('</svg>', `${marks}</svg>`);
  scores.set(el, { places: w.places, lines: pos.map((p) => p.sys), height: L.SH, lit: -1 });
}

/**
 * Lights the item being played, and brings its line into view.
 * @param {HTMLElement} el
 * @param {?{bar: number, f: number}} at
 */
function paintScore(el, at) {
  if (!scores.has(el)) drawScore(el);
  const sc = scores.get(el);
  if (!sc) return;
  const i = at ? writtenAt(shown(), sc.places, at.bar, at.f) : -1;
  if (i === sc.lit) return;
  const items = el.querySelectorAll('g.it');
  if (items[sc.lit]) items[sc.lit].classList.remove('play');
  if (items[i]) items[i].classList.add('play');
  const line = sc.lines[Math.max(0, i)];
  if (i >= 0 && line !== sc.lines[sc.lit]) {
    // One line above stays, to see where one comes from.
    const svg = el.querySelector('svg');
    const scale = svg.getBoundingClientRect().height / svg.viewBox.baseVal.height;
    el.scrollTo({ top: Math.max(0, line - 1) * sc.height * scale, behavior: 'smooth' });
  }
  sc.lit = i;
}

// ---------- Lights ----------

/**
 * Bar of the phrase and note under way, on the audio clock.
 * @param {?{beat: number, phrase: number, into: number, tempo: number}} p
 * @returns {?{bar: number, beat: number, f: number, k: number}} `f`: place in the bar (0 to 1).
 *   `null` without grouping, or when nothing sounds.
 */
export function noteOf(p) {
  if (!p || !M.s.grouping.on) return null;
  const s = lineView(M.s, p.line || 0);
  const bar = p.phrase % groupingBars(s);
  const beat = p.beat + Math.min(0.999999, Math.max(0, p.into / pulseSeconds(s, p.tempo)));
  const f = Math.min(0.999999, beat / s.num);
  return { bar, beat: p.beat, f, k: groupingNoteAt(s, bar, f) };
}

/** What each drawing shows: the bar, and for a spiral the beat it starts at. A redraw starts from bar 0. */
const drawnAt = new WeakMap();

/**
 * Draws a spiral or the notes of a bar again where they show another place.
 * @param {Element} el
 * @param {string} place
 * @param {function(): string} html
 */
function redraw(el, place, html) {
  if ((drawnAt.get(el) || '0') === place) return;
  el.innerHTML = html();
  drawnAt.set(el, place);
}

/**
 * Lights the note under way on the spiral, in the rhythm and in the mini-bar,
 * and shows the bar of the phrase.
 * @param {?{beat: number, phrase: number, into: number, tempo: number, silent: boolean}} p
 */
export function paintGrouping(p) {
  const at = noteOf(p);
  const bar = at ? at.bar : 0;
  const beat = at ? at.beat : 0;
  const silent = !!p && p.silent;
  const light = (el) => {
    el.querySelectorAll('[data-gk]').forEach((x) =>
      x.classList.toggle('on', !!at && /** @type {HTMLElement} */ (x).dataset.gk === String(at.k)),
    );
    el.classList.toggle('silent-bar', silent);
  };
  const total = groupingBars(shown());
  for (const root of [sheet, ...views]) {
    root.querySelectorAll('.gsp').forEach((el) => {
      // On every beat, the spiral moves on: what was played leaves it.
      redraw(el, bar || beat ? `${bar}.${beat}` : '0', () => spiralSvg(shown(), bar, beat / shown().num));
      light(el);
    });
    root.querySelectorAll('.gscore').forEach((el) => {
      paintScore(/** @type {HTMLElement} */ (el), at);
      el.classList.toggle('silent-bar', silent);
    });
    root.querySelectorAll('.gphrase').forEach((el) => (el.textContent = phraseText(bar)));
    root.querySelectorAll('.gbar').forEach((el) => (el.textContent = `${bar + 1}/${total}`));
  }
  if (!shown().grouping.on) return;
  const strip = mini.querySelector('#mmGroup');
  if (strip) {
    redraw(strip, String(bar), () => stripHtml(bar));
    light(strip);
  }
  sheet.querySelectorAll('#mPhrase i').forEach((x, i) => x.classList.toggle('done', !!at && i <= bar));
  const fill = /** @type {HTMLElement} */ (sheet.querySelector('#mPhraseFill'));
  if (fill) fill.style.width = at ? `${Math.round((100 * (bar + 1)) / total)}%` : '0';
}
