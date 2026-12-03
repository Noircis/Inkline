/**
 * @module ui/ear
 * @description
 * **Ear training: intervals** (2.28). Two screens:
 *
 * - **settings** (`ear`): intervals to work on (each with its success rate),
 *   how they are played, first note, length of a series, results reset;
 * - **quiz** (`earQuiz`): the interval is played, the answer is a tap. Right:
 *   the next one comes after a second. Wrong: the right answer is shown and
 *   the interval played again, then "Next". At the end of a series, the
 *   score and the detail by interval.
 *
 * Questions, draw and results are in the pure module {@link module:ear|ear};
 * the sound is the piano of {@link module:audio.playPiano|audio}.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import { getMeta, setMeta } from '../storage.js';
import * as audio from '../audio.js';
import { registerScreen, goChild, backToList } from './nav.js';
import { hideAllPalettes } from './blocks.js';
import { header } from './drill-kit.js';
import { confirmTap } from './common.js';
import {
  SIMPLE,
  COMPOUND,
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

/** Pause after a right answer before the next question (ms). */
const NEXT_DELAY = 1000;

/**
 * Settings remembered between visits.
 * @returns {module:ear~EarSettings}
 */
const settings = () => sanitizeEar(getMeta().ear);

/**
 * Results kept between sessions.
 * @returns {module:ear~EarStats}
 */
const stats = () => sanitizeEarStats(getMeta().earStats);

/**
 * Changes the settings.
 * @param {Object} patch
 */
function updateSettings(patch) {
  setMeta({ ear: { ...settings(), ...patch } });
}

const shortName = (n) => t(nameKeys(n).short);
const fullName = (n) => t(nameKeys(n).full);

// ---------- Settings ----------

/**
 * A chip of an interval: its short name and its success rate.
 * @param {number} n Semitones.
 * @param {Set.<number>} on Intervals asked.
 * @param {module:ear~EarStats} st
 * @returns {string}
 */
function chipHtml(n, on, st) {
  const p = successOf(st, n);
  return `<button type="button" class="ear-chip" data-iv="${n}" aria-pressed="${on.has(n)}" aria-label="${esc(fullName(n))}"><span>${esc(shortName(n))}</span><small>${p == null ? '–' : p + ' %'}</small></button>`;
}

/**
 * A row of choices (radio buttons).
 * @param {string} key Data attribute: `data-<key>`.
 * @param {string} label
 * @param {Array} values
 * @param {*} cur
 * @param {function(*): string} text
 * @returns {string}
 */
function segHtml(key, label, values, cur, text) {
  return `<h2 class="eyebrow">${esc(label)}</h2><div class="seg seg-sm ear-seg" role="radiogroup" aria-label="${esc(label)}">${values
    .map(
      (v) =>
        `<button type="button" role="radio" data-${key}="${v}" aria-checked="${v === cur}">${esc(text(v))}</button>`,
    )
    .join('')}</div>`;
}

/**
 * HTML of the settings screen.
 * @param {module:ear~EarSettings} s
 * @param {module:ear~EarStats} st
 * @returns {string}
 */
function settingsHtml(s, st) {
  const on = new Set(s.set);
  const anyCompound = s.set.some((n) => n > 12);
  return `${header(t('home.training'), t('ear.intervals'))}
  <section class="opt">
    <h2 class="eyebrow">${esc(t('ear.toWork'))}</h2>
    <div class="ear-chips" role="group" aria-label="${esc(t('ear.toWork'))}">${SIMPLE.map((n) => chipHtml(n, on, st)).join('')}</div>
    <details class="ear-more"${anyCompound ? ' open' : ''}><summary>${esc(t('ear.compound'))}</summary>
      <div class="ear-chips" role="group" aria-label="${esc(t('ear.compound'))}">${COMPOUND.map((n) => chipHtml(n, on, st)).join('')}</div>
    </details>
    <p class="hint" id="earKeep" hidden>${esc(t('ear.keepTwo'))}</p>
    ${segHtml('play', t('ear.play'), PLAYS, s.play, (v) => t('ear.plays.' + v))}
    ${segHtml('fixed', t('ear.start'), ['1', '0'], s.fixed ? '1' : '0', (v) => t(v === '1' ? 'ear.fixed' : 'ear.random'))}
    ${segHtml('series', t('ear.series'), SERIES, s.series, (v) => (v ? String(v) : '∞'))}
    <button type="button" class="btn primary wide" id="earGo">${esc(t('ear.begin'))}</button>
    <button type="button" class="btn ghost danger ear-reset" id="earReset"${Object.keys(st).length ? '' : ' hidden'}>${esc(t('ear.resetStats'))}</button>
  </section>`;
}

/** Settings screen. */
function renderSettings() {
  audio.stop();
  hideAllPalettes();
  app.innerHTML = settingsHtml(settings(), stats());
  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelectorAll('[data-iv]').forEach((b) =>
    b.addEventListener('click', () => {
      const n = Number(/** @type {HTMLElement} */ (b).dataset.iv);
      const set = new Set(settings().set);
      if (set.has(n)) set.delete(n);
      else set.add(n);
      /** @type {HTMLElement} */ (app.querySelector('#earKeep')).hidden = set.size >= 2;
      if (set.size < 2) return; // two intervals at least, or there is nothing to tell apart
      updateSettings({ set: [...set].sort((a, c) => a - c) });
      b.setAttribute('aria-pressed', String(set.has(n)));
    }),
  );
  /** Wires a row of choices. */
  const seg = (key, toValue) =>
    app.querySelectorAll(`[data-${key}]`).forEach((b) =>
      b.addEventListener('click', () => {
        updateSettings({ [key]: toValue(b.getAttribute(`data-${key}`)) });
        app.querySelectorAll(`[data-${key}]`).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      }),
    );
  seg('play', (v) => v);
  seg('fixed', (v) => v === '1');
  seg('series', (v) => Number(v));
  app.querySelector('#earGo').addEventListener('click', () => goChild('earQuiz'));
  const reset = /** @type {HTMLButtonElement} */ (app.querySelector('#earReset'));
  reset.addEventListener('click', () =>
    confirmTap(reset, t('common.confirm'), () => {
      setMeta({ earStats: undefined });
      renderSettings();
    }),
  );
}

registerScreen('ear', renderSettings);

// ---------- Quiz ----------

/**
 * A series in progress.
 * @typedef {Object} Series
 * @property {module:ear~EarSettings} s
 * @property {?module:ear~EarQuestion} q Current question.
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
  if (run && run.q) audio.playPiano(questionNotes(run.q));
}

/** Plays the first note only (a reference). */
function playFirst() {
  if (run && run.q) audio.playPiano([{ at: 0, midi: [run.q.first], dur: 1 }]);
}

/** Next question, or the end of the series. */
function nextOne() {
  clearTimeout(run.timer);
  if (run.s.series && run.asked >= run.s.series) {
    renderEnd();
    return;
  }
  run.q = nextQuestion(run.s, stats(), Math.random, run.q ? run.q.semis : null);
  run.answered = false;
  renderQuestion();
  playQuestion();
}

/**
 * HTML of a question.
 * @returns {string}
 */
function questionHtml() {
  const total = run.s.series ? ` / ${run.s.series}` : '';
  const buttons = run.s.set
    .map(
      (n) =>
        `<button type="button" class="ear-ans" data-ans="${n}" aria-label="${esc(fullName(n))}">${esc(shortName(n))}</button>`,
    )
    .join('');
  return `${header(t('ear.intervals'), t('ear.questionN', { n: run.asked + 1 }) + total, `<span class="ear-score" id="earScore">${run.right} ✓${run.streak > 1 ? ` · 🔥 ${run.streak}` : ''}</span>`)}
  <section class="opt ear-quiz">
    <div class="ear-listen">
      <button type="button" class="btn primary" id="earReplay">&#9654; ${esc(t('ear.replay'))}</button>
      <button type="button" class="btn" id="earFirst">${esc(t('ear.firstNote'))}</button>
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
  app.querySelector('#earFirst').addEventListener('click', playFirst);
  app.querySelector('#earNext').addEventListener('click', nextOne);
  app.querySelector('#earStop')?.addEventListener('click', renderEnd);
  app
    .querySelectorAll('[data-ans]')
    .forEach((b) =>
      b.addEventListener('click', () => answer(Number(/** @type {HTMLElement} */ (b).dataset.ans))),
    );
}

/**
 * An answer: recorded, shown; right, the next one comes; wrong, the interval
 * is played again.
 * @param {number} n
 */
function answer(n) {
  if (!run || !run.q || run.answered) return;
  const ok = n === run.q.semis;
  run.answered = true;
  run.asked++;
  run.right += ok ? 1 : 0;
  run.streak = ok ? run.streak + 1 : 0;
  run.mine = recordAnswer(run.mine, run.q.semis, ok);
  setMeta({ earStats: recordAnswer(stats(), run.q.semis, ok) });
  app.querySelectorAll('[data-ans]').forEach((b) => {
    const v = Number(/** @type {HTMLElement} */ (b).dataset.ans);
    if (v === run.q.semis) b.classList.add('right');
    else if (v === n) b.classList.add('wrong');
  });
  app.querySelector('#earScore').textContent = `${run.right} ✓${run.streak > 1 ? ` · 🔥 ${run.streak}` : ''}`;
  const verdict = app.querySelector('#earVerdict');
  verdict.className = 'ear-verdict ' + (ok ? 'ok' : 'ko');
  verdict.textContent = ok
    ? t('ear.right', { name: fullName(run.q.semis) })
    : t('ear.wrong', { name: fullName(run.q.semis) });
  if (ok) run.timer = window.setTimeout(nextOne, NEXT_DELAY);
  else {
    playQuestion();
    /** @type {HTMLElement} */ (app.querySelector('#earNext')).hidden = false;
  }
}

/** End of a series: score, then the detail by interval. */
function renderEnd() {
  clearTimeout(run.timer);
  audio.stop();
  const rows = run.s.set
    .filter((n) => run.mine[n])
    .map((n) => {
      const r = run.mine[n];
      return `<div class="opt-row ear-row"><span>${esc(fullName(n))}</span><span class="ear-rate${r.right < r.asked ? ' ko' : ''}">${r.right} / ${r.asked}</span></div>`;
    })
    .join('');
  app.innerHTML = `${header(t('ear.intervals'), t('ear.done'))}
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

/** Starts a series. */
function start() {
  run = { s: settings(), q: null, asked: 0, right: 0, streak: 0, answered: false, mine: {}, timer: 0 };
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
