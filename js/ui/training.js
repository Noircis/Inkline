/**
 * @module ui/training
 * @description
 * **Practice** exercises (since 2.3), opened from the practice home
 * ({@link module:ui/practice/hub|ui/practice/hub}).
 *
 * - **Rhythm › Placements** (`rhythm`): every way to place n eighth notes in
 *   a measure (every time signature since 2.8; sixteenths and triplets in
 *   simple time since 2.36), in collapsible sections by position of the first
 *   note, cleanly written and played with an adjustable metronome. A section
 *   shows its measures {@link PAGE} at a time ("Show more").
 * - **Rhythm › Random exercises** (2.8): see {@link module:ui/exercises|ui/exercises}.
 *
 * The logic (generation, writing rules) is in the pure module
 * {@link module:placements|placements}; this module only does the interface.
 * Measures are real "rhythm line" blocks: they are drawn by
 * {@link module:render-staff.staffSvg|staffSvg} and played by
 * {@link module:audio.playStaff|playStaff}, as in a note.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import { staffSvg } from '../render-staff.js';
import { staffWidth, staffFormat } from './staff-size.js';
import {
  placementSeries,
  seriesMeasure,
  seriesBlock,
  meterOf,
  slotsOf,
  subFor,
  swingOk,
  startGlyphs,
  startLabel,
} from '../placements.js';
import * as audio from '../audio.js';
import { registerScreen, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { layout } from '../layout.js';
import {
  bindMeasureSelect,
  staffTarget,
  refreshMeasureSelect,
  clearMeasureSelect,
} from './measure-select.js';
import {
  header,
  settings,
  updateSettings,
  playOptions,
  meterChips,
  subdivisionSeg,
  swingToggle,
  tempoField,
  metronomeControls,
  bindPlayControls,
  updatePlay,
  highlight,
} from './drill-kit.js';
import { openAddTo } from './practice/add-to.js';

/** Measures shown at a time in a section (2.36: up to 12 870 in a series). */
const PAGE = 48;

/**
 * A section of the screen: one series, its measures shown so far as a rhythm
 * line block, and its expanded state.
 * @typedef {Object} Section
 * @property {module:placements~Series} series
 * @property {number} shown Measures shown (at most `series.count`).
 * @property {module:model~StaffBlock} block
 * @property {boolean} open
 * @property {boolean} drawn
 * @property {string} name
 */

/**
 * Sections shown, by id. Recreated on each generation.
 * @type {Map<string, Section>}
 */
let sections = new Map();

/**
 * Current time signature and subdivision (the one used: eighths where the
 * chosen one is not offered).
 * @returns {{m: module:placements~Meter, sub: module:placements~Sub}}
 */
function grid() {
  const s = settings();
  const m = meterOf(s.meter);
  return { m, sub: subFor(m, s.sub) };
}

/**
 * Rhythm line block of the measures shown in a section.
 * @param {string} id
 * @param {module:placements~Series} series
 * @param {number} shown
 * @returns {module:model~StaffBlock}
 */
function sectionBlock(id, series, shown) {
  const s = settings();
  const { m, sub } = grid();
  const measures = Array.from({ length: shown }, (_, j) => seriesMeasure(series, s.notes, j, m, sub));
  return seriesBlock(measures, s, id, m, sub);
}

/**
 * Rhythm › Placements screen.
 */
function renderPlacements() {
  audio.stop();
  hideAllPalettes();
  const s = settings();
  const { m, sub } = grid();
  const slots = slotsOf(m, sub);
  const notes = Math.min(s.notes, slots);
  app.innerHTML = `${header(t('home.training'), t('train.placements'))}
  <section class="opt">
    <h2 class="eyebrow">${esc(t('staff.time'))}</h2>
    ${meterChips(m.key)}
    <h2 class="eyebrow">${esc(t('train.notesPerBar'))}</h2>
    <div class="nsel" role="radiogroup" aria-label="${esc(t('train.notesPerBar'))}">${Array.from(
      { length: slots },
      (_, i) =>
        `<button type="button" role="radio" data-n="${i + 1}" aria-checked="${i + 1 === notes}">${i + 1}</button>`,
    ).join('')}</div>
    <h2 class="eyebrow">${esc(t('train.subdivision'))}</h2>
    ${subdivisionSeg(m, s.sub)}
    <h2 class="eyebrow">${esc(t('train.playback'))}</h2>
    <div class="drill-row">${tempoField(s.tempo)}${swingToggle(m, sub)}</div>
    <h2 class="eyebrow">${esc(t('train.metronome'))}</h2>
    ${metronomeControls(m)}
    <div class="drill-bar"><span class="listbar-lbl" id="drillCount"></span><button type="button" class="btn ghost small" id="foldAll"></button></div>
  </section>
  <div class="drills" id="drills"></div>`;

  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelectorAll('[data-meter]').forEach((b) =>
    b.addEventListener('click', () => {
      const nm = meterOf(/** @type {HTMLElement} */ (b).dataset.meter);
      updateSettings({ meter: nm.key, notes: Math.min(settings().notes, slotsOf(nm, settings().sub)) });
      renderPlacements();
    }),
  );
  app.querySelectorAll('[data-sub]').forEach((b) =>
    b.addEventListener('click', () => {
      const sb = /** @type {HTMLElement} */ (b).dataset.sub;
      updateSettings({ sub: sb, notes: Math.min(settings().notes, slotsOf(m, sb)) });
      renderPlacements();
    }),
  );
  app.querySelectorAll('[data-n]').forEach((b) =>
    b.addEventListener('click', () => {
      updateSettings({ notes: Number(/** @type {HTMLElement} */ (b).dataset.n) });
      app.querySelectorAll('[data-n]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      renderSections();
    }),
  );
  bindPlayControls(app, m, applyPlaySettings);
  app.querySelector('#foldAll').addEventListener('click', () => {
    const open = [...sections.values()].some((x) => !x.open);
    sections.forEach((_, id) => setOpen(id, open));
    updateFoldAll();
  });
  // SVGs need the real width: they are drawn after layout.
  requestAnimationFrame(renderSections);
}

registerScreen('rhythm', renderPlacements);

/**
 * Carries tempo and swing over to the series shown.
 */
function applyPlaySettings() {
  const { tempo, swing } = settings();
  const { m, sub } = grid();
  sections.forEach(({ block }) => {
    block.tempo = tempo;
    block.swing = swing && swingOk(m, sub);
  });
}

/**
 * Generates the sections for the chosen number of notes, time signature and
 * subdivision. Only the first is expanded; staves are drawn only when opened,
 * {@link PAGE} measures at a time (in 4/4 sixteenths, eight notes give 12 870
 * measures).
 */
function renderSections() {
  audio.stop();
  const s = settings();
  const { m, sub } = grid();
  const series = placementSeries(s.notes, m, sub);
  const measures = series.reduce((sum, x) => sum + x.count, 0);
  app.querySelector('#drillCount').textContent =
    series.length > 1
      ? `${t('train.bars', { n: measures })} · ${t('train.starts', { n: series.length })}`
      : t('train.bars', { n: measures });
  sections = new Map();
  const single = s.notes === 1;
  const list = app.querySelector('#drills');
  list.innerHTML = series
    .map((sr, i) => {
      const id = 'drill' + i;
      const p = sr.start;
      const where = single ? t('train.allPositions') : startLabel(p, m, sub);
      const gridName = sub === '8' ? m.label : `${m.label} · ${t('sub.' + sub)}`;
      const shown = Math.min(PAGE, sr.count);
      sections.set(id, {
        series: sr,
        shown,
        block: sectionBlock(id, sr, shown),
        open: i === 0,
        drawn: false,
        name: `${t('train.placements')} · ${gridName} · ${where}`,
      });
      const title = single
        ? `<span class="drill-all">${esc(t('train.allPositions'))}</span>`
        : `<span class="drill-start mus" aria-hidden="true">${startGlyphs(p, m, sub)}</span><span class="sr">${esc(t('train.startOn', { pos: where }))}</span>`;
      return `<div class="drill" data-sec="${id}"><div class="drill-head"><button type="button" class="drill-tog" data-tog="${id}" aria-expanded="false" aria-controls="ds_${id}"><span class="drill-chev" aria-hidden="true"></span>${title}<span class="drill-sub">${esc(t('train.bars', { n: sr.count }))}</span></button><button type="button" class="btn icon-btn drill-add" data-add-to="${id}" aria-label="${esc(t('practice.addTo'))}">+</button><button type="button" class="playbtn round" data-play="${id}" aria-label="${esc(t('play.listen'))}">&#9654;</button></div><div class="drill-staff" id="ds_${id}" data-drill="${id}" hidden></div><button type="button" class="btn ghost small drill-more" data-more="${id}" hidden></button></div>`;
    })
    .join('');
  sections.forEach((sec, id) => {
    list.querySelector(`[data-tog="${id}"]`).addEventListener('click', () => {
      setOpen(id, !sections.get(id).open);
      updateFoldAll();
    });
    list.querySelector(`[data-play="${id}"]`).addEventListener('click', () => play(id));
    list.querySelector(`[data-more="${id}"]`).addEventListener('click', () => showMore(id));
    list
      .querySelector(`[data-add-to="${id}"]`)
      .addEventListener('click', () => openAddTo({ block: sec.block, title: sec.name }));
    // Long press: "Play from here" or loop over measures of the series (2.8.4).
    const el = /** @type {HTMLElement} */ (list.querySelector(`[data-drill="${id}"]`));
    bindMeasureSelect(
      el,
      staffTarget(el, () => (el._W ? layout(sec.block, el._W, false, null, 0, staffFormat()) : null), {
        playId: () => id,
        play: (a, to, loop, done) => play(id, { from: a, to, loop }, done),
      }),
    );
    setOpen(id, sec.open);
  });
  updateFoldAll();
}

/**
 * Expands or collapses a section (and draws its staff the first time).
 * @param {string} id
 * @param {boolean} open
 */
function setOpen(id, open) {
  const sec = sections.get(id);
  const el = /** @type {HTMLElement} */ (app.querySelector(`[data-drill="${id}"]`));
  if (!sec || !el) return;
  sec.open = open;
  el.hidden = !open;
  app.querySelector(`[data-tog="${id}"]`).setAttribute('aria-expanded', String(open));
  updateMore(id);
  if (open && !sec.drawn) {
    sec.drawn = true;
    draw(id);
  }
  if (!open) {
    if (audio.isPlaying(id)) audio.stop();
    clearMeasureSelect();
  }
}

/**
 * "Show more" button of a section: shown while expanded with measures left.
 * @param {string} id
 */
function updateMore(id) {
  const sec = sections.get(id);
  const btn = /** @type {HTMLElement} */ (app.querySelector(`[data-more="${id}"]`));
  if (!sec || !btn) return;
  btn.hidden = !sec.open || sec.shown >= sec.series.count;
  btn.textContent = t('train.more', { n: sec.shown, total: sec.series.count });
}

/**
 * Shows the next {@link PAGE} measures of a section (playback of that
 * section stops: its block changes).
 * @param {string} id
 */
function showMore(id) {
  const sec = sections.get(id);
  if (!sec) return;
  if (audio.isPlaying(id)) {
    audio.stop();
    updatePlay(id, false);
  }
  clearMeasureSelect();
  sec.shown = Math.min(sec.series.count, sec.shown + PAGE);
  sec.block = sectionBlock(id, sec.series, sec.shown);
  draw(id);
  updateMore(id);
}

/** Label of the "Expand all / Collapse all" button. */
function updateFoldAll() {
  const btn = app.querySelector('#foldAll');
  if (!btn) return;
  btn.hidden = sections.size < 2;
  btn.textContent = [...sections.values()].some((x) => !x.open)
    ? t('train.expandAll')
    : t('train.collapseAll');
}

/**
 * Plays a section (and expands it if it was collapsed).
 * @param {string} id
 * @param {module:audio~PlayOptions} [extra] Part to play (measure selection, 2.8.4).
 * @param {function()} [done] At the end of playback.
 */
function play(id, extra = {}, done = () => {}) {
  const sec = sections.get(id);
  if (!sec) return;
  if (!sec.open) {
    setOpen(id, true);
    updateFoldAll();
  }
  const el = app.querySelector(`[data-drill="${id}"]`);
  audio.playStaff(
    sec.block,
    {
      onStep: (i) => highlight(el, i),
      onEnd: () => {
        highlight(el, null);
        updatePlay(id, false);
        done();
      },
    },
    { ...playOptions(meterOf(settings().meter)), ...extra },
  );
  updatePlay(id, false);
}

/**
 * Draws a section's staff.
 * @param {string} id
 */
function draw(id) {
  const sec = sections.get(id);
  const el = /** @type {HTMLElement} */ (app.querySelector(`[data-drill="${id}"]`));
  if (!sec || !el) return;
  const W = staffWidth(el);
  el.innerHTML = staffSvg(sec.block, W, { fmt: staffFormat() }).svg;
  el._W = W;
  refreshMeasureSelect(el);
}
