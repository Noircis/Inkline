/**
 * @module ui/scales
 * @description
 * **Practice › Scales** (2.19), in two screens, like the random exercises:
 *
 * 1. `scales`: the settings (mode, tonic, range, height, direction, rhythm,
 *    clef, instrument), then "Write the scale";
 * 2. `scalesPlay`: the scale on a staff with the names of its notes, a
 *    playback bar (tempo, swing, loop) and "Add to…": a note and/or a
 *    practice program, where the scale stays as it is. With a mode or a
 *    tonic at random, ↻ draws another one.
 *
 * The writing is done by the pure module {@link module:scales|scales}.
 * Settings are remembered (`meta.scale`); tempo, swing, loop and count-in
 * are those of the other practice screens.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import { getMeta, setMeta } from '../storage.js';
import { INSTRUMENTS } from '../model.js';
import { noteName } from '../pitch.js';
import { staffSvg } from '../render-staff.js';
import { newSeed } from '../exercise.js';
import { meterOf } from '../placements.js';
import {
  MODES,
  TONICS,
  SCALE_DEFAULTS,
  SCALE_OCTAVES,
  SCALE_DIRS,
  SCALE_RHYTHMS,
  SCALE_HEIGHTS,
  SCALE_CLEFS,
  scaleBlock,
  modeSpelling,
} from '../scales.js';
import * as audio from '../audio.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import {
  header,
  settings,
  toggle,
  tempoField,
  bindPlayControls,
  updatePlay,
  playOptions,
  highlight,
} from './drill-kit.js';
import { openAddTo } from './practice/add-to.js';

/** Playback id of the scale. */
const PLAY_ID = 'scale';

/** Accidental sign. */
const ACC = { '-1': '♭', 0: '', 1: '♯' };

/**
 * Name of a note: degree and accidental ("Fa♯" in French, "F♯" in English).
 * @param {number} degree
 * @param {number} acc
 * @returns {string}
 */
const nameOf = (degree, acc) => noteName(degree) + ACC[acc];

/**
 * Current settings.
 * @returns {module:scales~ScaleSettings}
 */
function scale() {
  return getMeta().scale || { ...SCALE_DEFAULTS };
}

/**
 * Changes and remembers settings.
 * @param {Object} patch
 */
function updateScale(patch) {
  setMeta({ scale: { ...scale(), ...patch } });
}

/**
 * Segmented choice (radio buttons).
 * @param {string} name `data-sc` value: the settings key.
 * @param {string} label
 * @param {Array.<*>} values
 * @param {*} current
 * @param {function(*): string} text Label of a value.
 * @param {string} [cls='seg seg-sm'] Class of the group.
 * @returns {string}
 */
function choice(name, label, values, current, text, cls = 'seg seg-sm') {
  return `<div class="${cls}" role="radiogroup" aria-label="${esc(label)}">${values
    .map(
      (v) =>
        `<button type="button" role="radio" data-sc="${name}" data-v="${esc(String(v))}" aria-checked="${v === current}">${esc(text(v))}</button>`,
    )
    .join('')}</div>`;
}

/**
 * First letter in capitals (mode names are lowercase inside a title: "Ré dorien").
 * @param {string} text
 * @returns {string}
 */
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Settings keys holding numbers (the others hold strings). */
const NUMERIC = new Set(['mode', 'tonic', 'octaves']);

/**
 * Name of a tonic chip: its usual spelling as a major key (F♯, D♭…).
 * @param {number} pc
 * @returns {string}
 */
function tonicLabel(pc) {
  const { degree, acc } = modeSpelling(pc, 0);
  return nameOf(degree, acc);
}

/**
 * Settings screen.
 */
function renderScales() {
  audio.stop();
  hideAllPalettes();
  const s = scale();
  const random = t('scales.random');
  const row = (key, label, body) => `<h2 class="eyebrow" id="sc-${key}">${esc(label)}</h2>${body}`;
  app.innerHTML = `${header(t('home.training'), t('scales.title'))}
  <section class="opt sc-settings">
    ${row(
      'mode',
      t('scales.mode'),
      choice(
        'mode',
        t('scales.mode'),
        [...MODES.keys(), -1],
        s.mode,
        (v) => (v < 0 ? random : capitalize(t('scales.modes.' + MODES[v]))),
        'seg seg-sm sc-modes',
      ),
    )}
    ${row(
      'tonic',
      t('scales.tonic'),
      choice(
        'tonic',
        t('scales.tonic'),
        [...TONICS, -1],
        s.tonic,
        (v) => (v < 0 ? random : tonicLabel(v)),
        'seg seg-sm sc-tonics',
      ),
    )}
    ${row(
      'octaves',
      t('scales.range'),
      choice('octaves', t('scales.range'), SCALE_OCTAVES, s.octaves, (v) => t('scales.octaves', { n: v })),
    )}
    ${row(
      'height',
      t('scales.height'),
      choice('height', t('scales.height'), SCALE_HEIGHTS, s.height, (v) => t('scales.heights.' + v)),
    )}
    ${row(
      'dir',
      t('scales.direction'),
      choice('dir', t('scales.direction'), SCALE_DIRS, s.dir, (v) => t('scales.dirs.' + v)),
    )}
    ${row(
      'rhythm',
      t('scales.rhythm'),
      choice('rhythm', t('scales.rhythm'), SCALE_RHYTHMS, s.rhythm, (v) => t('scales.rhythms.' + v)),
    )}
    ${row(
      'clef',
      t('staff.clef'),
      choice('clef', t('staff.clef'), SCALE_CLEFS, s.clef, (v) => t('staff.' + v)),
    )}
    <h2 class="eyebrow"><label for="scTr">${esc(t('staff.instrument'))}</label></h2>
    <select id="scTr" class="sc-select">${INSTRUMENTS.map((x) => `<option value="${x.key}"${x.key === s.tr ? ' selected' : ''}>${esc(t('instr.' + x.key))}</option>`).join('')}</select>
    <p class="hint">${esc(t('scales.hint'))}</p>
    <button type="button" class="btn primary wide" id="scGo">${esc(t('scales.write'))}</button>
  </section>`;

  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelectorAll('[data-sc]').forEach((b) =>
    b.addEventListener('click', () => {
      const el = /** @type {HTMLElement} */ (b);
      const key = el.dataset.sc;
      updateScale({ [key]: NUMERIC.has(key) ? Number(el.dataset.v) : el.dataset.v });
      app
        .querySelectorAll(`[data-sc="${key}"]`)
        .forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    }),
  );
  const tr = /** @type {HTMLSelectElement} */ (app.querySelector('#scTr'));
  tr.addEventListener('change', () => updateScale({ tr: tr.value }));
  app.querySelector('#scGo').addEventListener('click', () => {
    updateScale({ seed: newSeed() });
    goChild('scalesPlay');
  });
}

registerScreen('scales', renderScales);

/** Staff block of the scale shown. */
let block = null;

/**
 * Writes the scale from the settings and the playback options.
 * @returns {module:scales~WrittenScale}
 */
function build() {
  const p = settings();
  const res = scaleBlock(scale(), { id: PLAY_ID, tempo: p.tempo, swing: p.swing });
  block = res.block;
  return res.scale;
}

/**
 * Scale screen.
 */
function renderScalesPlay() {
  audio.stop();
  hideAllPalettes();
  const s = scale();
  const p = settings();
  const sc = build();
  const title = `${nameOf(sc.degree, sc.acc)} ${t('scales.modes.' + MODES[sc.mode])}`;
  const random = s.mode < 0 || s.tonic < 0;
  const info = [
    t('scales.octaves', { n: s.octaves }),
    t('scales.dirs.' + s.dir),
    t('scales.rhythms.' + s.rhythm),
  ];
  const names = sc.names.map((n) => nameOf(n.degree, n.acc)).join(' · ');
  const reroll = random
    ? `<button type="button" class="btn icon-btn" id="reroll" aria-label="${esc(t('scales.another'))}">&#8635;</button>`
    : '';
  app.innerHTML = `${header(t('ex.settings'), title, reroll)}
  <p class="gen-info">${esc(info.join(' · '))}</p>
  <div class="gen-staff" id="scStaff"></div>
  <p class="sc-names" id="scNames">${esc(names)}</p>
  <div class="transport">
    <div class="transport-bar">
      <button type="button" class="btn" data-tempo="-5" aria-label="${esc(t('ex.slower'))}">&minus;</button>${tempoField(p.tempo)}<button type="button" class="btn" data-tempo="5" aria-label="${esc(t('ex.faster'))}">+</button>
      ${toggle('swing', 'Swing', p.swing)}
      ${toggle('loop', t('play.loop'), p.loop)}
    </div>
    <div class="transport-go"><button type="button" class="playbtn big" data-play="${PLAY_ID}">&#9654; ${esc(t('play.listen'))}</button><button type="button" class="btn addto" id="addTo">+ ${esc(t('practice.add'))}</button></div>
  </div>`;

  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#reroll')?.addEventListener('click', () => {
    updateScale({ seed: newSeed() });
    renderScalesPlay();
  });
  // Tempo, swing, loop: the block follows (playback was stopped).
  bindPlayControls(app, null, () => {
    const q = settings();
    block.tempo = q.tempo;
    block.swing = q.swing;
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
  app.querySelector(`[data-play="${PLAY_ID}"]`).addEventListener('click', play);
  app
    .querySelector('#addTo')
    .addEventListener('click', () => openAddTo({ block, title: t('scales.itemTitle', { name: title }) }));
  requestAnimationFrame(draw);
}

registerScreen('scalesPlay', renderScalesPlay);

/** Starts or stops the scale, each note highlighted. */
function play() {
  const el = app.querySelector('#scStaff');
  audio.playStaff(
    block,
    {
      onStep: (i) => highlight(el, i),
      onEnd: () => {
        highlight(el, null);
        updatePlay(PLAY_ID);
      },
    },
    playOptions(meterOf('4/4'), settings().loop),
  );
  updatePlay(PLAY_ID);
}

/**
 * Draws the scale, a little narrower than the screen and enlarged by CSS,
 * like the exercises (readable on a music stand).
 */
function draw() {
  const el = /** @type {HTMLElement} */ (app.querySelector('#scStaff'));
  if (!el || !block) return;
  const W = Math.max(220, Math.round((el.clientWidth || 300) / 1.15));
  el.innerHTML = staffSvg(block, W).svg;
}
