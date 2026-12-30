/**
 * @module ui/metronome/series
 * @description
 * **Series of time signatures** (2.54) on the screen: its lines under the
 * dial and in the mini-bar, one mark a bar, the line playing lit on the audio
 * clock; on the page of the time signature, the list of its lines and the
 * equivalence of the one chosen.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import { t } from '../../i18n.js';
import {
  EQ_VALUES,
  LINES_MAX,
  LINE_BARS_MAX,
  addLine,
  grouped,
  hasSeries,
  moveLine,
  noteGlyph,
  removeLine,
  seriesLines,
  startSeries,
  stopSeries,
  validEq,
  withEq,
  withLineBars,
} from '../../metronome.js';
import { esc } from '../../util.js';
import * as engine from '../../metro-engine.js';
import { CHEVRON_DOWN, CHEVRON_RIGHT, CHEVRON_UP, CROSS } from '../icons.js';
import { lineTempo, replaceAll } from './settings.js';
import { M, mini, picked, sheet } from './store.js';

/** Lines up to this many bars have one mark a bar. */
const MARKS_MAX = 8;

const sig = (l) => `${l.num}/${l.den}`;
const bars = (l) => t('metro.barsN', { n: l.bars });
/** Groups of a line, when they are uneven. */
const uneven = (l) => (grouped(l.den) && l.groups.some((g) => g !== l.groups[0]) ? l.groups.join('+') : '');
/** An equivalence, as glyphs. */
const eqGlyphs = ([a, b]) => `${noteGlyph(a / 16)} = ${noteGlyph(b / 16)}`;
/** The equivalence of a line, when it changes something. */
const eqOf = (l) => (l.eq && l.eq[0] !== l.eq[1] ? eqGlyphs(l.eq) : '');

/**
 * One mark a bar; a plain progress for a long line.
 * @param {module:metronome/series~SeriesLine} l
 * @returns {string}
 */
const marksHtml = (l) =>
  l.bars > MARKS_MAX
    ? '<span class="sqc"><i class="part"></i></span>'
    : `<span class="sqc">${'<i></i>'.repeat(l.bars)}</span>`;

/**
 * The lines side by side, under the dial. A tap opens a line on its page.
 * @returns {string} Empty without a series.
 */
export function linesHtml() {
  if (!hasSeries(M.s)) return '';
  return `<div class="sq" id="mSeries">${seriesLines(M.s)
    .map((l, i) => {
      const more = eqOf(l) || uneven(l);
      return `<button type="button" class="sqb" data-sline="${i}" aria-label="${esc(`${sig(l)}, ${bars(l)}`)}"><b>${esc(sig(l))}${more ? ` <small${eqOf(l) ? ' class="mus"' : ''}>${esc(more)}</small>` : ''}</b>${marksHtml(l)}</button>`;
    })
    .join('')}</div>`;
}

/**
 * The bars of the series in the mini-bar.
 * @returns {string}
 */
export function miniLinesHtml() {
  if (!hasSeries(M.s)) return '';
  return `<div class="mm-seq" id="mmSeries" aria-hidden="true">${seriesLines(M.s).map(marksHtml).join('')}</div>`;
}

/**
 * The line shown and the next one: "4/4, then 3/4".
 * @returns {string}
 */
export function thenText() {
  const lines = seriesLines(M.s);
  const k = Math.min(M.line, lines.length - 1);
  return t('metro.series.then', { a: sig(lines[k]), b: sig(lines[(k + 1) % lines.length]) });
}

/**
 * Lights the bars played, under the dial, in the mini-bar and on the page of
 * the time signature.
 * @param {?{line: (number|undefined), lineBar: (number|undefined)}} p
 */
export function paintSeries(p) {
  if (!hasSeries(M.s)) return;
  const lines = seriesLines(M.s);
  const at = p && p.line !== undefined && lines[p.line] ? p.line : -1;
  const bar = at < 0 ? -1 : p.lineBar;
  // Outlined: the next line during the last bar of this one; stopped, the line of the dial.
  const last = at >= 0 && bar === lines[at].bars - 1;
  const next = last ? (at + 1) % lines.length : at < 0 && !engine.isRunning() ? M.line : -1;
  for (const box of [sheet.querySelector('#mSeries'), mini.querySelector('#mmSeries')]) {
    if (!box) continue;
    box.querySelectorAll('.sqc').forEach((c, i) => {
      const done = i === at ? bar + 1 : 0;
      c.querySelectorAll('i').forEach((x, b) => {
        if (lines[i].bars > MARKS_MAX) x.style.setProperty('--p', `${(100 * done) / lines[i].bars}%`);
        else x.classList.toggle('done', b < done);
      });
    });
    box.querySelectorAll('.sqb').forEach((b, i) => {
      b.classList.toggle('now', i === at);
      b.classList.toggle('next', i === next);
    });
    // The line playing stays in view when the series is longer than the screen.
    const now = /** @type {HTMLElement} */ (box.querySelector('.now'));
    if (now) {
      const a = now.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (a.left < b.left - 1 || a.right > b.right + 1) box.scrollLeft += a.left - b.left;
    }
  }
  sheet.querySelectorAll('.sqbars').forEach((el, i) => {
    el.classList.toggle('live', i === at);
    el.textContent = i === at ? t('lists.barOf', { n: bar + 1, of: lines[i].bars }) : bars(lines[i]);
  });
}

// ---------- Page of the time signature ----------

/**
 * One time signature, or a series.
 * @returns {string}
 */
export function kindHtml() {
  const on = hasSeries(M.s);
  const tab = (v, label) =>
    `<button type="button" role="tab" data-series="${v}" aria-selected="${(v === 'on') === on}">${esc(label)}</button>`;
  return `<div class="seg mtabs" role="tablist">${tab('off', t('metro.series.one'))}${tab('on', t('metro.series.several'))}</div>`;
}

/**
 * The lines of the series; the one chosen shows its tools.
 * @returns {string}
 */
export function editorHtml() {
  if (!hasSeries(M.s)) return '';
  const lines = seriesLines(M.s);
  const rows = lines
    .map((l, i) => {
      const open = i === M.pick;
      const head = `<button type="button" class="sqhead" data-spick="${i}" aria-expanded="${open}"><b>${esc(sig(l))}</b><small${eqOf(l) ? ' class="mus"' : ''}>${esc([uneven(l), eqOf(l)].filter(Boolean).join(' · '))}</small><span class="grow"></span><span class="sqbars">${esc(bars(l))}</span>${open ? '' : CHEVRON_RIGHT}</button>`;
      return `<li class="sql${open ? ' open' : ''}">${head}${open ? toolsHtml(l, i, lines.length) : ''}</li>`;
    })
    .join('');
  return `<div class="mcard"><ol class="sqlist">${rows}</ol><div class="sqadd"><button type="button" class="btn" data-sadd${lines.length >= LINES_MAX ? ' disabled' : ''}>+ ${esc(t('metro.series.add'))}</button></div></div>`;
}

/**
 * Tools of a line: its bars, up, down, remove.
 * @param {module:metronome/series~SeriesLine} l
 * @param {number} i
 * @param {number} count Lines of the series.
 * @returns {string}
 */
function toolsHtml(l, i, count) {
  const step = (d, label) =>
    `<button type="button" class="btn" data-sbars="${d}" aria-label="${esc(label)}">${d > 0 ? '+' : '&minus;'}</button>`;
  const icon = (what, svg, label, off) =>
    `<button type="button" class="btn ghost icon-btn" data-stool="${esc(what)}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${svg}</button>`;
  const options = Array.from(
    { length: LINE_BARS_MAX },
    (_, n) => `<option${n + 1 === l.bars ? ' selected' : ''}>${n + 1}</option>`,
  ).join('');
  return `<div class="sqtools">${step(-1, t('metro.groupBarsLess'))}<select data-k="lineBars" aria-label="${esc(t('metro.groupBars'))}">${options}</select>${step(1, t('metro.groupBarsMore'))}<span class="grow"></span>${icon('up', CHEVRON_UP, t('common.moveUp'), i === 0)}${icon('down', CHEVRON_DOWN, t('common.moveDown'), i === count - 1)}${icon('remove', CROSS, t('metro.series.remove'), count < 3)}</div>`;
}

/** Equivalences one tap away: the same note, and the two that link simple and compound time. */
const USUAL = [
  [4, 4],
  [4, 6],
  [6, 4],
];

/**
 * Equivalence of the line chosen: the usual ones, any other, and the tempo
 * it gives. The first line has the tempo: it only shows one it was given
 * before it was moved there.
 * @returns {string}
 */
export function eqHtml() {
  if (!hasSeries(M.s)) return '';
  const l = seriesLines(M.s)[M.pick];
  if (!M.pick && !eqOf(l)) return '';
  const [a, b] = l.eq || [4, 4];
  const chips = USUAL.map(
    ([x, y]) =>
      `<label><input type="radio" name="eq" data-k="eq" value="${x}.${y}"${x === a && y === b ? ' checked' : ''} aria-label="${esc(`${t('metro.series.values.' + x)} = ${t('metro.series.values.' + y)}`)}"><span class="mus">${esc(eqGlyphs([x, y]))}</span></label>`,
  ).join('');
  const menu = (k, values, value, label) =>
    `<select data-k="${esc(k)}" aria-label="${esc(label)}">${values.map((x) => `<option value="${x}"${x === value ? ' selected' : ''}>${esc(t('metro.series.values.' + x))}</option>`).join('')}</select>`;
  const near = EQ_VALUES.filter((x) => validEq(a, x));
  return `<div class="mblk"><div class="mblk-top"><span>${esc(t('metro.series.eq'))}</span><span class="mblk-val">${esc(t('metro.series.gives'))} <span class="mus" id="mLineTempo">${esc(lineTempo())}</span></span></div><div class="mchips eqs" role="radiogroup">${chips}</div><div class="mfrac">${menu('eqA', EQ_VALUES.slice(), a, t('metro.series.eqTempo'))}<b>=</b>${menu('eqB', near, b, t('metro.series.eqHere'))}</div></div>`;
}

/**
 * Taps on the lines of the page.
 * @param {DOMStringMap} d Data of the button.
 * @returns {boolean} Handled.
 */
export function onSeriesClick(d) {
  if (d.series) {
    const on = d.series === 'on';
    // Switched on for the first time, the new line is the one to set.
    if (on !== hasSeries(M.s)) pick(on && !M.s.seq ? 1 : 0);
    replaceAll(on ? startSeries(M.s) : stopSeries(M.s));
  } else if (d.spick) {
    pick(Number(d.spick));
    replaceAll(M.s);
  } else if (d.sadd !== undefined) {
    const next = addLine(M.s);
    pick(seriesLines(next).length - 1);
    replaceAll(next);
  } else if (d.sbars) {
    replaceAll(withLineBars(M.s, M.pick, seriesLines(M.s)[M.pick].bars + Number(d.sbars)));
  } else if (d.stool) {
    onTool(d.stool);
  } else return false;
  return true;
}

/**
 * Up, down, remove: the line moved stays chosen.
 * @param {string} what
 */
function onTool(what) {
  const k = M.pick;
  if (what === 'remove') {
    const next = removeLine(M.s, k);
    pick(Math.max(0, k - 1));
    return replaceAll(next);
  }
  const dir = what === 'up' ? -1 : 1;
  const next = moveLine(M.s, k, dir);
  pick(k + dir);
  replaceAll(next);
}

/**
 * Chooses a line. Stopped, the dial shows it too.
 * @param {number} k
 */
export function pick(k) {
  M.pick = k;
  if (!engine.isRunning()) M.line = k;
  M.sel = null;
}

/**
 * Menus and choices of a line.
 * @param {string} k `data-k` of the control.
 * @param {HTMLInputElement} el
 * @returns {boolean} Handled.
 */
export function onSeriesChange(k, el) {
  const eq = seriesLines(M.s)[M.pick]?.eq || [4, 4];
  if (k === 'line') {
    pick(Number(el.value));
    replaceAll(M.s);
  } else if (k === 'lineBars') replaceAll(withLineBars(M.s, M.pick, Number(el.value)));
  else if (k === 'eq') {
    const [a, b] = el.value.split('.').map(Number);
    replaceAll(withEq(M.s, M.pick, a, b));
  } else if (k === 'eqA') {
    const a = Number(el.value);
    replaceAll(withEq(M.s, M.pick, a, validEq(a, eq[1]) ? eq[1] : a));
  } else if (k === 'eqB') replaceAll(withEq(M.s, M.pick, eq[0], Number(el.value)));
  else return false;
  return true;
}

/**
 * On the page of the subdivision: the line whose clicks have their volumes
 * set. Lines in /8 and /16 have none.
 * @returns {string} Empty when there is no choice.
 */
export function lineChoiceHtml() {
  const lines = hasSeries(M.s) ? seriesLines(M.s).map((l, i) => ({ l, i })) : [];
  const own = lines.filter(({ l }) => !grouped(l.den));
  if (own.length < 2) return '';
  const chips = own
    .map(
      ({ l, i }) =>
        `<label><input type="radio" name="line" data-k="line" value="${i}"${i === M.pick ? ' checked' : ''}><span>${esc(sig(l))}</span></label>`,
    )
    .join('');
  return `<div class="mblk"><div class="mblk-top"><span>${esc(t('metro.series.volumes'))}</span></div><div class="mchips" role="radiogroup">${chips}</div></div>`;
}

/** Opening the page of the subdivision: a line that can be subdivided is chosen, if there is one. */
export function pickSubdivided() {
  if (!hasSeries(M.s) || !grouped(picked().den)) return;
  const k = seriesLines(M.s).findIndex((l) => !grouped(l.den));
  if (k >= 0) pick(k);
}
