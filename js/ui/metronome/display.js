/**
 * @module ui/metronome/display
 * @description
 * What moves while playing: mini-bar, beat lights, ramp progress, polyrhythm and grouping lights, vibration and flash, wake lock.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import {
  LEVEL_MAX,
  clickAt,
  hasSeries,
  heardLevels,
  lineView,
  meterLabel,
  pulseSeconds,
  rampBars,
  unitGlyph,
} from '../../metronome.js';
import { esc } from '../../util.js';
import { noteOf, paintGrouping, stripHtml } from './grouping.js';
import { paintTempo } from './settings.js';
import { CHEVRON_UP, STOP } from '../icons.js';
import { miniLinesHtml, paintSeries, thenText } from './series.js';
import { M, flashEl, hooks, mini, sheet, shown, views } from './store.js';

/**
 * Content of the mini-bar: the beats across the whole width, then the tempo
 * (which opens the sheet), − + and Stop. Only the text shrinks, so the
 * buttons stay on the screen with any time signature.
 * @returns {string}
 */
function miniHtml() {
  const step = lists.miniStep();
  const g = shown().grouping;
  const played = g.heard.filter(Boolean).length;
  const lights = heardLevels(shown())
    .map((v) => `<span class="mm-dot lv${v}"></span>`)
    .join('');
  const nudge = (m, n, sign) =>
    `<button type="button" class="btn icon-btn" data-m="${m}" aria-label="${esc(t('metro.stepN', { n }))}">${sign}</button>`;
  return `<div class="mm-beats" id="mmBeats" aria-hidden="true" data-ln="${M.line}">${lights}</div>${miniLinesHtml()}${g.on ? `<div class="mm-group" id="mmGroup" aria-hidden="true">${stripHtml(0)}</div>` : ''}
<div class="mm-in"><button type="button" class="mm-open" data-m="open" aria-label="${esc(t('metro.expand'))}">${CHEVRON_UP}<span class="mm-txt"><span class="mm-tempo">${shown().ramp.on ? '&#10548; ' : ''}${unitGlyph(shown())} ${shown().tempo}</span><small><span class="mm-meter">${esc(hasSeries(M.s) ? thenText() : meterLabel(M.s))}</span>${g.on ? ` · ${esc(t('metro.groupShort', { a: played, n: g.n }))}` : ''}${step ? ` · ${esc(t('lists.step'))} <span class="mm-step">${esc(step)}</span>` : ''}</small></span></button>${nudge('minus', '-1', '&minus;')}${nudge('plus', '+1', '+')}<button type="button" class="btn primary mm-stop" data-m="stop" aria-label="${esc(t('metro.stop'))}">${STOP}</button></div>`;
}

/** Shows the mini-bar while playing with the sheet closed; reserves its height. */
export function renderMini() {
  const show = engine.isRunning() && !M.sheetOpen && M.miniAllowed;
  mini.hidden = !show;
  if (show) {
    mini.innerHTML = miniHtml();
    M.lastK = null;
  }
  document.documentElement.style.setProperty('--metro-h', show ? mini.offsetHeight + 'px' : '0px');
}

/**
 * Click of the subdivision sounding (0: the pulse itself), on the audio clock.
 * @param {{into: number, tempo: number, line: (number|undefined)}} p
 * @returns {number}
 */
function clickOf(p) {
  const s = lineView(M.s, p.line || 0);
  return clickAt(s, p.into / pulseSeconds(s, p.tempo));
}

/**
 * Does a drawing show the line being played?
 * @param {Element} el
 * @param {{line: (number|undefined)}} p
 * @returns {boolean}
 */
function showsLine(el, p) {
  const box = /** @type {HTMLElement} */ (el.closest('[data-ln]'));
  return !box || Number(box.dataset.ln) === (p.line || 0);
}

/**
 * Lights the sounding pulse in the sheet and the mini-bar, and on the dial
 * the click of the subdivision, or the note of the grouping.
 * @param {?{k: number, beat: number, bar: number, phrase: number, level: number, silent: boolean, cut: (Array.<boolean>|undefined), into: number, tempo: number}} p
 */
export function paintLights(p) {
  const silent = !!p && p.silent;
  for (const [box, sel] of [
    [sheet.querySelector('#mBeats'), '[data-mbar], .mlight'],
    ...[sheet, ...views].map((x) => [x.querySelector('.gwheel'), '.sg']),
    [mini.querySelector('#mmBeats'), '.mm-dot'],
  ]) {
    if (!box) continue;
    const here = !!p && showsLine(box, p);
    box.querySelectorAll(sel).forEach((el, i) => el.classList.toggle('on', here && i === p.beat));
    box.classList.toggle('silent-bar', silent);
  }
  const c = p ? clickOf(p) : 0;
  const click = p ? `${p.beat}.${c}` : '';
  // Silenced on its own (2.53), or with its pulse.
  const cut = !!p && (p.cut?.[c] ?? silent);
  sheet.querySelectorAll('[data-click]').forEach((el) => {
    const on = /** @type {SVGElement} */ (el).dataset.click === click && showsLine(el, p);
    el.classList.toggle('on', on);
    el.classList.toggle('cut', on && cut);
  });
  const pb = sheet.querySelector('#mPoly');
  if (pb) {
    const hit = p && p.poly ? p.poly.hit : -1;
    pb.querySelectorAll('.mpoly-dot, .mhit').forEach((el, i) => el.classList.toggle('on', i === hit));
    pb.classList.toggle('silent-bar', !!(p && p.poly && p.poly.silent));
  }
  paintGrouping(p);
  paintSeries(p);
  if (p && shown().ramp.on) showRamp(p);
}

/**
 * During a ramp: the tempo playing now (the big number and the mini-bar),
 * and the progress of the ramp.
 * @param {{bar: number, tempo: number}} p
 */
function showRamp(p) {
  paintTempo(p.tempo);
  const mt = mini.querySelector('.mm-tempo');
  if (mt) mt.textContent = `\u2934 ${unitGlyph(shown())} ${p.tempo}`;
  const fill = /** @type {HTMLElement} */ (sheet.querySelector('#mRampFill'));
  if (fill) {
    const total = rampBars(shown());
    const done = shown().ramp.end === 'loop' ? p.bar % total : Math.min(p.bar, total);
    fill.style.width = `${Math.round((100 * done) / total)}%`;
  }
}

/** Animation loop: lights, and vibration / flash on each new audible pulse. */
function loop() {
  M.raf = 0;
  if (!engine.isRunning() || document.hidden) return;
  const p = engine.position();
  if (p && p.tempo) M.liveTempo = p.tempo;
  lists.tick(p, sheet, mini);
  // Another line of the series sounds: the dial and the mini-bar show it.
  if (p && (p.line || 0) !== M.line && !M.held) hooks.showLine(p.line || 0);
  const pk = p && p.poly ? p.poly.k : null;
  const click = p && M.sheetOpen ? clickOf(p) : 0;
  const note = noteOf(p);
  const gk = note ? note.k : -1;
  if (p && p.k === M.lastK && (pk !== M.lastPolyK || click !== M.lastClick || gk !== M.lastNote))
    paintLights(p);
  M.lastNote = gk;
  M.lastClick = click;
  M.lastPolyK = pk;
  if (p && p.k !== M.lastK) {
    const first = M.lastK === null;
    M.lastK = p.k;
    paintLights(p);
    if (!first && p.level && !p.silent) {
      if (shown().vibrate && navigator.vibrate) navigator.vibrate(p.level === LEVEL_MAX ? 45 : 25);
      if (shown().flash) {
        flashEl.classList.remove('go', 'strong');
        void flashEl.offsetWidth; // restart the animation
        flashEl.classList.add('go');
        if (p.level === LEVEL_MAX) flashEl.classList.add('strong');
      }
    }
  }
  M.raf = requestAnimationFrame(loop);
}

/** Starts the light loop if needed. */
export function kick() {
  if (!M.raf && engine.isRunning() && !document.hidden) M.raf = requestAnimationFrame(loop);
}

/** Holds or releases the screen Wake Lock according to the settings. */
export async function syncWake() {
  const want = engine.isRunning() && shown().wake && !document.hidden;
  if (want && !M.wake && navigator.wakeLock) {
    try {
      M.wake = await navigator.wakeLock.request('screen');
      M.wake.addEventListener('release', () => (M.wake = null));
    } catch (e) {
      M.wake = null;
    }
  } else if (!want && M.wake) {
    M.wake.release().catch(() => {});
    M.wake = null;
  }
}
