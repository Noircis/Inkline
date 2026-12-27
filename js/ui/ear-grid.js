/**
 * @module ui/ear-grid
 * @description
 * **Chart dictation** (2.30), in the Ear section. Two screens:
 *
 * - **settings** (`dict`): level (with its best score), answer by degrees or
 *   by chords (chords only from level 4), key on C or random, tempo;
 * - **dictation** (`dictQuiz`): a series of {@link module:ear-grid.SERIES_LENGTH|5}
 *   progressions. The chart shows one slot per chord. Play all (the measure
 *   heard lights up), loop, one measure, the tonic, a hint (the bass of a
 *   measure). Fill the slots with the degree buttons or with the chord
 *   keyboard, then Check: each chord right or corrected on the spot. A
 *   progression can then be added to a note or a program.
 *
 * Progressions, sound and checking are in the pure module
 * {@link module:ear-grid|ear-grid}.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc, uid } from '../util.js';
import { getMeta, setMeta } from '../storage.js';
import * as audio from '../audio.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { header } from './drill-kit.js';
import { BULB, LOOP } from './icons.js';
import { chordHtml } from '../chords.js';
import { applyChordKey } from '../chord-keys.js';
import { mountChordKeyboard } from './chord-keyboard.js';
import { openAddTo } from './practice/add-to.js';
import { mulberry32, newSeed } from '../exercise.js';
import {
  LEVELS,
  SERIES_LENGTH,
  TEMPO_MIN,
  TEMPO_MAX,
  sanitizeDictation,
  sanitizeBest,
  answersWithChords,
  levelVocabulary,
  generateDictation,
  chordSymbol,
  degreeChordLabel,
  dictationNotes,
  checkDictation,
  voiceChord,
} from '../ear-grid.js';

const settings = () => sanitizeDictation(getMeta().earGrid);
const best = () => sanitizeBest(getMeta().earGridBest);
const update = (patch) => setMeta({ earGrid: { ...settings(), ...patch } });

// ---------- Settings ----------

/**
 * HTML of the settings screen.
 * @param {module:ear-grid~DictationSettings} s
 * @param {Object.<string, number>} b Best scores.
 * @returns {string}
 */
function settingsHtml(s, b) {
  const levels = LEVELS.map(
    (l) =>
      `<button type="button" class="opt-row dict-level" role="radio" data-level="${l.id}" aria-checked="${l.id === s.level}"><span><b>${l.id}</b> ${esc(t('dict.levels.' + l.id))}<small>${esc(l.bars ? t('dict.bars', { n: l.bars }) : t('dict.barsVary'))}</small></span><span class="dict-best">${b[l.id] != null ? `★ ${b[l.id]}/${SERIES_LENGTH}` : ''}</span></button>`,
  ).join('');
  const chordsOnly = !LEVELS.find((l) => l.id === s.level).degrees;
  const seg = (key, values, cur, text, dis = false) =>
    `<div class="seg seg-sm ear-seg" role="radiogroup">${values
      .map(
        (v) =>
          `<button type="button" role="radio" data-${key}="${v}" aria-checked="${String(v) === String(cur)}"${dis ? ' disabled' : ''}>${esc(text(v))}</button>`,
      )
      .join('')}</div>`;
  return `${header(t('home.training'), t('dict.title'))}
  <section class="opt">
    <h2 class="eyebrow">${esc(t('dict.level'))}</h2>
    <div class="opt-group" role="radiogroup" aria-label="${esc(t('dict.level'))}">${levels}</div>
    <h2 class="eyebrow">${esc(t('dict.answer'))}</h2>
    ${seg('answer', ['degrees', 'chords'], chordsOnly ? 'chords' : s.answer, (v) => t('dict.answers.' + v), chordsOnly)}
    ${chordsOnly ? `<p class="hint">${esc(t('dict.chordsOnly'))}</p>` : ''}
    <h2 class="eyebrow">${esc(t('dict.key'))}</h2>
    ${seg('fixed', ['1', '0'], s.fixed ? '1' : '0', (v) => t(v === '1' ? 'dict.onC' : 'ear.random'))}
    <h2 class="eyebrow">${esc(t('dict.tempo'))}</h2>
    <div class="drill-row"><span class="stepper" role="group" aria-label="${esc(t('dict.tempo'))}"><button type="button" class="btn" data-tempo="-5" aria-label="−5">&minus;</button><output id="dictTempo">♩ ${s.tempo}</output><button type="button" class="btn" data-tempo="5" aria-label="+5">+</button></span></div>
    <button type="button" class="btn primary wide" id="dictGo">${esc(t('ear.begin'))}</button>
  </section>`;
}

/** Settings screen. */
function renderSettings() {
  audio.stop();
  hideAllPalettes();
  app.innerHTML = settingsHtml(settings(), best());
  app.querySelector('#back').addEventListener('click', backToList);
  const on = (sel, fn) =>
    app
      .querySelectorAll(sel)
      .forEach((b) => b.addEventListener('click', () => fn(/** @type {HTMLElement} */ (b))));
  on('[data-level]', (b) => {
    update({ level: Number(b.dataset.level) });
    renderSettings();
  });
  on('[data-answer]', (b) => {
    update({ answer: b.dataset.answer });
    app.querySelectorAll('[data-answer]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  });
  on('[data-fixed]', (b) => {
    update({ fixed: b.dataset.fixed === '1' });
    app.querySelectorAll('[data-fixed]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  });
  on('[data-tempo]', (b) => {
    const tempo = Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, settings().tempo + Number(b.dataset.tempo)));
    update({ tempo });
    app.querySelector('#dictTempo').textContent = '♩ ' + tempo;
  });
  app.querySelector('#dictGo').addEventListener('click', () => goChild('dictQuiz'));
}

registerScreen('dict', renderSettings);

// ---------- Dictation ----------

/**
 * A series in progress.
 * @typedef {Object} DictRun
 * @property {module:ear-grid~DictationSettings} s
 * @property {boolean} chords Answer with the chord keyboard.
 * @property {function(): number} rnd
 * @property {number} n Progression (1 to 5).
 * @property {number} score Progressions all right.
 * @property {module:ear-grid~Dictation} d
 * @property {Array.<Array.<string>>} given Symbols given, by measure.
 * @property {{m: number, k: number}} sel Slot selected.
 * @property {?Array.<Array.<boolean>>} result After Check.
 * @property {number} hints
 * @property {boolean} loop
 * @property {Array.<number>} timers Lights of the measures heard.
 * @property {?{show: function(Array.<string>)}} kb Chord keyboard.
 */

/** @type {?DictRun} */
let run = null;

/** Stops the sound and the lights. */
function silence() {
  if (!run) return;
  run.timers.forEach(clearTimeout);
  run.timers = [];
  app.querySelectorAll('.dg-bar.on').forEach((x) => x.classList.remove('on'));
  audio.stop();
}

/**
 * Plays measures, lighting each one while it sounds.
 * @param {number} from
 * @param {number} count
 * @param {boolean} [bassOnly=false]
 */
function play(from, count, bassOnly = false) {
  silence();
  const bar = (4 * 60) / run.s.tempo;
  const light = (i) => {
    app.querySelectorAll('.dg-bar').forEach((x, k) => x.classList.toggle('on', k === i));
  };
  for (let i = 0; i < count; i++)
    run.timers.push(window.setTimeout(() => light(from + i), i * bar * 1000 + 50));
  audio.playPiano(dictationNotes(run.d, run.s.tempo, from, count, bassOnly), () => {
    light(-1);
    if (run && run.loop && count === run.d.bars.length && !bassOnly) play(0, count);
  });
}

/** Plays the tonic chord. */
function playTonic() {
  silence();
  const v = voiceChord({ deg: 0, q: '' }, run.d.key);
  audio.playPiano([{ at: 0, midi: [v.bass, ...v.upper], dur: 1.6 }]);
}

/**
 * Text of a slot: the chord given, as a symbol or a degree.
 * @param {string} sym
 * @returns {string}
 */
function slotHtml(sym) {
  if (!sym) return '';
  if (run.chords) return chordHtml(sym);
  const c = levelVocabulary(run.s.level).find((x) => chordSymbol(x, run.d.key) === sym);
  return esc(c ? degreeChordLabel(c) : sym);
}

/**
 * HTML of the chart: one cell per measure, one slot per chord.
 * @returns {string}
 */
function chartHtml() {
  return `<div class="dg-chart">${run.d.bars
    .map((bar, m) => {
      const slots = bar
        .map((c, k) => {
          const sel = !run.result && run.sel.m === m && run.sel.k === k ? ' sel' : '';
          const res = run.result ? (run.result[m][k] ? ' ok' : ' ko') : '';
          const fix =
            run.result && !run.result[m][k]
              ? `<span class="dg-fix">${run.chords ? chordHtml(chordSymbol(c, run.d.key)) : esc(degreeChordLabel(c))}</span>`
              : '';
          return `<button type="button" class="dg-slot${sel}${res}" data-m="${m}" data-k="${k}"><span class="dg-given">${slotHtml(run.given[m][k])}</span>${fix}</button>`;
        })
        .join('');
      return `<div class="dg-bar" data-bar="${m}">${slots}</div>`;
    })
    .join('')}</div>`;
}

/**
 * HTML of the answer pad: degree buttons, or the place of the chord keyboard.
 * @returns {string}
 */
function padHtml() {
  if (run.result) return '';
  if (run.chords) return '<div class="dg-keys chord-keys" id="dictKeys"></div>';
  return `<div class="dg-pad">${levelVocabulary(run.s.level)
    .map(
      (c) =>
        `<button type="button" class="ear-ans" data-deg="${esc(chordSymbol(c, run.d.key))}">${esc(degreeChordLabel(c))}</button>`,
    )
    .join('')}</div>`;
}

/** Shows the dictation. */
function render() {
  const keyName = run.d.key.replace('b', '♭');
  const after = run.result
    ? `<div class="ear-after"><button type="button" class="btn" id="dictAdd">+ ${esc(t('practice.add'))}</button><button type="button" class="btn primary" id="dictNext">${esc(t(run.n < SERIES_LENGTH ? 'ear.next' : 'ear.finish'))}</button></div>`
    : `<div class="ear-after"><button type="button" class="btn ghost" id="dictHint">${BULB} ${esc(t('dict.hint'))}</button><button type="button" class="btn primary" id="dictCheck">${esc(t('dict.check'))}</button></div>`;
  const verdict = run.result
    ? `<p class="ear-verdict ${run.result.flat().every(Boolean) ? 'ok' : 'ko'}">${esc(
        t('dict.chordsRight', {
          right: run.result.flat().filter(Boolean).length,
          n: run.result.flat().length,
        }),
      )}</p>`
    : '';
  app.innerHTML = `${header(t('dict.short'), t('dict.levelN', { n: run.s.level }) + ` · ${run.n}/${SERIES_LENGTH}`, `<span class="ear-score">${run.score} ✓</span>`)}
  <section class="opt dict">
    <p class="dg-key">${esc(t('dict.inKey', { key: keyName }))} <button type="button" class="btn small" id="dictTonic">&#9654; ${esc(t('dict.tonic'))}</button></p>
    <div class="dg-transport">
      <button type="button" class="btn primary" id="dictAll">&#9654; ${esc(t('dict.all'))}</button>
      <button type="button" class="btn" id="dictLoop" aria-pressed="${run.loop}">${LOOP} ${esc(t('dict.loop'))}</button>
      <button type="button" class="btn" id="dictBar">&#9654; ${esc(t('dict.bar'))}</button>
    </div>
    ${chartHtml()}
    ${verdict}
    ${padHtml()}
    ${after}
  </section>`;
  bind();
}

/** Wires the dictation screen. */
function bind() {
  const $ = (sel) => app.querySelector(sel);
  $('#back').addEventListener('click', backToList);
  $('#dictTonic').addEventListener('click', playTonic);
  $('#dictAll').addEventListener('click', () => play(0, run.d.bars.length));
  $('#dictBar').addEventListener('click', () => play(run.sel.m, 1));
  $('#dictLoop').addEventListener('click', (e) => {
    run.loop = !run.loop;
    /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-pressed', String(run.loop));
    if (run.loop) play(0, run.d.bars.length);
  });
  app.querySelectorAll('.dg-slot').forEach((b) =>
    b.addEventListener('click', () => {
      if (run.result) return;
      run.sel = {
        m: Number(/** @type {HTMLElement} */ (b).dataset.m),
        k: Number(/** @type {HTMLElement} */ (b).dataset.k),
      };
      refreshChart();
    }),
  );
  app
    .querySelectorAll('[data-deg]')
    .forEach((b) => b.addEventListener('click', () => give(/** @type {HTMLElement} */ (b).dataset.deg)));
  $('#dictHint')?.addEventListener('click', () => {
    run.hints++;
    play(run.sel.m, 1, true);
  });
  $('#dictCheck')?.addEventListener('click', check);
  $('#dictNext')?.addEventListener('click', next);
  $('#dictAdd')?.addEventListener('click', () => openAddTo({ block: chartBlock(), title: t('dict.title') }));
  const keys = $('#dictKeys');
  if (keys) {
    run.kb = mountChordKeyboard(/** @type {HTMLElement} */ (keys), {
      mode: 'grid',
      onKey: (k) => {
        const m = run.sel.m;
        run.given[m] = applyChordKey(run.given[m], k).slice(0, run.d.bars[m].length);
        run.sel.k = Math.max(0, run.given[m].length - 1);
        refreshChart();
      },
      onNext: () => {
        run.sel = { m: Math.min(run.d.bars.length - 1, run.sel.m + 1), k: 0 };
        refreshChart();
      },
    });
    run.kb.show(run.given[run.sel.m]);
  }
}

/** Redraws the chart only (the keyboard and the sound stay). */
function refreshChart() {
  const chart = app.querySelector('.dg-chart');
  if (!chart) return;
  chart.outerHTML = chartHtml();
  app.querySelectorAll('.dg-slot').forEach((b) =>
    b.addEventListener('click', () => {
      if (run.result) return;
      run.sel = {
        m: Number(/** @type {HTMLElement} */ (b).dataset.m),
        k: Number(/** @type {HTMLElement} */ (b).dataset.k),
      };
      refreshChart();
    }),
  );
  if (run.kb) run.kb.show(run.given[run.sel.m]);
}

/**
 * A degree button: fills the slot selected, then selects the next empty one.
 * @param {string} sym
 */
function give(sym) {
  const { m, k } = run.sel;
  run.given[m][k] = sym;
  const slots = run.d.bars.flatMap((bar, i) => bar.map((_, j) => ({ m: i, k: j })));
  const here = slots.findIndex((x) => x.m === m && x.k === k);
  const empty = [...slots.slice(here + 1), ...slots.slice(0, here)].find((x) => !run.given[x.m][x.k]);
  if (empty) run.sel = empty;
  refreshChart();
}

/** Check: each chord right or corrected; a progression all right scores. */
function check() {
  silence();
  run.result = checkDictation(run.d, run.given);
  if (run.result.flat().every(Boolean)) run.score++;
  render();
}

/** The progression as a chart block (to add to a note or a program). */
function chartBlock() {
  const measures = run.d.bars.map((bar) => ({ ch: bar.map((c) => chordSymbol(c, run.d.key)) }));
  measures[measures.length - 1].fin = true;
  return {
    id: uid(),
    type: 'grid',
    time: '4/4',
    key: run.d.key,
    style: 'Medium Swing',
    tempo: run.s.tempo,
    measures,
  };
}

/** Next progression, or the end of the series. */
function next() {
  silence();
  if (run.n >= SERIES_LENGTH) return renderEnd();
  run.n++;
  newProgression();
  render();
  play(0, run.d.bars.length);
}

/** A new progression to write down. */
function newProgression() {
  run.d = generateDictation(run.s, run.rnd);
  run.given = run.d.bars.map(() => []);
  run.sel = { m: 0, k: 0 };
  run.result = null;
  run.kb = null;
}

/** End of a series: score, best score of the level. */
function renderEnd() {
  const b = best();
  if (b[run.s.level] == null || run.score > b[run.s.level])
    setMeta({ earGridBest: { ...b, [run.s.level]: run.score } });
  app.innerHTML = `${header(t('dict.title'), t('ear.done'))}
  <section class="opt">
    <p class="ear-total">${esc(t('ear.score', { right: run.score, n: SERIES_LENGTH }))}</p>
    <p class="hint">${esc(t('dict.hintsUsed', { n: run.hints }))}</p>
    <button type="button" class="btn primary wide" id="earAgain">${esc(t('ear.again'))}</button>
    <button type="button" class="btn wide" id="earSettings">${esc(t('ear.settings'))}</button>
  </section>`;
  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#earSettings').addEventListener('click', backToList);
  app.querySelector('#earAgain').addEventListener('click', start);
}

/** Starts a series. */
function start() {
  const s = settings();
  run = {
    s,
    chords: answersWithChords(s),
    rnd: mulberry32(newSeed()),
    n: 1,
    score: 0,
    d: null,
    given: [],
    sel: { m: 0, k: 0 },
    result: null,
    hints: 0,
    loop: false,
    timers: [],
    kb: null,
  };
  newProgression();
  render();
  play(0, run.d.bars.length);
}

registerScreen(
  'dictQuiz',
  () => {
    hideAllPalettes();
    start();
  },
  () => silence(),
);
