/**
 * @module ui/ear
 * @description
 * **Ear training** (2.28): intervals, chords (2.29), cadences (2.31). Every module has
 * the same two screens, given by its {@link EarModule}:
 *
 * - **settings** (`ear`, id of the module): items to work on (each with its
 *   success rate), how they are played, length of a series, results reset;
 * - **quiz** (`earQuiz`): the question is played, the answer is a tap. Right:
 *   the next one comes after a second. Wrong: the right answer is shown and
 *   the question played again, then "Next". At the end of a series, the
 *   score and the detail by item.
 *
 * Questions, draw and results are in the pure modules
 * {@link module:ear|ear} and {@link module:ear-chords|ear-chords}; the sound
 * is the piano of {@link module:audio.playPiano|audio}.
 */

import { t } from '../i18n.js';
import { app, state } from './state.js';
import { esc } from '../util.js';
import { getMeta, setMeta } from '../storage.js';
import * as audio from '../audio.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { header } from './drill-kit.js';
import { FLAME } from './icons.js';
import { confirmTap } from './common.js';
import {
  SIMPLE,
  COMPOUND,
  INTERVALS,
  PLAYS,
  SERIES,
  sanitizeEar,
  sanitizeEarStats,
  nameKeys,
  nextQuestion,
  questionNotes,
  recordAnswer,
  successOf,
} from '../ear.js';
import {
  QUALITIES,
  FAMILIES,
  VOICINGS,
  CHORD_PLAYS,
  sanitizeChordEar,
  nextChordQuestion,
  chordNotes,
  qualityOf,
} from '../ear-chords.js';
import {
  FAMILIES as CAD_FAMILIES,
  CADENCES,
  familyCadences,
  sanitizeCadenceQuiz,
  nextCadenceQuestion,
} from '../cadences.js';
import { barsNotes, voiceSymbol } from '../ear-grid.js';

/** Pause after a right answer before the next question (ms). */
const NEXT_DELAY = 1000;

/**
 * A group of items in the settings.
 * @typedef {Object} ItemGroup
 * @property {string} label
 * @property {Array.<(number|string)>} items
 * @property {boolean} [fold] Folded unless one of its items is asked.
 */

/**
 * A row of choices in the settings.
 * @typedef {Object} SettingRow
 * @property {string} key Setting changed.
 * @property {string} label
 * @property {Array} values
 * @property {function(*): string} text
 */

/**
 * What makes a module of ear training.
 * @typedef {Object} EarModule
 * @property {string} title
 * @property {string} metaKey Settings in the metadata.
 * @property {string} statsKey Results in the metadata.
 * @property {function(*): Object} sanitize Settings validation.
 * @property {Array.<(number|string)>} keys Every item.
 * @property {function(): Array.<ItemGroup>} groups
 * @property {function(): Array.<SettingRow>} rows
 * @property {function((number|string)): string} short Name on a button.
 * @property {function((number|string)): string} full Full name.
 * @property {function(Object, Object, function(): number, *): Object} next Draws a question.
 * @property {function(Object): Array} notes Notes of a question.
 * @property {function(Object): Array} reference A reference: first note, root.
 * @property {string} referenceLabel
 */

const seriesRow = () => ({
  key: 'series',
  label: t('ear.series'),
  values: SERIES,
  text: (v) => (v ? String(v) : '∞'),
});
const fixedRow = (fixedText) => ({
  key: 'fixed',
  label: t('ear.start'),
  values: [true, false],
  text: (v) => (v ? fixedText : t('ear.random')),
});

/** @type {Object.<string, EarModule>} */
const MODULES = {
  iv: {
    title: 'ear.intervals',
    metaKey: 'ear',
    statsKey: 'earStats',
    sanitize: sanitizeEar,
    keys: INTERVALS,
    groups: () => [
      { label: t('ear.toWork'), items: SIMPLE },
      { label: t('ear.compound'), items: COMPOUND, fold: true },
    ],
    rows: () => [
      { key: 'play', label: t('ear.play'), values: PLAYS, text: (v) => t('ear.plays.' + v) },
      fixedRow(t('ear.fixed')),
      seriesRow(),
    ],
    short: (n) => t(nameKeys(Number(n)).short),
    full: (n) => t(nameKeys(Number(n)).full),
    next: nextQuestion,
    notes: questionNotes,
    reference: (q) => [{ at: 0, midi: [q.first], dur: 1 }],
    referenceLabel: 'ear.firstNote',
  },
  ch: {
    title: 'ear.chords',
    metaKey: 'earChords',
    statsKey: 'earChordStats',
    sanitize: sanitizeChordEar,
    keys: QUALITIES.map((q) => q.id),
    groups: () =>
      FAMILIES.map((f) => ({
        label: t('ear.families.' + f),
        items: QUALITIES.filter((q) => q.family === f).map((q) => q.id),
      })),
    rows: () => [
      { key: 'voicing', label: t('ear.voicing'), values: VOICINGS, text: (v) => t('ear.voicings.' + v) },
      { key: 'play', label: t('ear.play'), values: CHORD_PLAYS, text: (v) => t('ear.chordPlays.' + v) },
      fixedRow(t('ear.fixedRoot')),
      seriesRow(),
    ],
    short: (id) => qualityOf(String(id)).sym,
    full: (id) => t('ear.qualities.' + id),
    next: nextChordQuestion,
    notes: chordNotes,
    reference: (q) => [{ at: 0, midi: [q.root], dur: 1 }],
    referenceLabel: 'ear.root',
  },
  cad: {
    title: 'cad.title',
    metaKey: 'earCad',
    statsKey: 'earCadStats',
    sanitize: sanitizeCadenceQuiz,
    keys: CADENCES.map((c) => c.id),
    groups: () =>
      CAD_FAMILIES.map((f) => ({
        label: `${f.roman}. ${t('cad.families.' + f.id)}`,
        items: familyCadences(f.id).map((c) => c.id),
        fold: f.id !== 'iiVI',
      })),
    rows: () => [fixedRow(t('dict.onC')), seriesRow()],
    short: (id) => t('cad.short.' + id),
    full: (id) => t('cad.items.' + id),
    next: nextCadenceQuestion,
    notes: (q) => barsNotes(q.bars, q.tempo),
    reference: (q) => {
      const v = voiceSymbol(q.key);
      return [{ at: 0, midi: [v.bass, ...v.upper], dur: 1.6 }];
    },
    referenceLabel: 'dict.tonic',
  },
};

/**
 * Module of the screen shown.
 * @returns {EarModule}
 */
const mod = () => MODULES[state.view.id] || MODULES.iv;

/**
 * Settings remembered between visits.
 * @param {EarModule} m
 * @returns {Object}
 */
const settingsOf = (m) => m.sanitize(getMeta()[m.metaKey]);

/**
 * Results kept between sessions.
 * @param {EarModule} m
 * @returns {module:ear~EarStats}
 */
const statsOf = (m) => sanitizeEarStats(getMeta()[m.statsKey], m.keys);

// ---------- Settings ----------

/**
 * A chip of an item: its short name and its success rate.
 * @param {EarModule} m
 * @param {(number|string)} k
 * @param {Set} on Items asked.
 * @param {module:ear~EarStats} st
 * @returns {string}
 */
function chipHtml(m, k, on, st) {
  const p = successOf(st, k);
  return `<button type="button" class="ear-chip" data-it="${esc(String(k))}" aria-pressed="${on.has(k)}" aria-label="${esc(m.full(k))}"><span>${esc(m.short(k))}</span><small>${p == null ? '–' : p + ' %'}</small></button>`;
}

/**
 * A row of choices (radio buttons); the index of the value is stored in
 * `data-v`.
 * @param {SettingRow} row
 * @param {*} cur
 * @returns {string}
 */
function rowHtml(row, cur) {
  return `<h2 class="eyebrow">${esc(row.label)}</h2><div class="seg seg-sm ear-seg" role="radiogroup" aria-label="${esc(row.label)}">${row.values
    .map(
      (v, i) =>
        `<button type="button" role="radio" data-row="${row.key}" data-v="${i}" aria-checked="${v === cur}">${esc(row.text(v))}</button>`,
    )
    .join('')}</div>`;
}

/**
 * HTML of the settings screen.
 * @param {EarModule} m
 * @param {Object} s Settings.
 * @param {module:ear~EarStats} st
 * @returns {string}
 */
function settingsHtml(m, s, st) {
  const on = new Set(s.set);
  const groups = m
    .groups()
    .map((g) => {
      const chips = `<div class="ear-chips" role="group" aria-label="${esc(g.label)}">${g.items.map((k) => chipHtml(m, k, on, st)).join('')}</div>`;
      if (!g.fold) return `<h2 class="eyebrow">${esc(g.label)}</h2>${chips}`;
      const open = g.items.some((k) => on.has(k)) ? ' open' : '';
      return `<details class="ear-more"${open}><summary>${esc(g.label)}</summary>${chips}</details>`;
    })
    .join('');
  return `${header(t('home.training'), t(m.title))}
  <section class="opt">
    ${groups}
    <p class="hint" id="earKeep" hidden>${esc(t('ear.keepTwo'))}</p>
    ${m
      .rows()
      .map((r) => rowHtml(r, s[r.key]))
      .join('')}
    <button type="button" class="btn primary wide" id="earGo">${esc(t('ear.begin'))}</button>
    <button type="button" class="btn ghost danger ear-reset" id="earReset"${Object.keys(st).length ? '' : ' hidden'}>${esc(t('ear.resetStats'))}</button>
  </section>`;
}

/** Settings screen of the module shown. */
function renderSettings() {
  audio.stop();
  hideAllPalettes();
  const m = mod();
  const update = (patch) => setMeta({ [m.metaKey]: { ...settingsOf(m), ...patch } });
  app.innerHTML = settingsHtml(m, settingsOf(m), statsOf(m));
  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelectorAll('[data-it]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = m.keys.find((x) => String(x) === /** @type {HTMLElement} */ (b).dataset.it);
      const set = new Set(settingsOf(m).set);
      if (set.has(k)) set.delete(k);
      else set.add(k);
      /** @type {HTMLElement} */ (app.querySelector('#earKeep')).hidden = set.size >= 2;
      if (set.size < 2) return; // two items at least, or there is nothing to tell apart
      update({ set: m.keys.filter((x) => set.has(x)) });
      b.setAttribute('aria-pressed', String(set.has(k)));
    }),
  );
  const rows = Object.fromEntries(m.rows().map((r) => [r.key, r]));
  app.querySelectorAll('[data-row]').forEach((b) =>
    b.addEventListener('click', () => {
      const el = /** @type {HTMLElement} */ (b);
      update({ [el.dataset.row]: rows[el.dataset.row].values[Number(el.dataset.v)] });
      app
        .querySelectorAll(`[data-row="${CSS.escape(el.dataset.row)}"]`)
        .forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    }),
  );
  app.querySelector('#earGo').addEventListener('click', () => goChild('earQuiz', state.view.id));
  const reset = /** @type {HTMLButtonElement} */ (app.querySelector('#earReset'));
  reset.addEventListener('click', () =>
    confirmTap(reset, t('common.confirm'), () => {
      setMeta({ [m.statsKey]: undefined });
      renderSettings();
    }),
  );
}

registerScreen('ear', renderSettings);

// ---------- Quiz ----------

/**
 * A series in progress.
 * @typedef {Object} Series
 * @property {EarModule} m
 * @property {Object} s Settings.
 * @property {?Object} q Current question (its right answer in `answer`).
 * @property {number} asked Questions answered.
 * @property {number} right
 * @property {number} streak Right answers in a row.
 * @property {boolean} answered The current question is answered.
 * @property {module:ear~EarStats} mine Results of this series only.
 * @property {number} timer Pending "next question".
 */

/** @type {?Series} */
let run = null;

/** Plays the current question. */
function playQuestion() {
  if (run && run.q) audio.playPiano(run.m.notes(run.q));
}

/** Plays the reference (first note, root). */
function playReference() {
  if (run && run.q) audio.playPiano(run.m.reference(run.q));
}

/** Next question, or the end of the series. */
function nextOne() {
  clearTimeout(run.timer);
  if (run.s.series && run.asked >= run.s.series) {
    renderEnd();
    return;
  }
  run.q = run.m.next(run.s, statsOf(run.m), Math.random, run.q ? run.q.answer : null);
  run.answered = false;
  renderQuestion();
  playQuestion();
}

/** Score in the header: right answers, and the streak from 2 on. */
const scoreText = () => `${run.right} ✓${run.streak > 1 ? ` · ${FLAME} ${run.streak}` : ''}`;

/**
 * HTML of a question.
 * @returns {string}
 */
function questionHtml() {
  const m = run.m;
  const total = run.s.series ? ` / ${run.s.series}` : '';
  const buttons = run.s.set
    .map(
      (k) =>
        `<button type="button" class="ear-ans" data-ans="${esc(String(k))}" aria-label="${esc(m.full(k))}">${esc(m.short(k))}</button>`,
    )
    .join('');
  return `${header(t(m.title), t('ear.questionN', { n: run.asked + 1 }) + total, `<span class="ear-score" id="earScore">${scoreText()}</span>`)}
  <section class="opt ear-quiz">
    <div class="ear-listen">
      <button type="button" class="btn primary" id="earReplay">&#9654; ${esc(t('ear.replay'))}</button>
      <button type="button" class="btn" id="earRef">${esc(t(m.referenceLabel))}</button>
    </div>
    <div class="ear-answers">${buttons}</div>
    <p class="ear-verdict" id="earVerdict" role="status" aria-live="polite"></p>
    <div class="ear-after">
      <button type="button" class="btn primary" id="earNext" hidden>${esc(t('ear.next'))}</button>
      ${run.s.series ? '' : `<button type="button" class="btn ghost" id="earStop">${esc(t('ear.finish'))}</button>`}
    </div>
  </section>`;
}

/** Shows the current question. */
function renderQuestion() {
  app.innerHTML = questionHtml();
  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#earReplay').addEventListener('click', playQuestion);
  app.querySelector('#earRef').addEventListener('click', playReference);
  app.querySelector('#earNext').addEventListener('click', nextOne);
  app.querySelector('#earStop')?.addEventListener('click', renderEnd);
  app
    .querySelectorAll('[data-ans]')
    .forEach((b) => b.addEventListener('click', () => answer(/** @type {HTMLElement} */ (b).dataset.ans)));
}

/**
 * An answer: recorded, shown; right, the next one comes; wrong, the question
 * is played again.
 * @param {string} given Item tapped (as in `data-ans`).
 */
function answer(given) {
  if (!run || !run.q || run.answered) return;
  const m = run.m;
  const right = run.q.answer;
  const ok = given === String(right);
  run.answered = true;
  run.asked++;
  run.right += ok ? 1 : 0;
  run.streak = ok ? run.streak + 1 : 0;
  run.mine = recordAnswer(run.mine, right, ok);
  setMeta({ [m.statsKey]: recordAnswer(statsOf(m), right, ok) });
  app.querySelectorAll('[data-ans]').forEach((b) => {
    const v = /** @type {HTMLElement} */ (b).dataset.ans;
    if (v === String(right)) b.classList.add('right');
    else if (v === given) b.classList.add('wrong');
  });
  app.querySelector('#earScore').innerHTML = scoreText();
  const verdict = app.querySelector('#earVerdict');
  verdict.className = 'ear-verdict ' + (ok ? 'ok' : 'ko');
  verdict.textContent = t(ok ? 'ear.right' : 'ear.wrong', { name: m.full(right) });
  if (ok) run.timer = window.setTimeout(nextOne, NEXT_DELAY);
  else {
    playQuestion();
    /** @type {HTMLElement} */ (app.querySelector('#earNext')).hidden = false;
  }
}

/** End of a series: score, then the detail by item. */
function renderEnd() {
  clearTimeout(run.timer);
  audio.stop();
  const m = run.m;
  const rows = run.s.set
    .filter((k) => run.mine[k])
    .map((k) => {
      const r = run.mine[k];
      return `<div class="opt-row ear-row"><span>${esc(m.full(k))}</span><span class="ear-rate${r.right < r.asked ? ' ko' : ''}">${r.right} / ${r.asked}</span></div>`;
    })
    .join('');
  app.innerHTML = `${header(t(m.title), t('ear.done'))}
  <section class="opt">
    <p class="ear-total">${esc(t('ear.score', { right: run.right, n: run.asked }))}</p>
    ${rows ? `<div class="opt-group">${rows}</div>` : ''}
    <button type="button" class="btn primary wide" id="earAgain">${esc(t('ear.again'))}</button>
    <button type="button" class="btn wide" id="earSettings">${esc(t('ear.settings'))}</button>
  </section>`;
  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#earSettings').addEventListener('click', backToList);
  app.querySelector('#earAgain').addEventListener('click', start);
}

/** Starts a series of the module shown. */
function start() {
  const m = mod();
  run = { m, s: settingsOf(m), q: null, asked: 0, right: 0, streak: 0, answered: false, mine: {}, timer: 0 };
  nextOne();
}

registerScreen(
  'earQuiz',
  () => {
    audio.stop();
    hideAllPalettes();
    start();
  },
  () => {
    if (run) clearTimeout(run.timer);
    audio.stop();
  },
);
