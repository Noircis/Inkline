/**
 * @module ui/exercises
 * @description
 * **Practice › Random exercises** (2.8), in two screens:
 *
 * 1. `gen`: the settings (time signature, length, notes per measure, allowed
 *    positions for the first note, subdivision), then "Generate";
 * 2. `genPlay`: the exercise in large print, its number (↻ for another one),
 *    and a playback bar at the bottom (tempo, swing, loop, metronome); "Add
 *    to…" puts it in a note or a practice program (2.16).
 *
 * The draw is done by the pure module {@link module:exercise|exercise}; the
 * writing of the measures by {@link module:placements|placements}. Settings
 * are remembered (`meta.gen`), with the number of the last exercise: coming
 * back to the screen gives the same one.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import { getMeta, setMeta, GEN_DEFAULTS } from '../storage.js';
import { staffSvg } from '../render-staff.js';
import { staffWidth, staffFormat } from './staff-size.js';
import {
  seriesBlock,
  meterOf,
  slotsOf,
  subFor,
  swingOk,
  gridKey,
  startGlyphs,
  startLabel,
} from '../placements.js';
import { generateExercise, countMeasures, newSeed } from '../exercise.js';
import * as audio from '../audio.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { layout } from '../layout.js';
import { bindMeasureSelect, staffTarget, refreshMeasureSelect } from './measure-select.js';
import {
  header,
  settings,
  playOptions,
  meterChips,
  subdivisionSeg,
  swingToggle,
  toggle,
  tempoField,
  metronomeControls,
  bindPlayControls,
  updatePlay,
  highlight,
} from './drill-kit.js';
import { openAddTo } from './practice/add-to.js';

/** Playback id of the exercise. */
const PLAY_ID = 'gen';

/**
 * Current exercise settings.
 * @returns {module:storage~GenSettings}
 */
function gen() {
  return getMeta().gen || { ...GEN_DEFAULTS, starts: {} };
}

/**
 * Changes and remembers settings.
 * @param {Object} patch
 */
function updateGen(patch) {
  setMeta({ gen: { ...gen(), ...patch } });
}

/**
 * Time signature and subdivision of the exercise (the subdivision used:
 * eighths where the chosen one is not offered).
 * @returns {{m: module:placements~Meter, sub: module:placements~Sub}}
 */
function grid() {
  const m = meterOf(gen().meter);
  return { m, sub: subFor(m, gen().sub) };
}

/**
 * Allowed positions for the first note (all by default), for the current
 * time signature and subdivision.
 * @returns {Array.<number>}
 */
function startsFor() {
  const { m, sub } = grid();
  return gen().starts[gridKey(m, sub)] || Array.from({ length: slotsOf(m, sub) }, (_, i) => i);
}

/**
 * First note buttons. In sixteenths and triplets, one row per beat, numbered,
 * so that 16 or 20 positions stay readable.
 * @param {module:placements~Meter} m
 * @param {module:placements~Sub} sub
 * @returns {string}
 */
function startButtons(m, sub) {
  const starts = new Set(startsFor());
  const button = (p) =>
    `<button type="button" data-start="${p}" aria-pressed="${starts.has(p)}" aria-label="${esc(t('train.startOn', { pos: startLabel(p, m, sub) }))}"><span class="mus" aria-hidden="true">${startGlyphs(p, m, sub)}</span></button>`;
  const n = slotsOf(m, sub);
  if (sub === '8')
    return `<div class="starts" role="group" aria-label="${esc(t('ex.firstNoteLabel'))}">${Array.from({ length: n }, (_, p) => button(p)).join('')}</div>`;
  const per = n / m.groups.length;
  const rows = m.groups.map(
    (_, g) =>
      `<span class="starts-beat" aria-hidden="true">${g + 1}</span>${Array.from({ length: per }, (_, k) => button(g * per + k)).join('')}`,
  );
  return `<div class="starts starts-beats" style="--per:${per}" role="group" aria-label="${esc(t('ex.firstNoteLabel'))}">${rows.join('')}</div>`;
}

/**
 * "− value +" button.
 * @param {string} key
 * @param {string} label
 * @param {number} value
 * @returns {string}
 */
const stepper = (key, label, value) =>
  `<span class="stepper" role="group" aria-label="${esc(label)}"><button type="button" class="btn" data-step="${key}" data-d="-1" aria-label="${esc(label + ' : ' + t('ex.less'))}">&minus;</button><output id="v_${key}">${value}</output><button type="button" class="btn" data-step="${key}" data-d="1" aria-label="${esc(label + ' : ' + t('ex.more'))}">+</button></span>`;

/**
 * HTML of the settings screen.
 * @param {Object} g Settings of the generator.
 * @param {Object} m Time signature (see `meterOf`).
 * @returns {string}
 */
function genHtml(g, m) {
  const { sub } = grid();
  const lengths = [1, 2, 4]
    .map(
      (n) =>
        `<button type="button" role="radio" data-len="${n}" aria-checked="${n === g.measures}">${esc(t('train.bars', { n }))}</button>`,
    )
    .join('');
  return `${header(t('home.training'), t('ex.title'))}
  <section class="opt">
    <h2 class="eyebrow">${esc(t('staff.time'))}</h2>
    ${meterChips(m.key)}
    <h2 class="eyebrow">${esc(t('ex.length'))}</h2>
    <div class="seg seg-sm" role="radiogroup" aria-label="${esc(t('ex.length'))}">${lengths}</div>
    <h2 class="eyebrow">${esc(t('train.notesPerBar'))}</h2>
    <div class="drill-row gen-range"><span class="drill-lbl">${esc(t('ex.from'))}</span>${stepper('min', t('ex.atLeast'), g.min)}<span class="drill-lbl">${esc(t('ex.to'))}</span>${stepper('max', t('ex.atMost'), g.max)}</div>
    <h2 class="eyebrow">${esc(t('train.subdivision'))}</h2>
    ${subdivisionSeg(m, g.sub)}
    <h2 class="eyebrow">${esc(t('ex.firstNote'))}</h2>
    ${startButtons(m, sub)}
    <p class="hint" id="startsHint" hidden>${esc(t('ex.keepOne'))}</p>
    <p class="hint" id="fewHint" hidden></p>
    <button type="button" class="btn primary wide" id="genGo">${esc(t('ex.generate'))}</button>
  </section>`;
}

/**
 * "From" and "to" notes per bar after a − or +: within 1 to `n`, "from"
 * never beyond "to".
 * @param {{min: number, max: number}} range
 * @param {'min'|'max'} which Stepper pressed.
 * @param {number} d −1 or +1.
 * @param {number} n Slots in a bar.
 * @returns {{min: number, max: number}}
 */
function steppedRange({ min, max }, which, d, n) {
  if (which === 'min') {
    min = Math.max(1, Math.min(n, min + d));
    return { min, max: Math.max(max, min) };
  }
  max = Math.max(1, Math.min(n, max + d));
  return { min: Math.min(min, max), max };
}

/**
 * Settings screen.
 */
function renderGen() {
  audio.stop();
  hideAllPalettes();
  const m = meterOf(gen().meter);
  app.innerHTML = genHtml(gen(), m);
  app.querySelector('#back').addEventListener('click', backToList);
  const on = (sel, fn) => app.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => fn(b)));
  /** Keeps "from" and "to" within the positions of a new grid. */
  const clamp = (n) => {
    const min = Math.min(gen().min, n);
    return { min, max: Math.max(min, Math.min(gen().max, n)) };
  };
  on('[data-meter]', (b) => {
    const nm = meterOf(b.dataset.meter);
    updateGen({ meter: nm.key, ...clamp(slotsOf(nm, gen().sub)) });
    renderGen();
  });
  on('[data-sub]', (b) => {
    updateGen({ sub: b.dataset.sub, ...clamp(slotsOf(m, b.dataset.sub)) });
    renderGen();
  });
  on('[data-len]', (b) => {
    updateGen({ measures: Number(b.dataset.len) });
    updateFewHint();
    app.querySelectorAll('[data-len]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  });
  on('[data-step]', (b) => {
    const r = steppedRange(gen(), b.dataset.step, Number(b.dataset.d), slotsOf(m, grid().sub));
    updateGen(r);
    updateFewHint();
    app.querySelector('#v_min').textContent = String(r.min);
    app.querySelector('#v_max').textContent = String(r.max);
  });
  on('[data-start]', (b) => {
    const p = Number(b.dataset.start);
    const set = new Set(startsFor());
    if (set.has(p)) set.delete(p);
    else set.add(p);
    /** @type {HTMLElement} */ (app.querySelector('#startsHint')).hidden = set.size > 0;
    if (!set.size) return; // at least one first note stays
    updateGen({ starts: { ...gen().starts, [gridKey(m, grid().sub)]: [...set].sort((x, y) => x - y) } });
    updateFewHint();
    b.setAttribute('aria-pressed', String(set.has(p)));
  });
  updateFewHint();
  app.querySelector('#genGo').addEventListener('click', () => {
    updateGen({ seed: newSeed() });
    goChild('genPlay');
  });
}

registerScreen('gen', renderGen);

/**
 * Full settings of an exercise, from the remembered settings.
 * @returns {module:exercise~ExerciseSettings}
 */
function exerciseSettings() {
  const g = gen();
  const { m, sub } = grid();
  return { meter: m, sub, measures: g.measures, min: g.min, max: g.max, starts: startsFor(), seed: g.seed };
}

/**
 * Warns when the settings do not allow enough distinct measures (a measure
 * will necessarily come back).
 */
function updateFewHint() {
  const el = /** @type {HTMLElement} */ (app.querySelector('#fewHint'));
  if (!el) return;
  const s = exerciseSettings();
  const n = countMeasures(s);
  el.hidden = n >= s.measures;
  el.textContent = n === 1 ? t('ex.onlyOne') : t('ex.onlyN', { n });
}

/** Block of the exercise shown. */
let block = null;

/**
 * Builds the block of the current exercise (settings + number).
 * @returns {module:model~StaffBlock}
 */
function buildBlock() {
  const s = exerciseSettings();
  return seriesBlock(generateExercise(s), settings(), PLAY_ID, s.meter, s.sub);
}

/**
 * Exercise screen.
 */
function renderGenPlay() {
  audio.stop();
  hideAllPalettes();
  const g = gen();
  const s = settings();
  const { m, sub } = grid();
  block = buildBlock();
  const range = g.min === g.max ? `${g.min}` : t('ex.range', { a: g.min, b: g.max });
  app.innerHTML = `${header(t('ex.settings'), t('ex.number', { n: g.seed }), `<button type="button" class="btn icon-btn" id="reroll" aria-label="${esc(t('ex.new'))}">&#8635;</button>`)}
  <p class="gen-info">${esc(sub === '8' ? m.label : `${m.label} · ${t('sub.' + sub)}`)} · ${esc(t('train.bars', { n: g.measures }))} · ${esc(t('ex.notesPerBar', { r: range, n: g.max }))}</p>
  <div class="gen-staff" id="genStaff"></div>
  <div class="transport">
    <div class="metro-panel" id="metroPanel" hidden>${metronomeControls(m)}</div>
    <div class="transport-bar">
      <button type="button" class="btn" data-tempo="-5" aria-label="${esc(t('ex.slower'))}">&minus;</button>${tempoField(s.tempo)}<button type="button" class="btn" data-tempo="5" aria-label="${esc(t('ex.faster'))}">+</button>
      ${swingToggle(m, sub)}
      ${toggle('loop', t('play.loop'), s.loop)}
      <button type="button" class="btn icon-btn" id="metroBtn" aria-expanded="false" aria-controls="metroPanel" aria-label="${esc(t('train.metronome'))}">&#9881;</button>
    </div>
    <div class="transport-go"><button type="button" class="playbtn big" data-play="${PLAY_ID}">&#9654; ${esc(t('play.listen'))}</button><button type="button" class="btn addto" id="addTo">+ ${esc(t('practice.add'))}</button></div>
  </div>`;

  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#reroll').addEventListener('click', () => {
    updateGen({ seed: newSeed() });
    renderGenPlay();
  });
  bindPlayControls(app, m, () => {
    block.tempo = settings().tempo;
    block.swing = settings().swing && swingOk(m, sub);
  });
  app.querySelectorAll('[data-tempo]').forEach((b) =>
    b.addEventListener('click', () => {
      const tp = /** @type {HTMLInputElement} */ (app.querySelector('#drillTempo'));
      tp.value = String(
        (parseInt(tp.value, 10) || 80) + Number(/** @type {HTMLElement} */ (b).dataset.tempo),
      );
      tp.dispatchEvent(new Event('change'));
    }),
  );
  const metroBtn = app.querySelector('#metroBtn');
  metroBtn.addEventListener('click', () => {
    const panel = /** @type {HTMLElement} */ (app.querySelector('#metroPanel'));
    panel.hidden = !panel.hidden;
    metroBtn.setAttribute('aria-expanded', String(!panel.hidden));
  });
  app.querySelector(`[data-play="${PLAY_ID}"]`).addEventListener('click', () => play());
  app
    .querySelector('#addTo')
    .addEventListener('click', () =>
      openAddTo({ block, title: `${t('ex.number', { n: g.seed })} · ${m.label}` }),
    );
  // Long press: "Play from here" or loop over measures of the exercise (2.8.4).
  const st = /** @type {HTMLElement} */ (app.querySelector('#genStaff'));
  bindMeasureSelect(
    st,
    staffTarget(st, () => (st._W && block ? layout(block, st._W, false, null, 0, staffFormat()) : null), {
      playId: () => PLAY_ID,
      // One measure: to the end, looping if "Loop" is on.
      play: (a, to, loop, done) => play({ from: a, to, loop: loop || settings().loop }, done),
    }),
  );
  requestAnimationFrame(draw);
}

registerScreen('genPlay', renderGenPlay);

/**
 * Starts or stops the exercise.
 * @param {module:audio~PlayOptions} [extra] Part to play (measure selection, 2.8.4).
 * @param {function()} [done] At the end of playback.
 */
function play(extra = {}, done = () => {}) {
  const el = app.querySelector('#genStaff');
  audio.playStaff(
    block,
    {
      onStep: (i) => highlight(el, i),
      onEnd: () => {
        highlight(el, null);
        updatePlay(PLAY_ID);
        done();
      },
    },
    { ...playOptions(meterOf(gen().meter), settings().loop), ...extra },
  );
  updatePlay(PLAY_ID);
}

/**
 * Draws the exercise. The staff is drawn narrower than the screen, then
 * enlarged by CSS (×1.15) (`width: 100%`): the notes are bigger, readable
 * from a distance with the phone on a music stand.
 */
function draw() {
  const el = /** @type {HTMLElement} */ (app.querySelector('#genStaff'));
  if (!el || !block) return;
  const W = staffWidth(el, 1.15);
  el.innerHTML = staffSvg(block, W, { fmt: staffFormat() }).svg;
  el._W = W;
  refreshMeasureSelect(el);
}
