/**
 * @module ui/ear-bass
 * @description
 * **Fixed bass** (2.32), in the Ear section, between the intervals and the
 * chords. Two screens:
 *
 * - **settings** (`bass`): path (seven levels with their best score, or
 *   free: qualities and positions), mode, bass on C or random, answer of the
 *   quiz, microphone, length of a series, success by position;
 * - **series** (`bassRun`), by mode:
 *   - *imitate*: the chord, then its arpeggio; the answer is shown, you sing
 *     it back;
 *   - *sing*: the chord over the bass; you sing the arpeggio from the root.
 *     With the microphone, a tuner shows the note sung and the slots fill
 *     as the notes are sung in tune; all sung: the arpeggio is played. Without
 *     it (or to give up), Check plays the arpeggio and you tell if you had it;
 *   - *recognize*: a quiz, the role of the bass or the root of the chord.
 *
 * Nothing plays while the microphone listens: the piano would be heard as a
 * voice. The microphone is paused while the app plays, and a moment after.
 *
 * The music is in the pure module {@link module:ear-bass|ear-bass}, the
 * check of the voice in {@link module:pitch-detect|pitch-detect}, the
 * microphone in {@link module:mic|mic}.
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
import { chordHtml, chordParts } from '../chords.js';
import { qualityOf } from '../ear-chords.js';
import { sanitizeEarStats, recordAnswer, successOf } from '../ear.js';
import {
  BASS_QUALITIES,
  POSITIONS,
  ROLES,
  LEVELS,
  BASS_MODES,
  BASS_ANSWERS,
  BASS_SERIES,
  ROOT_NAMES,
  sanitizeBass,
  sanitizeBassBest,
  recordBest,
  rolesOf,
  nextBassQuestion,
  isRight,
  localName,
  chordEvents,
  arpEvents,
  demoEvents,
  bassEvents,
  rootEvents,
} from '../ear-bass.js';
import { newSingCheck, feedSung, nearestNote, IN_TUNE } from '../pitch-detect.js';
import { micSupported, startMic } from '../mic.js';

/** Pause after a right answer before the next question (ms). */
const NEXT_DELAY = 1000;

/** The microphone stays deaf this long after the app played (ms): the piano rings on. */
const QUIET_MS = 300;

const settings = () => sanitizeBass(getMeta().earBass);
const stats = () => sanitizeEarStats(getMeta().earBassStats, ROLES);
const best = () => sanitizeBassBest(getMeta().earBassBest);
const update = (patch) => setMeta({ earBass: { ...settings(), ...patch } });

/**
 * Pitch class written in the interface language (`8` → `La♭`).
 * @param {number} pc
 * @returns {string}
 */
const pcName = (pc) => localName(ROOT_NAMES[pc]);

/**
 * A chord symbol as text (`A♭Δ7/C`), for the verdicts.
 * @param {string} sym
 * @returns {string}
 */
function symbolText(sym) {
  const p = chordParts(sym);
  return p ? p.root + p.quality + p.bass : sym;
}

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
    ${segHtml('series', t('ear.series'), BASS_SERIES, s.series, (v) => (v ? String(v) : '∞'))}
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

// ---------- Series ----------

/**
 * A series in progress.
 * @typedef {Object} BassRun
 * @property {module:ear-bass~BassSettings} s
 * @property {?module:ear-bass~BassQuestion} q
 * @property {number} asked
 * @property {number} right
 * @property {number} streak
 * @property {boolean} answered The current question is answered (or revealed).
 * @property {'play'|'listen'|'idle'} phase Playing, listening, or neither.
 * @property {?module:pitch-detect~SingCheck} check The arpeggio sung.
 * @property {module:ear~EarStats} mine Results of this series, by role.
 * @property {?module:mic~Mic} mic
 * @property {'off'|'start'|'on'|'denied'} micState
 * @property {number} quietUntil The microphone is deaf until then (ms).
 * @property {number} timer Pending "next question".
 */

/** @type {?BassRun} */
let run = null;

/** Whether the mode is sung (imitate, sing). */
const sung = () => run.s.mode !== 'recognize';

/**
 * Plays, the microphone paused; then listens again.
 * @param {Array.<module:ear-bass~PianoEvent>} events
 * @param {function(): void} [after]
 */
function play(events, after = () => {}) {
  const r = run;
  r.phase = 'play';
  showMic();
  audio.playPiano(events, () => {
    if (run !== r) return;
    r.quietUntil = performance.now() + QUIET_MS;
    r.phase = r.answered ? 'idle' : 'listen';
    showMic();
    after();
  });
}

/** Next question, or the end of the series. */
function nextOne() {
  clearTimeout(run.timer);
  if (run.s.series && run.asked >= run.s.series) {
    renderEnd();
    return;
  }
  run.q = nextBassQuestion(run.s, stats(), Math.random, run.q ? run.q.role : null);
  run.check = newSingCheck(run.q.notes);
  run.answered = false;
  renderQuestion();
  playQuestion();
}

/** Plays the current question: the demo (imitate) or the chord. */
function playQuestion() {
  play(run.s.mode === 'imitate' ? demoEvents(run.q) : chordEvents(run.q));
}

/** Score in the header: right answers, and the streak from 2 on. */
const scoreText = () => `${run.right} ✓${run.streak > 1 ? ` · 🔥 ${run.streak}` : ''}`;

/**
 * Records an answer (not in imitate, which is no test).
 * @param {boolean} ok
 */
function record(ok) {
  run.answered = true;
  run.asked++;
  run.right += ok ? 1 : 0;
  run.streak = ok ? run.streak + 1 : 0;
  if (run.s.mode !== 'imitate') {
    run.mine = recordAnswer(run.mine, run.q.role, ok);
    setMeta({ earBassStats: recordAnswer(stats(), run.q.role, ok) });
  }
  const score = app.querySelector('#earScore');
  if (score) score.textContent = scoreText();
}

/**
 * HTML of a question.
 * @returns {string}
 */
function questionHtml() {
  const { s, q } = run;
  const total = s.series ? ` / ${s.series}` : '';
  const body = sung() ? sungHtml() : quizHtml();
  return `${header(t('bass.title'), t('ear.questionN', { n: run.asked + 1 }) + total, `<span class="ear-score" id="earScore">${scoreText()}</span>`)}
  <section class="opt ear-quiz bass-run">
    <p class="bass-name">${esc(t('bass.bassIs', { name: localName(q.bassName) }))}</p>
    ${body}
    <div class="ear-after">
      ${s.mode === 'sing' ? `<button type="button" class="btn primary" id="bassCheck">${esc(t('bass.check'))}</button>` : ''}
      <button type="button" class="btn" id="bassMissed" hidden>${esc(t('bass.missed'))}</button>
      <button type="button" class="btn primary" id="bassHad" hidden>${esc(t('bass.had'))}</button>
      <button type="button" class="btn primary" id="earNext"${s.mode === 'imitate' ? '' : ' hidden'}>${esc(t('ear.next'))}</button>
      ${s.series ? '' : `<button type="button" class="btn ghost" id="earStop">${esc(t('ear.finish'))}</button>`}
    </div>
  </section>`;
}

/**
 * Body of a sung question: prompt, tuner, slots, microphone state.
 * @returns {string}
 */
function sungHtml() {
  const imitate = run.s.mode === 'imitate';
  return `<p class="bass-prompt">${esc(t('bass.prompt.' + run.s.mode))}</p>
    <p class="bass-chord" id="bassChord">${imitate ? chordHtml(run.q.symbol) : ''}</p>
    <div class="bass-tuner" id="bassTuner" hidden aria-hidden="true">
      <div class="bass-scale"><span class="bass-zone"></span><span class="bass-needle" id="bassNeedle"></span></div>
      <output id="bassNote">–</output>
    </div>
    <div class="bass-slots" id="bassSlots">${slotsHtml()}</div>
    <p class="bass-mic" id="bassMic" role="status" hidden></p>
    <p class="ear-verdict" id="earVerdict" role="status" aria-live="polite"></p>
    <div class="ear-listen">
      <button type="button" class="btn" id="earReplay">&#9654; ${esc(t('ear.replay'))}</button>
      <button type="button" class="btn" id="bassBass">${esc(t('bass.bassOnly'))}</button>
    </div>`;
}

/**
 * Body of a quiz question: the question, the answers.
 * @returns {string}
 */
function quizHtml() {
  const { s, q } = run;
  const name = localName(q.bassName);
  const buttons =
    s.answer === 'chord'
      ? ROOT_NAMES.map(
          (n, pc) =>
            `<button type="button" class="ear-ans" data-ans="${pc}">${esc(n.replace('b', '♭').replace('#', '♯'))}</button>`,
        )
      : rolesOf(s).map(
          (r) =>
            `<button type="button" class="ear-ans" data-ans="${r}" aria-label="${esc(t('bass.roles.' + r))}">${esc(t('bass.labels.' + r))}</button>`,
        );
  return `<p class="bass-prompt">${esc(t(s.answer === 'chord' ? 'bass.askChord' : 'bass.askPos', { name }))}</p>
    <div class="ear-answers">${buttons.join('')}</div>
    <p class="ear-verdict" id="earVerdict" role="status" aria-live="polite"></p>
    <div class="ear-listen">
      <button type="button" class="btn primary" id="earReplay">&#9654; ${esc(t('ear.replay'))}</button>
      <button type="button" class="btn" id="bassBass">${esc(t('bass.bassOnly'))}</button>
      <button type="button" class="btn" id="bassRoot">${esc(t('bass.rootHint'))}</button>
    </div>`;
}

/**
 * The slots of the arpeggio: `?` while waiting (the name in imitate, or
 * once revealed), the name in green once sung, the wrong note in red.
 * @returns {string}
 */
function slotsHtml() {
  const show = run.s.mode === 'imitate' || run.answered;
  return run.check.slots
    .map((sl, i) => {
      const cur = i === run.check.done && !run.answered ? ' cur' : '';
      if (sl.state === 'ok') return `<span class="bass-slot ok">${esc(localName(run.q.names[i]))}</span>`;
      if (sl.state === 'ko' && !run.answered)
        return `<span class="bass-slot ko${cur}">${esc(pcName(sl.sung))}</span>`;
      return `<span class="bass-slot${cur}">${show ? esc(localName(run.q.names[i])) : '?'}</span>`;
    })
    .join('');
}

/** Shows the current question. */
function renderQuestion() {
  app.innerHTML = questionHtml();
  const on = (sel, fn) => app.querySelector(sel)?.addEventListener('click', fn);
  on('#back', backToList);
  on('#earReplay', playQuestion);
  on('#bassBass', () => play(bassEvents(run.q)));
  on('#bassRoot', () => play(rootEvents(run.q)));
  on('#bassCheck', reveal);
  on('#bassMissed', () => selfAssess(false));
  on('#bassHad', () => selfAssess(true));
  on('#earNext', next);
  on('#earStop', renderEnd);
  app
    .querySelectorAll('[data-ans]')
    .forEach((b) => b.addEventListener('click', () => answer(/** @type {HTMLElement} */ (b).dataset.ans)));
  showMic();
}

/**
 * "Next". In imitate, the question counts as right only when the microphone
 * heard the whole arpeggio; without it, it only counts as asked.
 */
function next() {
  if (run.s.mode === 'imitate' && !run.answered) {
    if (run.micState === 'on') record(false);
    else run.asked++;
  }
  nextOne();
}

/** The chord and the role of the bass, as text. */
const revealText = () =>
  `${symbolText(run.q.symbol)} · ${t('bass.reveal', { name: localName(run.q.bassName), role: t('bass.roles.' + run.q.role) })}`;

/**
 * Sing: Check. The answer is shown, the arpeggio played, then you tell if
 * you had it.
 */
function reveal() {
  if (run.answered) return;
  run.answered = true;
  run.phase = 'idle';
  showAnswer('', revealText());
  /** @type {HTMLElement} */ (app.querySelector('#bassCheck')).hidden = true;
  /** @type {HTMLElement} */ (app.querySelector('#bassMissed')).hidden = false;
  /** @type {HTMLElement} */ (app.querySelector('#bassHad')).hidden = false;
  play(arpEvents(run.q));
}

/**
 * Sing, after Check: "Missed" or "I had it".
 * @param {boolean} ok
 */
function selfAssess(ok) {
  record(ok);
  nextOne();
}

/**
 * Shows the verdict; in a sung mode, also the chord and every name in the slots.
 * @param {string} cls Class of the verdict (`ok`, `ko` or none).
 * @param {string} text
 */
function showAnswer(cls, text) {
  const v = app.querySelector('#earVerdict');
  v.className = 'ear-verdict ' + cls;
  v.textContent = text;
  const chord = app.querySelector('#bassChord');
  if (chord) chord.innerHTML = chordHtml(run.q.symbol);
  const slots = app.querySelector('#bassSlots');
  if (slots) slots.innerHTML = slotsHtml();
}

/**
 * Quiz: an answer tapped.
 * @param {string} given A role or a pitch class.
 */
function answer(given) {
  if (!run || !run.q || run.answered) return;
  const { s, q } = run;
  const ok = isRight(q, given, s.answer);
  record(ok);
  const right = s.answer === 'chord' ? String(q.rootPc) : q.role;
  app.querySelectorAll('[data-ans]').forEach((b) => {
    const v = /** @type {HTMLElement} */ (b).dataset.ans;
    if (v === right) b.classList.add('right');
    else if (v === given) b.classList.add('wrong');
  });
  showAnswer(ok ? 'ok' : 'ko', t(ok ? 'ear.right' : 'ear.wrong', { name: revealText() }));
  if (ok) run.timer = window.setTimeout(nextOne, NEXT_DELAY);
  else {
    play(arpEvents(q));
    /** @type {HTMLElement} */ (app.querySelector('#earNext')).hidden = false;
  }
}

// ---------- Microphone ----------

/** Starts the microphone, if the mode sings and it is wanted. */
function openMic() {
  if (!sung() || !run.s.mic || !micSupported()) return;
  const r = run;
  r.micState = 'start';
  startMic(onFrame)
    .then((m) => {
      if (run !== r) return m.stop();
      r.mic = m;
      r.micState = 'on';
      showMic();
    })
    .catch(() => {
      if (run !== r) return;
      r.micState = 'denied';
      showMic();
    });
}

/** Microphone state and tuner, as they are now. */
function showMic() {
  const el = /** @type {HTMLElement} */ (app.querySelector('#bassMic'));
  if (!el) return;
  const st = run.micState;
  el.hidden = st === 'off' || (run.answered && st === 'on');
  const key =
    { start: 'micStart', denied: 'micDenied' }[st] || (run.phase === 'listen' ? 'micListen' : 'micWait');
  el.textContent = t('bass.' + key);
  el.classList.toggle('live', st === 'on' && run.phase === 'listen');
  /** @type {HTMLElement} */ (app.querySelector('#bassTuner')).hidden = st !== 'on';
}

/**
 * A frame of the microphone: the tuner, then the check of the arpeggio.
 * @param {?number} midi
 * @param {number} now
 */
function onFrame(midi, now) {
  if (!run || !run.check || run.phase !== 'listen' || now < run.quietUntil) {
    tuner(null);
    return;
  }
  tuner(midi);
  const r = feedSung(run.check, midi, now);
  run.check = r.check;
  if (!r.event) return;
  const slots = app.querySelector('#bassSlots');
  if (slots) slots.innerHTML = slotsHtml();
  if (r.event === 'done') sungAll();
}

/**
 * The tuner: nearest note and a needle from −50 to +50 cents.
 * @param {?number} midi
 */
function tuner(midi) {
  const note = app.querySelector('#bassNote');
  const needle = /** @type {HTMLElement} */ (app.querySelector('#bassNeedle'));
  if (!note || !needle) return;
  if (midi == null) {
    note.textContent = '–';
    needle.hidden = true;
    return;
  }
  const n = nearestNote(midi);
  const sign = n.cents > 0 ? '+' : '';
  note.textContent = `${pcName(((n.note % 12) + 12) % 12)}  ${sign}${n.cents} c`;
  needle.hidden = false;
  needle.style.left = `${50 + n.cents}%`;
  needle.classList.toggle('in', Math.abs(n.cents) <= IN_TUNE);
}

/** Every note sung: right if no mistake; the arpeggio is played. */
function sungAll() {
  const ok = run.check.mistakes === 0;
  record(ok);
  run.phase = 'idle';
  const n = run.check.mistakes;
  const head = ok ? t('bass.sungRight') : t('bass.sungMistakes', { n });
  showAnswer(ok ? 'ok' : 'ko', `${head} · ${revealText()}`);
  ['#bassCheck', '#bassMissed', '#bassHad'].forEach((sel) => {
    const b = /** @type {HTMLElement} */ (app.querySelector(sel));
    if (b) b.hidden = true;
  });
  const nextBtn = /** @type {HTMLElement} */ (app.querySelector('#earNext'));
  nextBtn.hidden = false;
  play(arpEvents(run.q), () => {
    if (ok) run.timer = window.setTimeout(nextOne, NEXT_DELAY);
  });
}

// ---------- End ----------

/** End of a series: score, detail by role, best score. */
function renderEnd() {
  clearTimeout(run.timer);
  audio.stop();
  closeMic();
  const { s } = run;
  if (s.series && run.asked >= s.series)
    setMeta({ earBassBest: recordBest(best(), s, run.right, run.asked) });
  const rows = ROLES.filter((r) => run.mine[r])
    .map((r) => {
      const x = run.mine[r];
      return `<div class="opt-row ear-row"><span>${esc(t('bass.roles.' + r))}</span><span class="ear-rate${x.right < x.asked ? ' ko' : ''}">${x.right} / ${x.asked}</span></div>`;
    })
    .join('');
  app.innerHTML = `${header(t('bass.title'), t('ear.done'))}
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

/** Releases the microphone of the series. */
function closeMic() {
  if (run && run.mic) run.mic.stop();
  if (run) {
    run.mic = null;
    run.micState = 'off';
  }
}

/** Stops everything: sound, microphone, timers. */
function stopRun() {
  audio.stop();
  if (run) {
    clearTimeout(run.timer);
    closeMic();
  }
  run = null;
}

/** Starts a series. */
function start() {
  stopRun();
  run = {
    s: settings(),
    q: null,
    asked: 0,
    right: 0,
    streak: 0,
    answered: false,
    phase: 'idle',
    check: null,
    mine: {},
    mic: null,
    micState: 'off',
    quietUntil: 0,
    timer: 0,
  };
  openMic();
  nextOne();
}

registerScreen(
  'bassRun',
  () => {
    hideAllPalettes();
    start();
  },
  stopRun,
);
