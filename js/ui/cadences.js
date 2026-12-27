/**
 * @module ui/cadences
 * @description
 * **Cadences** (2.31), in the Ear section. Two screens:
 *
 * - **catalogue** (`cad`): the eight families and their cadences, and the two
 *   exercises: "Recognize" (quiz, {@link module:ui/ear|ui/ear}, module `cad`)
 *   and "Write down" (chart dictation, level 6);
 * - **card** (`cadCard`, id of the cadence): the chart in a key, its analysis
 *   on demand, the tunes to listen to; play it, loop it, and chain the keys
 *   (down a fifth, chromatic, random) to go through the twelve keys; add it
 *   to a note or a program.
 *
 * The catalogue is in the pure module {@link module:cadences|cadences}.
 */

import { t } from '../i18n.js';
import { app, state } from './state.js';
import { esc, uid } from '../util.js';
import { getMeta, setMeta } from '../storage.js';
import * as audio from '../audio.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { header } from './drill-kit.js';
import { EAR, LOOP, PENCIL } from './icons.js';
import { gridHtml } from '../grid.js';
import { proposeAnalysis, applyAnalysis } from '../auto-analysis.js';
import { drawLinks, analysisStyle } from './grid-analysis.js';
import { openAddTo } from './practice/add-to.js';
import { barsNotes, sanitizeDictation } from '../ear-grid.js';
import {
  FAMILIES,
  KEYS12,
  CHAINS,
  familyCadences,
  cadenceOf,
  cadenceBars,
  nextKey,
  sanitizeCadenceSettings,
} from '../cadences.js';

const settings = () => sanitizeCadenceSettings(getMeta().cadCard);
const update = (patch) => setMeta({ cadCard: { ...settings(), ...patch } });

/**
 * Name of a key for the user (`B♭`).
 * @param {string} k
 * @returns {string}
 */
const keyName = (k) => k.replace('b', '♭');

// ---------- Catalogue ----------

/**
 * A chart as it is read (`D−7 / G7 / CΔ7`).
 * @param {string} chart
 * @returns {string}
 */
const chartText = (chart) =>
  chart
    .replace(/\^7/g, 'Δ7')
    .replace(/-/g, '−')
    .replace(/h7/g, 'ø7')
    .replace(/o7/g, '°7')
    .replace(/([A-G])b/g, '$1♭')
    .replace(/#/g, '♯');

/** The catalogue: families, cadences, the two exercises. */
function renderCatalogue() {
  audio.stop();
  hideAllPalettes();
  const families = FAMILIES.map(
    (f) => `<h2 class="eyebrow">${f.roman}. ${esc(t('cad.families.' + f.id))}</h2>
    <div class="opt-group">${familyCadences(f.id)
      .map(
        (c) =>
          `<button class="opt-row" type="button" data-cad="${c.id}"><span>${esc(t('cad.items.' + c.id))}<small class="cad-chart">${esc(chartText(c.chart))}</small></span><span class="opt-chev" aria-hidden="true">&#8250;</span></button>`,
      )
      .join('')}</div>`,
  ).join('');
  app.innerHTML = `${header(t('home.training'), t('cad.title'))}
  <section class="opt">
    <div class="cad-ex">
      <button type="button" class="btn primary" id="cadQuiz">${EAR} ${esc(t('cad.recognize'))}</button>
      <button type="button" class="btn" id="cadDict">${PENCIL} ${esc(t('cad.writeDown'))}</button>
    </div>
    ${families}
  </section>`;
  app.querySelector('#back').addEventListener('click', backToList);
  app
    .querySelectorAll('[data-cad]')
    .forEach((b) =>
      b.addEventListener('click', () => goChild('cadCard', /** @type {HTMLElement} */ (b).dataset.cad)),
    );
  app.querySelector('#cadQuiz').addEventListener('click', () => goChild('ear', 'cad'));
  app.querySelector('#cadDict').addEventListener('click', () => {
    setMeta({ earGrid: { ...sanitizeDictation(getMeta().earGrid), level: 6 } });
    goChild('dictQuiz');
  });
}

registerScreen('cad', renderCatalogue);

// ---------- Card ----------

/**
 * Playback of the card.
 * @type {{timers: Array.<number>, loop: boolean}}
 */
const player = { timers: [], loop: false };

/** Stops the sound and the lights. */
function silence() {
  player.timers.forEach(clearTimeout);
  player.timers = [];
  app.querySelectorAll('.gm.play').forEach((x) => x.classList.remove('play'));
  audio.stop();
}

/**
 * The cadence as a chart block, in the key of the card, analyzed on demand.
 * @param {module:cadences~Cadence} c
 * @param {module:cadences~CadenceSettings} s
 * @returns {module:model~GridBlock}
 */
function cadenceBlock(c, s) {
  const measures = cadenceBars(c, s.key).map((ch) => ({ ch }));
  measures[measures.length - 1].fin = true;
  /** @type {module:model~GridBlock} */
  const b = {
    id: uid(),
    type: 'grid',
    time: '4/4',
    key: s.key,
    style: 'Medium Swing',
    tempo: s.tempo,
    measures,
  };
  if (s.analysis) applyAnalysis(b, proposeAnalysis(b));
  return b;
}

/**
 * HTML of a row of choices.
 * @param {string} key
 * @param {Array.<string>} values
 * @param {string} cur
 * @param {function(string): string} text
 * @returns {string}
 */
const seg = (key, values, cur, text) =>
  `<div class="seg seg-sm ear-seg" role="radiogroup">${values
    .map(
      (v) =>
        `<button type="button" role="radio" data-${key}="${v}" aria-checked="${v === cur}">${esc(text(v))}</button>`,
    )
    .join('')}</div>`;

/** Name of a tune to listen to: its title, or a text to translate (`#key`). */
const exampleName = (x) => (x.startsWith('#') ? t('cad.examples.' + x.slice(1)) : x);

/** Card of a cadence. */
function renderCard() {
  silence();
  hideAllPalettes();
  const c = cadenceOf(state.view.id);
  if (!c) return false;
  const s = settings();
  const b = cadenceBlock(c, s);
  const fam = FAMILIES.find((f) => f.id === c.family);
  const keys = KEYS12.map(
    (k) => `<option value="${k}"${k === s.key ? ' selected' : ''}>${keyName(k)}</option>`,
  ).join('');
  app.innerHTML = `${header(t('cad.title'), `${fam.roman}. ${t('cad.short.' + c.id)}`)}
  <section class="opt cad-card">
    <p class="cad-name">${esc(t('cad.items.' + c.id))}</p>
    <div class="cad-grid" data-grid="${b.id}">${gridHtml(b, null, null, 0, s.analysis ? { style: analysisStyle() } : null)}</div>
    ${c.cf ? `<p class="hint">${esc(t('cad.cf', { tunes: c.cf.map(exampleName).join(', ') }))}</p>` : ''}
    <div class="dg-transport">
      <button type="button" class="btn primary" id="cadPlay">&#9654; ${esc(t('cad.listen'))}</button>
      <button type="button" class="btn" id="cadLoop" aria-pressed="${player.loop}">${LOOP} ${esc(t('dict.loop'))}</button>
      <span class="stepper" role="group" aria-label="${esc(t('dict.tempo'))}"><button type="button" class="btn" data-tempo="-5" aria-label="−5">&minus;</button><output>♩ ${s.tempo}</output><button type="button" class="btn" data-tempo="5" aria-label="+5">+</button></span>
    </div>
    <h2 class="eyebrow"><label for="cadKey">${esc(t('dict.key'))}</label></h2>
    <select id="cadKey" class="cad-key">${keys}</select>
    <h2 class="eyebrow">${esc(t('cad.chain'))}</h2>
    ${seg('chain', /** @type {Array.<string>} */ (CHAINS), s.chain, (v) => t('cad.chains.' + v))}
    <div class="ear-after">
      <button type="button" class="btn" id="cadAn" aria-pressed="${s.analysis}">${esc(t('analysis.tab'))}</button>
      <button type="button" class="btn" id="cadAdd">+ ${esc(t('practice.add'))}</button>
    </div>
  </section>`;
  const wrap = /** @type {HTMLElement} */ (app.querySelector('.cad-grid'));
  if (s.analysis) requestAnimationFrame(() => drawLinks(wrap, b));
  bindCard(c, b);
}

/**
 * Plays the cadence, lighting each measure; in a loop, again, in the next key
 * when the keys are chained.
 * @param {module:cadences~Cadence} c
 * @param {module:model~GridBlock} b
 */
function play(c, b) {
  silence();
  const s = settings();
  const bars = b.measures.map((m) => m.ch);
  const bar = (4 * 60) / s.tempo;
  bars.forEach((_, i) =>
    player.timers.push(
      window.setTimeout(
        () =>
          app
            .querySelectorAll('.cad-grid .gm[data-gm]')
            .forEach((x, k) => x.classList.toggle('play', k === i)),
        i * bar * 1000 + 50,
      ),
    ),
  );
  audio.playPiano(barsNotes(bars, s.tempo), () => {
    app.querySelectorAll('.gm.play').forEach((x) => x.classList.remove('play'));
    if (!player.loop || state.view.name !== 'cadCard') return;
    if (s.chain !== 'none') {
      update({ key: nextKey(s.key, s.chain) });
      renderCard();
    }
    play(c, cadenceBlock(c, settings()));
  });
}

/**
 * Wires the card.
 * @param {module:cadences~Cadence} c
 * @param {module:model~GridBlock} b
 */
function bindCard(c, b) {
  const $ = (sel) => app.querySelector(sel);
  $('#back').addEventListener('click', backToList);
  $('#cadPlay').addEventListener('click', () => play(c, b));
  $('#cadLoop').addEventListener('click', (e) => {
    player.loop = !player.loop;
    /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-pressed', String(player.loop));
    if (player.loop) play(c, b);
    else silence();
  });
  app.querySelectorAll('[data-tempo]').forEach((x) =>
    x.addEventListener('click', () => {
      update({ tempo: settings().tempo + Number(/** @type {HTMLElement} */ (x).dataset.tempo) });
      renderCard();
    }),
  );
  $('#cadKey').addEventListener('change', (e) => {
    update({ key: /** @type {HTMLSelectElement} */ (e.target).value });
    renderCard();
  });
  app.querySelectorAll('[data-chain]').forEach((x) =>
    x.addEventListener('click', () => {
      update({ chain: /** @type {HTMLElement} */ (x).dataset.chain });
      app.querySelectorAll('[data-chain]').forEach((y) => y.setAttribute('aria-checked', String(y === x)));
    }),
  );
  $('#cadAn').addEventListener('click', () => {
    update({ analysis: !settings().analysis });
    renderCard();
  });
  $('#cadAdd').addEventListener('click', () => openAddTo({ block: b, title: t('cad.items.' + c.id) }));
}

registerScreen('cadCard', renderCard, () => {
  player.loop = false;
  silence();
});
