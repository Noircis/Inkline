/**
 * @module ui/ear-bass
 * @description
 * **Fixed bass** (2.32), in the Ear section, between the intervals and the
 * chords. Two screens:
 *
 * - **settings** (`bass`): path (seven levels with their best score, or
 *   free: qualities and positions), mode, bass on C or random, answer of the
 *   quiz, microphone, length of a series, success by position;
 * - **session** (`bassRun`): series of chords to sing (imitate, sing), in
 *   {@link module:ui/ear-bass-sing|ui/ear-bass-sing}, or the quiz
 *   (recognize), in {@link module:ui/ear-bass-quiz|ui/ear-bass-quiz}.
 *
 * The music is in the pure module {@link module:ear-bass|ear-bass}, the
 * check of the voice in {@link module:pitch-detect|pitch-detect}, the
 * microphone in {@link module:mic|mic}.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import { setMeta } from '../storage.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { header } from './drill-kit.js';
import { confirmTap } from './common.js';
import { qualityOf } from '../ear-chords.js';
import { successOf } from '../ear.js';
import {
  BASS_QUALITIES,
  POSITIONS,
  LEVELS,
  BASS_MODES,
  BASS_ANSWERS,
  BASS_SERIES,
  rolesOf,
} from '../ear-bass.js';
import { micSupported } from '../mic.js';
import { settings, stats, best, update } from './ear-bass-kit.js';
import { startQuiz, stopQuiz } from './ear-bass-quiz.js';
import { startSing, stopSing } from './ear-bass-sing.js';

// ---------- Settings ----------

/**
 * A row of radio buttons.
 * @param {string} key Setting (`data-key`).
 * @param {string} label
 * @param {Array} values
 * @param {*} cur
 * @param {function(*): string} text
 * @returns {string}
 */
function segHtml(key, label, values, cur, text) {
  return `<h2 class="eyebrow">${esc(label)}</h2><div class="seg seg-sm ear-seg" role="radiogroup" aria-label="${esc(label)}">${values
    .map(
      (v, i) =>
        `<button type="button" role="radio" data-key="${key}" data-v="${i}" aria-checked="${v === cur}">${esc(text(v))}</button>`,
    )
    .join('')}</div>`;
}

/**
 * The path: the levels, then free.
 * @param {module:ear-bass~BassSettings} s
 * @returns {string}
 */
function pathHtml(s) {
  const b = best()[s.mode] || {};
  const row = (id, name, small) =>
    `<button type="button" class="opt-row dict-level" role="radio" data-level="${id}" aria-checked="${id === s.level}"><span>${id ? `<b>${id}</b> ` : ''}${esc(name)}${small ? `<small>${esc(small)}</small>` : ''}</span><span class="dict-best">${b[id] != null ? esc(t('bass.best', { pct: b[id] })) : ''}</span></button>`;
  return `<h2 class="eyebrow">${esc(t('bass.path'))}</h2>
    <div class="opt-group" role="radiogroup" aria-label="${esc(t('bass.path'))}">${LEVELS.map((l) =>
      row(l.id, t('bass.levels.' + l.id)),
    ).join('')}${row(0, t('bass.free'), t('bass.freeHint'))}</div>`;
}

/**
 * Qualities and positions of the free level.
 * @param {module:ear-bass~BassSettings} s
 * @returns {string}
 */
function freeHtml(s) {
  const chip = (attr, v, on, label, aria) =>
    `<button type="button" class="ear-chip" data-${attr}="${v}" aria-pressed="${on}" aria-label="${esc(aria)}"><span>${esc(label)}</span></button>`;
  return `<h2 class="eyebrow">${esc(t('bass.qualities'))}</h2>
    <div class="ear-chips" role="group">${BASS_QUALITIES.map((id) =>
      chip('q', id, s.set.includes(id), qualityOf(id).sym, t('ear.qualities.' + id)),
    ).join('')}</div>
    <p class="hint" id="bassKeepQ" hidden>${esc(t('bass.keepQuality'))}</p>
    <h2 class="eyebrow">${esc(t('bass.positions'))}</h2>
    <div class="ear-chips" role="group">${POSITIONS.map((i) =>
      chip(
        'pos',
        i,
        s.pos.includes(i),
        t('bass.labels.' + ['R', '3', '5', '7'][i]),
        t('bass.roles.' + ['R', '3', '5', '7'][i]),
      ),
    ).join('')}</div>
    <p class="hint" id="bassKeepP" hidden>${esc(t('bass.keepPos'))}</p>`;
}

/**
 * Success by role, for the roles of the current settings.
 * @param {module:ear-bass~BassSettings} s
 * @returns {string}
 */
function ratesHtml(s) {
  const st = stats();
  return `<h2 class="eyebrow">${esc(t('bass.rates'))}</h2>
    <div class="ear-chips bass-rates">${rolesOf(s)
      .map((r) => {
        const p = successOf(st, r);
        return `<span class="ear-chip" aria-label="${esc(t('bass.roles.' + r))}"><span>${esc(t('bass.labels.' + r))}</span><small>${p == null ? '–' : p + ' %'}</small></span>`;
      })
      .join('')}</div>`;
}

/**
 * HTML of the settings screen.
 * @param {module:ear-bass~BassSettings} s
 * @returns {string}
 */
function settingsHtml(s) {
  const listens = s.mode !== 'recognize';
  const mic = !listens
    ? ''
    : micSupported()
      ? segHtml('mic', t('bass.mic'), [true, false], s.mic, (v) => t(v ? 'bass.micOn' : 'bass.micOff'))
      : `<p class="hint">${esc(t('bass.micDenied'))}</p>`;
  return `${header(t('home.training'), t('bass.title'))}
  <section class="opt">
    ${pathHtml(s)}
    ${s.level ? '' : freeHtml(s)}
    ${segHtml('mode', t('bass.mode'), BASS_MODES, s.mode, (v) => t('bass.modes.' + v))}
    <p class="hint bass-hint">${esc(t('bass.modeHints.' + s.mode))}</p>
    ${segHtml('fixed', t('bass.bass'), [true, false], s.fixed, (v) => t(v ? 'bass.onC' : 'ear.random'))}
    ${listens ? '' : segHtml('answer', t('bass.answer'), BASS_ANSWERS, s.answer, (v) => t('bass.answers.' + v))}
    ${mic}
    ${listens ? '' : segHtml('series', t('ear.series'), BASS_SERIES, s.series, (v) => (v ? String(v) : '∞'))}
    ${ratesHtml(s)}
    <button type="button" class="btn primary wide" id="bassGo">${esc(t('ear.begin'))}</button>
    <button type="button" class="btn ghost danger ear-reset" id="bassReset"${Object.keys(stats()).length ? '' : ' hidden'}>${esc(t('ear.resetStats'))}</button>
  </section>`;
}

/** Values of the radio rows, by setting. */
const ROW_VALUES = {
  mode: BASS_MODES,
  fixed: [true, false],
  answer: BASS_ANSWERS,
  mic: [true, false],
  series: BASS_SERIES,
};

/** Settings screen. */
function renderSettings() {
  stopRun();
  hideAllPalettes();
  app.innerHTML = settingsHtml(settings());
  app.querySelector('#back').addEventListener('click', backToList);
  const on = (sel, fn) =>
    app
      .querySelectorAll(sel)
      .forEach((b) => b.addEventListener('click', () => fn(/** @type {HTMLElement} */ (b))));
  on('[data-level]', (b) => {
    update({ level: Number(b.dataset.level) });
    renderSettings();
  });
  on('[data-key]', (b) => {
    update({ [b.dataset.key]: ROW_VALUES[b.dataset.key][Number(b.dataset.v)] });
    renderSettings();
  });
  on('[data-q]', (b) => toggleFree('set', b.dataset.q, 1, '#bassKeepQ'));
  on('[data-pos]', (b) => toggleFree('pos', Number(b.dataset.pos), 2, '#bassKeepP'));
  app.querySelector('#bassGo').addEventListener('click', () => goChild('bassRun'));
  const reset = /** @type {HTMLButtonElement} */ (app.querySelector('#bassReset'));
  reset.addEventListener('click', () =>
    confirmTap(reset, t('common.confirm'), () => {
      setMeta({ earBassStats: undefined, earBassBest: undefined });
      renderSettings();
    }),
  );
}

/**
 * Adds or removes a quality or a position of the free level.
 * @param {'set'|'pos'} key
 * @param {(string|number)} v
 * @param {number} min Fewest allowed.
 * @param {string} hint Selector of the hint shown when it would go below.
 */
function toggleFree(key, v, min, hint) {
  const cur = settings()[key];
  const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
  /** @type {HTMLElement} */ (app.querySelector(hint)).hidden = next.length >= min;
  if (next.length < min) return;
  update({ [key]: next });
  renderSettings();
}

registerScreen('bass', renderSettings);

// ---------- Session ----------

/** Stops whatever session runs. */
function stopRun() {
  stopQuiz();
  stopSing();
}

registerScreen(
  'bassRun',
  () => {
    hideAllPalettes();
    if (settings().mode === 'recognize') startQuiz();
    else startSing();
  },
  stopRun,
);
