/**
 * @module ui/ear-bass-sing
 * @description
 * Fixed bass, **sing** and **imitate** (2.32.1): series of chords over one
 * bass, sung one after the other.
 *
 * A session is one series per quality of the level
 * ({@link module:ear-bass.sessionSeries|sessionSeries}): with C and major
 * sevenths, CΔ7, A♭Δ7/C, FΔ7/C, D♭Δ7/C, in that order. The screen lists the
 * chords of the series, the one to sing marked, its symbol hidden until it
 * is sung (`?/C`): which chord it is, you work it out from the bass.
 *
 * - **Sing**: only the bass is played. Help plays the chord (the chord then
 *   counts as missed). With the microphone, each note held in tune fills its
 *   slot, a wrong note held shows in red; the whole arpeggio sung, the next
 *   chord comes. Skip shows the chord and plays its arpeggio. Without the
 *   microphone, Check shows it and plays it, then you tell if you had it.
 * - **Imitate**: each chord is played, then its arpeggio, symbols shown; you
 *   sing it back. No results are kept: it is no test.
 *
 * At the end of a series, its chords and score; "Listen to the series" plays
 * every arpeggio over the bass. Nothing plays while the microphone listens:
 * it is paused while the app plays, and a moment after.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import * as audio from '../audio.js';
import { backToList } from './nav.js';
import { header } from './drill-kit.js';
import { chordHtml } from '../chords.js';
import { recordAnswer } from '../ear.js';
import {
  sessionSeries,
  maskedSymbol,
  localName,
  chordEvents,
  arpEvents,
  demoEvents,
  bassEvents,
  seriesEvents,
} from '../ear-bass.js';
import { newSingCheck, feedSung, holdProgress, smoothPitch, nearestNote, IN_TUNE } from '../pitch-detect.js';
import { micSupported, startMic } from '../mic.js';
import { settings, keepAnswer, pcName, revealText, renderEnd } from './ear-bass-kit.js';

/** The microphone stays deaf this long after the app played (ms): the piano rings on. */
const QUIET_MS = 300;

/** After a chord is sung, time to let go of its last note (ms). */
const BETWEEN_MS = 700;

/**
 * Where a chord of the series stands.
 * @typedef {Object} ChordState
 * @property {module:pitch-detect~SingCheck} check
 * @property {boolean} helped Help was used.
 * @property {boolean} shown Its symbol and notes are shown (sung, skipped or checked).
 * @property {?boolean} ok Result, `null` until it is done.
 */

/**
 * A session in progress.
 * @typedef {Object} SingRun
 * @property {module:ear-bass~BassSettings} s
 * @property {Array.<module:ear-bass~BassSeries>} all
 * @property {number} si Series shown.
 * @property {number} ci Chord to sing (the length of the series at its end).
 * @property {Array.<ChordState>} chords Of the series shown.
 * @property {number} asked Chords done in the session.
 * @property {number} right
 * @property {module:ear~EarStats} mine Results of the session, by role.
 * @property {'play'|'listen'|'idle'} phase
 * @property {?module:mic~Mic} mic
 * @property {'off'|'start'|'on'|'denied'} micState
 * @property {module:pitch-detect~PitchHistory} history Last frames of the voice.
 * @property {number} quietUntil The microphone is deaf until then (ms).
 */

/** @type {?SingRun} */
let run = null;

const imitate = () => run.s.mode === 'imitate';
const series = () => run.all[run.si];
const current = () => series().chords[run.ci];
const atEnd = () => run.ci >= series().chords.length;
const micOn = () => run.micState === 'on';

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
    r.phase = atEnd() || r.chords[r.ci].shown ? 'idle' : 'listen';
    showMic();
    after();
  });
}

/** Starts the series `run.si`. */
function startSeries() {
  run.ci = 0;
  run.chords = series().chords.map((q) => ({
    check: newSingCheck(q.notes),
    helped: false,
    shown: false,
    ok: null,
  }));
  render();
  play(imitate() ? demoEvents(current()) : bassEvents(series()));
}

// ---------- Drawing ----------

/**
 * Status mark of a chord: done right, to sing now, to come. A chord missed
 * gets no mark.
 * @param {number} i
 * @returns {string}
 */
function markOf(i) {
  const c = run.chords[i];
  if (c.ok === true) return '<span class="bass-mark ok" aria-hidden="true">✓</span>';
  if (c.ok === false) return '<span class="bass-mark"></span>'; // no verdict: the app does not judge
  return i === run.ci
    ? '<span class="bass-mark cur" aria-hidden="true">▶</span>'
    : '<span class="bass-mark">·</span>';
}

/**
 * Symbol of a chord: shown when imitating or once done, hidden otherwise.
 * @param {number} i
 * @returns {string}
 */
function symbolOf(i) {
  const q = series().chords[i];
  if (imitate() || run.chords[i].shown) return chordHtml(q.symbol);
  return `<span class="bass-masked">${esc(maskedSymbol(q).replace('b', '♭').replace('#', '♯'))}</span>`;
}

/**
 * Slots of a chord: a note sung in green, a mistake in red, the name when
 * shown, `?` otherwise.
 * @param {number} i
 * @returns {string}
 */
function slotsOf(i) {
  const q = series().chords[i];
  const c = run.chords[i];
  const show = imitate() || c.shown;
  return c.check.slots
    .map((sl, k) => {
      const cur = i === run.ci && k === c.check.done && !c.shown ? ' cur' : '';
      if (sl.state === 'ok') return `<span class="bass-slot ok">${esc(localName(q.names[k]))}</span>`;
      if (sl.state === 'ko' && !c.shown)
        return `<span class="bass-slot ko${cur}">${esc(pcName(sl.sung))}</span>`;
      return `<span class="bass-slot${cur}">${show ? esc(localName(q.names[k])) : '?'}</span>`;
    })
    .join('');
}

/**
 * The chords of the series.
 * @returns {string}
 */
function rowsHtml() {
  return series()
    .chords.map(
      (_, i) =>
        `<div class="bass-row${i === run.ci ? ' cur' : ''}" data-row="${i}">${markOf(i)}<span class="bass-sym">${symbolOf(i)}</span><span class="bass-slots">${slotsOf(i)}</span></div>`,
    )
    .join('');
}

/**
 * Buttons under the chords, as the state asks: during a chord, at the end
 * of a series.
 * @returns {string}
 */
function buttonsHtml() {
  const b = (id, text, cls = '') =>
    `<button type="button" class="btn ${cls}" id="${id}">${esc(text)}</button>`;
  if (atEnd()) {
    const last = run.si === run.all.length - 1;
    return `<div class="ear-listen">${b('bassListen', '▶ ' + t('bass.listenSeries'))}</div>
      <div class="ear-after">${b(last ? 'earStop' : 'bassNextSeries', t(last ? 'ear.finish' : 'bass.nextSeries'), 'primary')}</div>`;
  }
  const c = run.chords[run.ci];
  if (c.shown)
    return `<div class="ear-after">${b('bassMissed', t('bass.missed'))}${b('bassHad', t('bass.had'), 'primary')}</div>`;
  if (imitate())
    return `<div class="ear-listen">${b('earReplay', '▶ ' + t('ear.replay'))}${b('bassBass', t('bass.bassOnly'))}</div>
      <div class="ear-after">${b('bassSkip', t('ear.next'), micOn() ? '' : 'primary')}</div>`;
  return `<div class="ear-listen">${b('bassBass', t('bass.bassOnly'))}${b('bassHelp', t('bass.help'))}</div>
    <div class="ear-after">${micOn() ? b('bassSkip', t('bass.skip')) : b('bassCheck', t('bass.check'), 'primary')}</div>`;
}

/** Draws the screen. */
function render() {
  const sr = series();
  const q = sr.chords[0];
  const head = t('bass.seriesN', { n: run.si + 1, total: run.all.length });
  app.innerHTML = `${header(t('bass.title'), head)}
  <section class="opt ear-quiz bass-run">
    <p class="bass-name">${esc(t('bass.bassIs', { name: localName(q.bassName) }))}</p>
    <p class="bass-prompt">${esc(t('ear.qualities.' + sr.id))} · ${esc(t('bass.prompt.' + run.s.mode))}</p>
    <div class="bass-rows" id="bassRows">${rowsHtml()}</div>
    <div class="bass-tuner" id="bassTuner" hidden aria-hidden="true">
      <div class="bass-scale"><span class="bass-zone"></span><span class="bass-needle" id="bassNeedle" hidden></span></div>
      <output id="bassNote">–</output>
    </div>
    <p class="bass-mic" id="bassMic" role="status" hidden></p>
    <p class="ear-verdict" id="earVerdict" role="status" aria-live="polite">${esc(verdictText())}</p>
    <div id="bassButtons">${buttonsHtml()}</div>
  </section>`;
  app.querySelector('#back').addEventListener('click', backToList);
  bindButtons();
  showMic();
}

/** Text under the chords: the chord just done, or the score of the series. */
function verdictText() {
  if (atEnd()) {
    const ok = run.chords.filter((c) => c.ok).length;
    return t('bass.seriesScore', { right: ok, n: run.chords.length });
  }
  const c = run.chords[run.ci];
  return c.shown ? revealText(current()) : '';
}

/** Redraws what changes as the voice is heard, and the buttons. */
function refresh() {
  app.querySelector('#bassRows').innerHTML = rowsHtml();
  const v = app.querySelector('#earVerdict');
  v.textContent = verdictText();
  app.querySelector('#bassButtons').innerHTML = buttonsHtml();
  bindButtons();
  showMic();
}

/** Wires the buttons drawn. */
function bindButtons() {
  const on = (sel, fn) => app.querySelector(sel)?.addEventListener('click', fn);
  on('#earReplay', () => play(demoEvents(current())));
  on('#bassBass', () => play(bassEvents(series())));
  on('#bassHelp', help);
  on('#bassSkip', skip);
  on('#bassCheck', check);
  on('#bassMissed', () => done(false));
  on('#bassHad', () => done(true));
  on('#bassListen', () => play(seriesEvents(series())));
  on('#bassNextSeries', () => {
    run.si++;
    startSeries();
  });
  on('#earStop', end);
}

// ---------- Chords ----------

/** Help: the chord is played, and counts as missed. */
function help() {
  run.chords[run.ci].helped = true;
  play(chordEvents(current()));
}

/**
 * Skip (with the microphone) or Next (imitate): the chord is shown, its
 * arpeggio played when singing, then the next chord.
 */
function skip() {
  const c = run.chords[run.ci];
  if (imitate()) {
    done(c.check.mistakes === 0 && c.check.done === c.check.slots.length);
    return;
  }
  c.shown = true;
  const q = current();
  done(false, false);
  play(arpEvents(q), startChord);
}

/** Check (without the microphone): the chord shown and played, then "Missed" or "I had it". */
function check() {
  run.chords[run.ci].shown = true;
  refresh();
  play(arpEvents(current()));
}

/**
 * A chord done: result recorded, then the next chord (or the end of the
 * series).
 * @param {boolean} ok
 * @param {boolean} [go=true] Start the next chord now.
 */
function done(ok, go = true) {
  const c = run.chords[run.ci];
  const q = current();
  c.ok = ok && !c.helped;
  c.shown = true;
  if (!imitate() || micOn()) {
    run.asked++;
    run.right += c.ok ? 1 : 0;
  }
  if (!imitate()) {
    run.mine = recordAnswer(run.mine, q.role, c.ok);
    keepAnswer(q.role, c.ok);
  }
  run.ci++;
  run.history = [];
  run.quietUntil = performance.now() + BETWEEN_MS;
  refresh();
  if (go) startChord();
}

/** Starts the chord to sing: imitate plays it; sing plays nothing. */
function startChord() {
  if (!run) return;
  if (atEnd()) {
    run.phase = 'idle';
    showMic();
    return;
  }
  if (imitate()) play(demoEvents(current()));
  else {
    run.phase = 'listen';
    showMic();
  }
}

// ---------- Microphone ----------

/** Starts the microphone, if wanted. */
function openMic() {
  if (!run.s.mic || !micSupported()) return;
  const r = run;
  r.micState = 'start';
  startMic(onFrame)
    .then((m) => {
      if (run !== r) return m.stop();
      r.mic = m;
      r.micState = 'on';
      refresh();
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
  if (!el || !run) return;
  const st = run.micState;
  el.hidden = st === 'off' || (st === 'on' && atEnd());
  const key =
    { start: 'micStart', denied: 'micDenied' }[st] || (run.phase === 'listen' ? 'micListen' : 'micWait');
  el.textContent = t('bass.' + key);
  el.classList.toggle('live', st === 'on' && run.phase === 'listen');
  /** @type {HTMLElement} */ (app.querySelector('#bassTuner')).hidden = st !== 'on' || atEnd();
}

/**
 * A frame of the microphone: smoothed, shown on the tuner, then checked
 * against the chord to sing.
 * @param {?number} raw
 * @param {number} now
 */
function onFrame(raw, now) {
  if (!run) return;
  if (run.phase !== 'listen' || now < run.quietUntil || atEnd() || run.chords[run.ci].shown) {
    run.history = [];
    tuner(null);
    holding(0);
    return;
  }
  const sm = smoothPitch(run.history, raw);
  run.history = sm.history;
  tuner(sm.midi);
  const c = run.chords[run.ci];
  const r = feedSung(c.check, sm.midi, now);
  c.check = r.check;
  holding(holdProgress(c.check, now));
  if (r.event === 'done') done(c.check.mistakes === 0);
  else if (r.event) app.querySelector(`[data-row="${run.ci}"] .bass-slots`).innerHTML = slotsOf(run.ci);
}

/**
 * Progress of the note held in tune: the outline of the tuner turns green
 * from the middle out to both ends, full when the note is validated.
 * @param {number} p 0 to 1.
 */
function holding(p) {
  const scale = /** @type {HTMLElement} */ (app.querySelector('.bass-scale'));
  if (scale) scale.style.setProperty('--hold', p.toFixed(3));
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
  note.textContent = `${pcName(((n.note % 12) + 12) % 12)}  ${n.cents > 0 ? '+' : ''}${n.cents} c`;
  needle.hidden = false;
  needle.style.left = `${50 + n.cents}%`;
  needle.classList.toggle('in', Math.abs(n.cents) <= IN_TUNE);
}

// ---------- Session ----------

/** End of the session. */
function end() {
  const r = run;
  const full = r.si === r.all.length - 1 && atEnd();
  stopSing();
  renderEnd({ ...r, full }, startSing);
}

/** Starts a session with the settings kept. */
export function startSing() {
  stopSing();
  const s = settings();
  run = {
    s,
    all: sessionSeries(s, Math.random),
    si: 0,
    ci: 0,
    chords: [],
    asked: 0,
    right: 0,
    mine: {},
    phase: 'idle',
    mic: null,
    micState: 'off',
    history: [],
    quietUntil: 0,
  };
  openMic();
  startSeries();
}

/** Stops the session: sound and microphone. */
export function stopSing() {
  audio.stop();
  if (run && run.mic) run.mic.stop();
  run = null;
}
