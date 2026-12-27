/**
 * @module ui/scales
 * @description
 * **Practice › Scales** (2.19), in two screens, like the random exercises:
 *
 * 1. `scales`: the settings (family, mode, tonic on a circle of fifths,
 *    range, height, direction, rhythm, clef, instrument), then "Write the
 *    scale";
 * 2. `scalesPlay`: the scale on a staff with its notes and their degrees,
 *    the chords it fits, a playback bar (tempo, swing, loop) and "Add to…":
 *    a note and/or a practice program, where the scale stays as it is. With
 *    something at random, ↻ draws another scale.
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
import { staffWidth, staffFormat } from './staff-size.js';
import { newSeed } from '../exercise.js';
import { meterOf } from '../placements.js';
import { chordParts } from '../chords.js';
import {
  FAMILIES,
  TONICS,
  SCALE_DEFAULTS,
  SCALE_OCTAVES,
  SCALE_DIRS,
  SCALE_RHYTHMS,
  SCALE_HEIGHTS,
  SCALE_CLEFS,
  scaleBlock,
  spellScale,
  noteSet,
  SET_COUNTS,
  SCALE_FAMILIES,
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
 * Name of a tonic on the circle: its usual spelling as a major key (F♯, D♭…).
 * @param {number} pc
 * @returns {string}
 */
function tonicLabel(pc) {
  const { notes } = spellScale(pc, 'major', 0);
  return nameOf(notes[0].degree, notes[0].acc);
}

/**
 * Name of a mode on a button: short for the melodic minor and diminished
 * modes ("Lydien ♯5", "Demi-ton / ton"), as in a title otherwise, with a
 * capital.
 * @param {string} family
 * @param {number} mode
 * @returns {string}
 */
function modeButton(family, mode) {
  const key = FAMILIES[family].modes[mode];
  return capitalize(family === 'major' ? t('scales.modes.' + key) : t('scales.short.' + key));
}

/**
 * Buttons of the modes of a family, "At random" last.
 * @param {module:scales~ScaleSettings} s
 * @returns {string}
 */
function modesHtml(s) {
  const family = s.family === 'any' ? 'major' : s.family;
  const count = FAMILIES[family].modes.length;
  return choice(
    'mode',
    t('scales.mode'),
    [...Array(count).keys(), -1],
    s.mode,
    (v) => (v < 0 ? t('scales.random') : modeButton(family, v)),
    count > 3 ? 'seg seg-sm sc-modes' : 'seg seg-sm',
  );
}

/**
 * Whether the mode row is hidden: families at random, or of one scale
 * (whole tone, augmented: 2.35).
 * @param {string} family
 * @returns {boolean}
 */
function hideModes(family) {
  return family === 'any' || FAMILIES[family].modes.length < 2;
}

/** Circled numbers of the note sets. */
const SET_MARK = ['①', '②', '③', '④'];

/**
 * Note set of each tonic when a symmetric family is chosen with a given mode
 * (diminished 2.22, whole tone and augmented 2.35.1), `null` otherwise (other
 * families, or a mode at random). The whole-tone scale has one mode only.
 * @param {module:scales~ScaleSettings} s
 * @returns {?function(number): number}
 */
function setsShown(s) {
  if (!(s.family in SET_COUNTS)) return null;
  const mode = FAMILIES[s.family].modes.length < 2 ? 0 : s.mode;
  if (mode < 0) return null;
  return (pc) => noteSet(s.family, pc, mode);
}

/**
 * The twelve tonics on a circle of fifths (sharps clockwise on the right,
 * flats on the left), "At random" in the middle.
 *
 * With a symmetric scale, the tonics that share their notes get the same
 * colour and number, and a polygon joins them: squares for the diminished
 * scales (2.22), a minor third apart; two hexagons for the whole-tone scale,
 * every other place; triangles for the augmented scale, a major third apart
 * (2.35.1). The colours turn between the two modes.
 * @param {module:scales~ScaleSettings} s
 * @returns {string}
 */
function tonicCircle(s) {
  const R = 40; // radius, in % of the circle's box
  const setOf = setsShown(s);
  const at = (k) => {
    const a = (k * Math.PI) / 6;
    return [50 + R * Math.sin(a), 50 - R * Math.cos(a)];
  };
  const buttons = TONICS.map((pc, k) => {
    const [x, y] = at(k).map((v) => v.toFixed(2));
    const label = tonicLabel(pc);
    const set = setOf ? setOf(pc) : null;
    const extra =
      set == null
        ? ''
        : ` class="sc-set${set}" aria-label="${esc(label + ', ' + t('scales.set', { n: set + 1 }))}"`;
    const mark = set == null ? '' : `<span class="sc-mark" aria-hidden="true">${SET_MARK[set]}</span>`;
    return `<button type="button" role="radio" data-sc="tonic" data-v="${pc}" aria-checked="${pc === s.tonic}"${extra} style="left:${x}%;top:${y}%">${esc(label)}${mark}</button>`;
  }).join('');
  // One polygon per set, through its places on the circle, in order.
  const squares = setOf
    ? `<svg class="sc-squares" viewBox="0 0 100 100" aria-hidden="true">${[
        ...Array(SET_COUNTS[s.family]).keys(),
      ]
        .map((set) => {
          const pts = TONICS.map((pc, k) => (setOf(pc) === set ? k : -1))
            .filter((k) => k >= 0)
            .map((k) =>
              at(k)
                .map((v) => v.toFixed(2))
                .join(','),
            )
            .join(' ');
          return `<polygon class="sc-set${set}" points="${pts}"/>`;
        })
        .join('')}</svg>`
    : '';
  const hint = setOf ? `<p class="hint sc-sets-hint">${esc(t('scales.setsHint.' + s.family))}</p>` : '';
  return `<div class="sc-circle" role="radiogroup" aria-label="${esc(t('scales.tonic'))}">${squares}${buttons}<button type="button" role="radio" class="sc-center" data-sc="tonic" data-v="-1" aria-checked="${s.tonic === -1}">${esc(t('scales.random'))}</button></div>${hint}`;
}

/** The Options of the settings are shown (2.35.2): kept while the app is open. */
let optionsOpen = false;

/**
 * Options in one line, shown while they are folded: "1 octave · Médium · Aller-retour · Croches · Sol".
 * @param {module:scales~ScaleSettings} s
 * @returns {string}
 */
function optionsSummary(s) {
  return [
    t('scales.octaves', { n: s.octaves }),
    t('scales.heights.' + s.height),
    t('scales.dirs.' + s.dir),
    t('scales.rhythms.' + s.rhythm),
    t('staff.' + s.clef),
  ].join(' · ');
}

/**
 * Settings screen: family, mode, tonic, instrument; range, height, direction,
 * rhythm and clef folded in Options (2.35.2).
 */
function renderScales() {
  audio.stop();
  hideAllPalettes();
  const s = scale();
  const row = (key, label, body) => `<h2 class="eyebrow" id="sc-${key}">${esc(label)}</h2>${body}`;
  const families = choice(
    'family',
    t('scales.family'),
    SCALE_FAMILIES,
    s.family,
    (v) => t('scales.families.' + v),
    'seg seg-sm sc-families',
  );
  app.innerHTML = `${header(t('home.training'), t('scales.title'))}
  <section class="opt sc-settings">
    ${row('family', t('scales.family'), families)}
    <div id="scModes"${hideModes(s.family) ? ' hidden' : ''}>${row('mode', t('scales.mode'), modesHtml(s))}</div>
    ${row('tonic', t('scales.tonic'), `<div id="scTonics">${tonicCircle(s)}</div>`)}
    <h2 class="eyebrow"><label for="scTr">${esc(t('staff.instrument'))}</label></h2>
    <select id="scTr" class="sc-select">${INSTRUMENTS.map((x) => `<option value="${x.key}"${x.key === s.tr ? ' selected' : ''}>${esc(t('instr.' + x.key))}</option>`).join('')}</select>
    <details class="sc-more" id="scMore"${optionsOpen ? ' open' : ''}>
      <summary><span>${esc(t('scales.options'))}</span><span class="sc-more-sum" id="scMoreSum">${esc(optionsSummary(s))}</span></summary>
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
    </details>
    <button type="button" class="btn primary wide" id="scGo">${esc(t('scales.write'))}</button>
  </section>`;

  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#scMore').addEventListener('toggle', (e) => {
    optionsOpen = /** @type {HTMLDetailsElement} */ (e.target).open;
  });
  // One listener for every choice (the mode buttons are redrawn with the family).
  app.querySelector('.sc-settings').addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-sc]'));
    if (!b) return;
    const key = b.dataset.sc;
    updateScale({ [key]: NUMERIC.has(key) ? Number(b.dataset.v) : b.dataset.v });
    app
      .querySelectorAll(`[data-sc="${CSS.escape(key)}"]`)
      .forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    if (key === 'family') {
      // Another family: other modes (the first one if the mode chosen does not exist there).
      // "At random" draws the mode too.
      const f = FAMILIES[b.dataset.v];
      if (f && scale().mode >= f.modes.length) updateScale({ mode: 0 });
      const modes = /** @type {HTMLElement} */ (app.querySelector('#scModes'));
      modes.hidden = hideModes(b.dataset.v);
      modes.innerHTML = `<h2 class="eyebrow" id="sc-mode">${esc(t('scales.mode'))}</h2>${modesHtml(scale())}`;
    }
    app.querySelector('#scMoreSum').textContent = optionsSummary(scale());
    // The colours of the diminished note sets follow the family and the mode.
    if (key === 'family' || key === 'mode') app.querySelector('#scTonics').innerHTML = tonicCircle(scale());
  });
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
 * Chord symbol for display ("G7alt" → "G7alt", "C-^7" → "C−Δ7").
 * @param {string} c iReal notation.
 * @returns {string}
 */
function chordLabel(c) {
  const p = chordParts(c);
  return p ? p.root + p.quality : c;
}

/**
 * Name of a written scale: tonic and mode ("Sol altéré").
 * @param {module:scales~WrittenScale} sc
 * @returns {string}
 */
function scaleTitle(sc) {
  const tonic = sc.names[0];
  return `${nameOf(tonic.degree, tonic.acc)} ${t('scales.modes.' + FAMILIES[sc.family].modes[sc.mode])}`;
}

/**
 * Name of a written scale in the screen's header, where room is short: the
 * diminished scales by their short name ("Do demi-ton / ton"), the family
 * being shown just below.
 * @param {module:scales~WrittenScale} sc
 * @returns {string}
 */
function headerTitle(sc) {
  if (sc.family !== 'diminished') return scaleTitle(sc);
  const tonic = sc.names[0];
  const short = t('scales.short.' + FAMILIES[sc.family].modes[sc.mode]);
  return `${nameOf(tonic.degree, tonic.acc)} ${short.charAt(0).toLowerCase()}${short.slice(1)}`;
}

/**
 * Notes of one octave over their degrees, as a two-row table.
 * @param {module:scales~WrittenScale} sc
 * @returns {string}
 */
function notesTable(sc) {
  const cells = (list) => list.map((x) => `<td>${esc(x)}</td>`).join('');
  return `<table class="sc-notes" id="scNotes"><tbody>
    <tr class="sc-note-names" aria-label="${esc(t('scales.notes'))}">${cells(sc.names.map((n) => nameOf(n.degree, n.acc)))}</tr>
    <tr class="sc-degrees" aria-label="${esc(t('scales.degrees'))}">${cells(sc.degrees)}</tr>
  </tbody></table>`;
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
  const title = scaleTitle(sc);
  const random = s.family === 'any' || s.mode < 0 || s.tonic < 0;
  const info = [
    t('scales.families.' + sc.family),
    t('scales.octaves', { n: s.octaves }),
    t('scales.dirs.' + s.dir),
    t('scales.rhythms.' + s.rhythm),
  ];
  const reroll = random
    ? `<button type="button" class="btn icon-btn" id="reroll" aria-label="${esc(t('scales.another'))}">&#8635;</button>`
    : '';
  app.innerHTML = `${header(t('ex.settings'), headerTitle(sc), reroll)}
  <p class="gen-info">${esc(info.join(' · '))}</p>
  <div class="gen-staff" id="scStaff"></div>
  ${notesTable(sc)}
  <p class="sc-chords" id="scChords">${esc(t('scales.fits'))} <b>${esc(sc.chords.map(chordLabel).join(' · '))}</b></p>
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
  const W = staffWidth(el, 1.15);
  el.innerHTML = staffSvg(block, W, { fmt: staffFormat() }).svg;
}
