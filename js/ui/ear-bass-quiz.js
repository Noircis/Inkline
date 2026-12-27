/**
 * @module ui/ear-bass-quiz
 * @description
 * Fixed bass, **recognize** (2.32): the chord over the bass is played; tap
 * the role of the bass, or the root of the chord among twelve. Same draw,
 * verdicts and end as the other quizzes of the Ear section.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import * as audio from '../audio.js';
import { backToList } from './nav.js';
import { header } from './drill-kit.js';
import { FLAME } from './icons.js';
import { recordAnswer } from '../ear.js';
import {
  ROOT_NAMES,
  rolesOf,
  nextBassQuestion,
  isRight,
  localName,
  chordEvents,
  arpEvents,
  bassEvents,
  rootEvents,
} from '../ear-bass.js';
import { settings, stats, keepAnswer, revealText, renderEnd } from './ear-bass-kit.js';

/** Pause after a right answer before the next question (ms). */
const NEXT_DELAY = 1000;

/**
 * A quiz in progress.
 * @typedef {Object} QuizRun
 * @property {module:ear-bass~BassSettings} s
 * @property {?module:ear-bass~BassQuestion} q
 * @property {number} asked
 * @property {number} right
 * @property {number} streak
 * @property {boolean} answered
 * @property {module:ear~EarStats} mine
 * @property {number} timer
 */

/** @type {?QuizRun} */
let run = null;

/** Score in the header: right answers, and the streak from 2 on. */
const scoreText = () => `${run.right} ✓${run.streak > 1 ? ` · ${FLAME} ${run.streak}` : ''}`;

/** Next question, or the end. */
function nextOne() {
  clearTimeout(run.timer);
  if (run.s.series && run.asked >= run.s.series) {
    end();
    return;
  }
  run.q = nextBassQuestion(run.s, stats(), Math.random, run.q ? run.q.role : null);
  run.answered = false;
  render();
  audio.playPiano(chordEvents(run.q));
}

/**
 * Answer buttons: the roles, or the twelve roots.
 * @returns {string}
 */
function buttonsHtml() {
  const s = run.s;
  if (s.answer === 'chord')
    return ROOT_NAMES.map(
      (n, pc) =>
        `<button type="button" class="ear-ans" data-ans="${pc}">${esc(n.replace('b', '♭').replace('#', '♯'))}</button>`,
    ).join('');
  return rolesOf(s)
    .map(
      (r) =>
        `<button type="button" class="ear-ans" data-ans="${r}" aria-label="${esc(t('bass.roles.' + r))}">${esc(t('bass.labels.' + r))}</button>`,
    )
    .join('');
}

/** Shows the current question. */
function render() {
  const { s, q } = run;
  const name = localName(q.bassName);
  const total = s.series ? ` / ${s.series}` : '';
  app.innerHTML = `${header(t('bass.title'), t('ear.questionN', { n: run.asked + 1 }) + total, `<span class="ear-score" id="earScore">${scoreText()}</span>`)}
  <section class="opt ear-quiz bass-run">
    <p class="bass-name">${esc(t('bass.bassIs', { name }))}</p>
    <p class="bass-prompt">${esc(t(s.answer === 'chord' ? 'bass.askChord' : 'bass.askPos', { name }))}</p>
    <div class="ear-answers">${buttonsHtml()}</div>
    <p class="ear-verdict" id="earVerdict" role="status" aria-live="polite"></p>
    <div class="ear-listen">
      <button type="button" class="btn primary" id="earReplay">&#9654; ${esc(t('ear.replay'))}</button>
      <button type="button" class="btn" id="bassBass">${esc(t('bass.bassOnly'))}</button>
      <button type="button" class="btn" id="bassRoot">${esc(t('bass.rootHint'))}</button>
    </div>
    <div class="ear-after">
      <button type="button" class="btn primary" id="earNext" hidden>${esc(t('ear.next'))}</button>
      ${s.series ? '' : `<button type="button" class="btn ghost" id="earStop">${esc(t('ear.finish'))}</button>`}
    </div>
  </section>`;
  const on = (sel, fn) => app.querySelector(sel)?.addEventListener('click', fn);
  on('#back', backToList);
  on('#earReplay', () => audio.playPiano(chordEvents(run.q)));
  on('#bassBass', () => audio.playPiano(bassEvents(run.q)));
  on('#bassRoot', () => audio.playPiano(rootEvents(run.q)));
  on('#earNext', nextOne);
  on('#earStop', end);
  app
    .querySelectorAll('[data-ans]')
    .forEach((b) => b.addEventListener('click', () => answer(/** @type {HTMLElement} */ (b).dataset.ans)));
}

/**
 * An answer tapped: recorded, shown; wrong, the arpeggio is played.
 * @param {string} given A role or a pitch class.
 */
function answer(given) {
  if (!run || !run.q || run.answered) return;
  const { s, q } = run;
  const ok = isRight(q, given, s.answer);
  run.answered = true;
  run.asked++;
  run.right += ok ? 1 : 0;
  run.streak = ok ? run.streak + 1 : 0;
  run.mine = recordAnswer(run.mine, q.role, ok);
  keepAnswer(q.role, ok);
  app.querySelector('#earScore').innerHTML = scoreText();
  const right = s.answer === 'chord' ? String(q.rootPc) : q.role;
  app.querySelectorAll('[data-ans]').forEach((b) => {
    const v = /** @type {HTMLElement} */ (b).dataset.ans;
    if (v === right) b.classList.add('right');
    else if (v === given) b.classList.add('wrong');
  });
  const v = app.querySelector('#earVerdict');
  v.className = 'ear-verdict ' + (ok ? 'ok' : 'ko');
  v.textContent = t(ok ? 'ear.right' : 'ear.wrong', { name: revealText(q) });
  if (ok) run.timer = window.setTimeout(nextOne, NEXT_DELAY);
  else {
    audio.playPiano(arpEvents(q));
    /** @type {HTMLElement} */ (app.querySelector('#earNext')).hidden = false;
  }
}

/** End of the quiz. */
function end() {
  clearTimeout(run.timer);
  audio.stop();
  renderEnd({ ...run, full: !!run.s.series && run.asked >= run.s.series }, startQuiz);
}

/** Starts a quiz with the settings kept. */
export function startQuiz() {
  stopQuiz();
  run = { s: settings(), q: null, asked: 0, right: 0, streak: 0, answered: false, mine: {}, timer: 0 };
  nextOne();
}

/** Stops the quiz: sound and timer. */
export function stopQuiz() {
  audio.stop();
  if (run) clearTimeout(run.timer);
  run = null;
}
