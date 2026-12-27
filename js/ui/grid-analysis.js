/**
 * @module ui/grid-analysis
 * @description
 * **Analysis** tab of the chord chart palette (2.26): a chord is selected
 * (tap or ◀ ▶), and the keypad gives its degree, its secondary target, a
 * tritone substitute, its link to the next chord and a key area starting at
 * its measure. The data and the way it is written are in
 * {@link module:analysis|analysis}.
 *
 * ✨ proposes an analysis of the whole chart ({@link module:auto-analysis|auto-analysis}):
 * chords not analyzed yet and new key areas only; ↶ takes it back.
 *
 * Also draws the links on screen: the chart is HTML, so the places of the
 * degrees are only known once it is laid out; an SVG layer over the chart
 * receives the strokes ({@link drawLinks}).
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';
import { state, curNote, touch } from './state.js';
import { SPARK } from './icons.js';
import { getMeta } from '../storage.js';
import { pushSnapshot } from '../history.js';
import { keyLabel, gridLinks } from '../grid.js';
import {
  LINKS,
  AREA_KEYS,
  isChord,
  keyAt,
  nextChord,
  prevChord,
  chordFrom,
  degreeLabel,
  linkShapes,
} from '../analysis.js';
import { proposeAnalysis, applyAnalysis } from '../auto-analysis.js';

const panel = /** @type {HTMLElement} */ (document.getElementById('gAn'));

/** The Analysis tab is open. */
let on = false;
/**
 * Chord being analyzed.
 * @type {?{m: number, j: number}}
 */
let sel = null;

/** Message shown for a moment in the info line (after ✨). */
let notice = '';
let noticeTimer = 0;

/** Redraws a chart (given by `ui/grid-ui`, which imports this module). */
let redraw = (/** @type {string} */ _id) => {};

/**
 * @param {{redraw: function(string): void}} ctx
 */
export function initGridAnalysis(ctx) {
  redraw = ctx.redraw;
}

/**
 * Writing of the degrees chosen in Settings.
 * @returns {'min'|'full'}
 */
export function analysisStyle() {
  return getMeta().anStyle === 'full' ? 'full' : 'min';
}

/**
 * Is the Analysis tab open?
 * @returns {boolean}
 */
export function analysisOn() {
  return on;
}

/**
 * Opens or closes the Analysis tab for a chart: the chord selected is the
 * first one of the selected measure (or after it).
 * @param {boolean} v
 * @param {?module:model~GridBlock} b
 */
export function setAnalysisOn(v, b) {
  on = v;
  if (on && b) sel = chordFrom(b, state.sel ?? 0) || chordFrom(b, 0);
  if (on && b && sel) state.sel = sel.m;
}

/**
 * How a chart shows its analysis.
 * @param {module:model~GridBlock} b
 * @returns {module:grid~GridAnalysisView}
 */
export function analysisView(b) {
  const editing = on && state.activeId === b.id;
  return { style: analysisStyle(), sel: editing ? sel : null, edit: editing };
}

/**
 * A tap on a measure while the tab is open: the chord under the finger, or
 * the first chord of the measure.
 * @param {module:model~GridBlock} b
 * @param {number} m
 * @param {Element} target
 */
export function tapChord(b, m, target) {
  const gc = /** @type {HTMLElement} */ (target.closest('[data-j]'));
  const j = gc ? Number(gc.dataset.j) : -1;
  sel = j >= 0 && isChord(b.measures[m].ch[j]) ? { m, j } : chordFrom(b, m);
  if (sel) state.sel = sel.m;
}

/**
 * ◀ ▶ of the palette: previous or next chord.
 * @param {module:model~GridBlock} b
 * @param {number} dir
 */
export function stepChord(b, dir) {
  const from = sel || { m: state.sel ?? 0, j: -1 };
  const to = dir > 0 ? nextChord(b, from.m, from.j) : prevChord(b, from.m, from.j);
  if (to) {
    sel = to;
    state.sel = to.m;
  }
}

/**
 * Info line of the palette: the chord and how it is analyzed.
 * @param {module:model~GridBlock} b
 * @returns {string}
 */
export function analysisInfo(b) {
  if (notice) return notice;
  if (!sel || !b.measures[sel.m]) return t('analysis.tapChord');
  const m = b.measures[sel.m];
  const c = m.ch[sel.j];
  const a = m.an && m.an[sel.j];
  return (
    t('grid.measureN', { n: sel.m + 1 }) +
    ' · ' +
    c.replace('b', '♭').replace('#', '♯') +
    (a ? ' · ' + degreeLabel(a, c, analysisStyle(), keyAt(b, sel.m)) : '')
  );
}

/**
 * Fills the keypad from the chord selected.
 * @param {module:model~GridBlock} b
 */
export function renderPanel(b) {
  const m = sel && b.measures[sel.m];
  const a = (m && m.an && m.an[sel.j]) || null;
  const dis = m ? '' : ' disabled';
  // Accidental, target and link need a degree first.
  const needs = (k) => !a && !/^(d:|sub|clear)/.test(k);
  const btn = (k, label, pressed, extra = '') =>
    `<button type="button" data-an="${k}" aria-pressed="${pressed}"${m && !needs(k) ? '' : ' disabled'}${extra}>${label}</button>`;
  const deg = [1, 2, 3, 4, 5, 6, 7]
    .map((d) => btn(`d:${d}`, ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d - 1], !!a && !a.sub && a.d === d))
    .join('');
  const acc =
    btn('a:-1', '♭', !!a && a.a === -1, ` aria-label="${esc(t('analysis.flat'))}"`) +
    btn('a:1', '♯', !!a && a.a === 1, ` aria-label="${esc(t('analysis.sharp'))}"`);
  const of = [0, 2, 3, 4, 5, 6, 7]
    .map((d) =>
      btn(
        `of:${d}`,
        d ? '/' + ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d] : '–',
        d ? !!a && a.of === d : !!a && !a.of,
        d ? '' : ` aria-label="${esc(t('analysis.noTarget'))}"`,
      ),
    )
    .join('');
  const ln = [
    ['0', '–', t('analysis.noLink')],
    ['br', '⌐¬', t('analysis.links.br')],
    ['ar', '→', t('analysis.links.ar')],
    ['sa', '⇢', t('analysis.links.sa')],
  ]
    .map(([k, label, aria]) =>
      btn(`ln:${k}`, label, k === '0' ? !!a && !a.ln : !!a && a.ln === k, ` aria-label="${esc(aria)}"`),
    )
    .join('');
  const ak = m ? m.ak || '' : '';
  const keys = ['', ...AREA_KEYS]
    .map((k) => `<option value="${k}"${k === ak ? ' selected' : ''}>${esc(k ? keyLabel(k) : '–')}</option>`)
    .join('');
  const any = b.measures.some((x) => x.ch.some(isChord));
  panel.innerHTML = `<button type="button" class="an-auto" data-an="auto"${any ? '' : ' disabled'}>${SPARK} ${esc(t('analysis.propose'))}</button>
<div class="pal-row g-row an-row">${acc}${deg}</div>
<div class="pal-row g-row an-row">${of}${btn('sub', 'subV', !!a && !!a.sub)}</div>
<div class="an-line"><span>${esc(t('analysis.toNext'))}</span><div class="pal-row g-row an-row">${ln}</div></div>
<div class="an-line"><label for="gAnKey">${esc(t('analysis.area'))}</label><select id="gAnKey" data-an-key${dis}>${keys}</select>${btn('clear', esc(t('analysis.clear')), false, ' class="an-clear"')}<button type="button" class="an-clear" data-g="undo" aria-label="${esc(t('analysis.undo'))}">&#8630;</button></div>`;
}

/**
 * A key of the keypad.
 * @param {module:model~GridBlock} b
 * @param {string} k `d:5`, `a:-1`, `of:4`, `sub`, `ln:br`, `clear`.
 */
export function applyKey(b, k) {
  const n = curNote();
  if (n && k === 'auto') {
    propose(n, b);
    return;
  }
  if (!n || !sel || !b.measures[sel.m]) return;
  const m = b.measures[sel.m];
  pushSnapshot(n);
  const an = (m.an = (m.an || []).slice(0, m.ch.length));
  while (an.length <= sel.j) an.push(null);
  /** @type {module:analysis~ChordAnalysis} */
  const [what, v] = k.split(':');
  if (!an[sel.j] && what !== 'd' && what !== 'sub' && what !== 'clear') return;
  const cur = an[sel.j] ? { ...an[sel.j] } : { d: 1 };
  if (what === 'clear') an[sel.j] = null;
  else {
    if (what === 'd') {
      cur.d = Number(v);
      delete cur.sub;
    } else if (what === 'a') {
      if (cur.a === Number(v)) delete cur.a;
      else cur.a = Number(v);
      delete cur.sub;
    } else if (what === 'of') {
      if (Number(v)) cur.of = Number(v);
      else delete cur.of;
    } else if (what === 'sub') {
      if (cur.sub) delete cur.sub;
      else {
        cur.sub = true;
        cur.d = 5;
        delete cur.a;
      }
    } else if (what === 'ln') {
      if (LINKS.includes(v)) cur.ln = /** @type {'br'|'ar'|'sa'} */ (v);
      else delete cur.ln;
    }
    an[sel.j] = cur;
  }
  while (an.length && !an[an.length - 1]) an.pop();
  if (!an.length) delete m.an;
  touch(n);
  redraw(b.id);
}

/**
 * ✨: proposes an analysis and writes it (undoable as one step).
 * @param {module:model~Note} n
 * @param {module:model~GridBlock} b
 */
function propose(n, b) {
  const p = proposeAnalysis(b);
  const count = p.chords.length + p.areas.length;
  if (count) {
    pushSnapshot(n);
    applyAnalysis(b, p);
    touch(n);
  }
  notice = count
    ? t('analysis.proposed', { n: p.chords.length }) +
      (p.areas.length ? ' · ' + t('analysis.areasN', { n: p.areas.length }) : '')
    : t('analysis.nothing');
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => {
    notice = '';
    redraw(b.id);
  }, 4000);
  redraw(b.id);
}

/**
 * Key area menu: the key that starts at the measure of the chord selected.
 * @param {module:model~GridBlock} b
 * @param {string} key iReal key, or empty for none.
 */
export function setArea(b, key) {
  const n = curNote();
  if (!n || !sel || !b.measures[sel.m]) return;
  pushSnapshot(n);
  const m = b.measures[sel.m];
  if (key) m.ak = key;
  else delete m.ak;
  touch(n);
  redraw(b.id);
}

/**
 * Draws the links of a chart shown on screen, from the places of its degrees.
 * @param {HTMLElement} wrap Element holding the chart.
 * @param {module:model~GridBlock} b
 */
export function drawLinks(wrap, b) {
  const grid = /** @type {HTMLElement} */ (wrap.querySelector('.grid'));
  const svg = grid && grid.querySelector('.glinks');
  if (!svg) return;
  const g = grid.getBoundingClientRect();
  svg.setAttribute('width', String(g.width));
  svg.setAttribute('height', String(g.height));
  svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
  const shown = grid.querySelectorAll('[data-gm]:not(.add)').length;
  const box = (p) => {
    const el = grid.querySelector(`[data-a="${p.m}:${p.j}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x0: r.left - g.left, x1: r.right - g.left, y: r.bottom - g.top };
  };
  let out = '';
  gridLinks(b, shown).forEach((l) => {
    const a = box(l.from);
    const z = box(l.to);
    if (!a || !z) return;
    linkShapes(l.kind, a, z, 2, g.width - 2).forEach((sh) => {
      out += `<path class="glk${sh.dashed ? ' dash' : ''}" d="${sh.d}"/>`;
    });
  });
  svg.innerHTML = out;
}
