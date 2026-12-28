/**
 * @module ui/transcription/table
 * @description
 * **Editing table of a transcription** (2.48), a child screen of its note, laid out like a video editor on
 * a phone: the recording and its buttons on top, the {@link module:ui/transcription/timeline|timeline}, the
 * settings of what is selected, and at the bottom a row of tools that changes with it.
 *
 * Marking a passage takes two taps while listening: Start, then End. It loops at once.
 *
 * Without its file (note received, backup restored) everything can still be read and changed.
 */

import { esc, clamp } from '../../util.js';
import { t } from '../../i18n.js';
import { app, state } from '../state.js';
import { registerScreen, backToList } from '../nav.js';
import { hideAllPalettes } from '../blocks.js';
import { newStaffBlock } from '../../model.js';
import { labelRegion, RATE_MAX, RATE_MIN } from '../../transcription.js';
import {
  CROSS,
  LOOP,
  PENCIL,
  PLAY,
  TUNE,
  PAUSE,
  BACK,
  TRASH,
  COMMENT,
  MARK_IN,
  MARK_OUT,
  LIST,
  SOUND,
} from '../icons.js';
import { openSheet } from '../practice/shared.js';
import * as deck from './deck.js';
import { chooseSource, nameOf, regionName, regionRow, sourceText, stripHtml, timeText } from './shared.js';
import { bindTimeline, paintTimeline, timelineHtml } from './timeline.js';
import { takeAll } from './open.js';

/** Speeds one tap away (%). */
const RATES = [50, 60, 70, 80, 90, 100];
/** Step of the ends of a passage (ms). */
const NUDGE = 100;

const { D } = deck;

/** The file just chosen when it is not the one expected: to be confirmed. */
let other = null;

const percent = (rate) => Math.round(rate * 100);

// ---------- Drawing ----------

/** What stands above the buttons: the recording, or why it cannot be heard. */
function sourceHtml(b) {
  const why = { none: 'noSource', missing: 'missing', broken: 'broken', video: 'videoLater' }[D.status];
  if (!why)
    return `<div class="tr-cover">${SOUND}<span><b>${esc(nameOf(b))}</b><small>${esc(sourceText(b))}</small></span></div>`;
  const texts = {
    noSource: [t('trans.noSource'), t('trans.noSourceHint')],
    missing: [t('trans.missing'), t('trans.missingHint', { name: b.src?.name || t('trans.kind') })],
    broken: [t('trans.broken'), t('trans.brokenHint')],
    videoLater: [t('trans.videoLater'), t('trans.videoLaterHint')],
  }[why];
  const [title, hint] = other ? [t('trans.notSame'), t('trans.otherHint', { name: other.name })] : texts;
  const buttons = other
    ? `<button type="button" class="btn primary" data-a="useOther">${esc(t('trans.useOther'))}</button><button type="button" class="btn" data-a="file">${esc(t('trans.chooseAgain'))}</button>`
    : `<button type="button" class="btn primary" data-a="file">${esc(t('trans.choose'))}</button>`;
  return `<div class="tr-fail"><b>${esc(title)}</b><p>${esc(hint)}</p><div>${buttons}</div></div>`;
}

/** Position, back, play, loop, speed. */
function transportHtml(b) {
  const off = deck.canPlay() || D.status === 'loading' ? '' : ' disabled';
  const loop = b.loopId || deck.selected() || deck.regionHere();
  return `<div class="tr-transport">
    <div><span class="tr-time"><b data-now></b><small data-total></small></span><button type="button" class="tr-ib" data-a="back" aria-label="${esc(t('trans.back'))}"${off}>${BACK}</button></div>
    <button type="button" class="tr-play" data-a="play"${off}></button>
    <div><button type="button" class="tr-chip" data-a="loop" aria-pressed="${!!b.loopId}" aria-label="${esc(t('trans.loop'))}"${loop ? '' : ' disabled'}>${LOOP}</button><button type="button" class="tr-chip" data-a="speed" aria-label="${esc(t('trans.speed'))}">${esc(t('trans.percent', { n: percent(b.rate || 1) }))}</button></div>
  </div>`;
}

/** One end of the passage, with its two steps. */
const edgeHtml = (edge, label, ms) =>
  `<div class="tr-edge"><button type="button" data-a="less" data-edge="${edge}" aria-label="${esc(t('trans.earlier', { edge: label }))}">−</button><span><small>${esc(label)}</small><b data-edge-time="${edge}">${esc(timeText(ms))}</b></span><button type="button" data-a="later" data-edge="${edge}" aria-label="${esc(t('trans.later', { edge: label }))}">+</button></div>`;

/** Speeds, one tap away. */
const ratesHtml = (b) =>
  `<h2>${esc(t('trans.speed'))}</h2><div class="tr-rates">${RATES.map((r) => `<button type="button" class="tr-chip" data-a="rate" data-rate="${r}" aria-pressed="${r === percent(b.rate || 1)}">${r}</button>`).join('')}</div>`;

/** Settings of what is selected. */
function panelHtml(b) {
  const g = deck.selected();
  if (g)
    return `<h2>${esc(regionName(b, g))}</h2><div class="tr-edges">${edgeHtml('a', t('trans.start'), g.a)}${edgeHtml('b', t('trans.end'), g.b)}</div>${g.text ? `<p class="tr-text">${esc(g.text)}</p>` : ''}${ratesHtml(b)}`;
  const [title, hint] =
    D.from !== null
      ? [t('trans.started', { time: timeText(D.from) }), t('trans.startedHint')]
      : b.regions.length
        ? [t('trans.count', { n: b.regions.length }), t('trans.countHint')]
        : [t('trans.none'), t('trans.noneHint')];
  return `<h2>${esc(title)}</h2><p class="tr-text">${esc(hint)}</p>${ratesHtml(b)}`;
}

/** Tools of the bottom: those of the passage selected, or those of the recording. */
function toolsHtml(b) {
  const g = deck.selected();
  const tool = (a, icon, label, more = '') =>
    `<button type="button" data-a="${a}"${more}>${icon}<span>${esc(label)}</span></button>`;
  const looped = !!g && b.loopId === g.id;
  const off = (yes) => (yes ? ' disabled' : '');
  const list = g
    ? [
        tool('loop', LOOP, t('trans.loop'), ` aria-pressed="${looped}"${off(!deck.canPlay())}`),
        tool('label', COMMENT, t('trans.annotate')),
        tool('write', PENCIL, t('trans.write')),
        tool('delete', TRASH, t('common.delete')),
        tool('close', CROSS, t('common.close')),
      ]
    : [
        tool('start', MARK_IN, t('trans.start')),
        tool('end', MARK_OUT, t('trans.end'), off(D.from === null)),
        tool('list', LIST, t('trans.passages'), off(!b.regions.length)),
        tool('speed', TUNE, t('trans.speed')),
        tool('write', PENCIL, t('trans.write')),
      ];
  return `<nav class="tr-tools${D.from !== null ? ' marking' : ''}" aria-label="${esc(t('trans.tools'))}">${list.join('')}</nav>`;
}

/**
 * Editing table.
 * @returns {boolean|void} `false` if the note or the block no longer exists.
 */
function renderTable() {
  const b = deck.current();
  if (!b || state.view.id !== D.noteId) return false;
  hideAllPalettes();
  if (D.status !== 'missing' && D.status !== 'none' && D.status !== 'broken') other = null;
  app.innerHTML = `<div class="tr-table">
    <header class="tr-hd"><button type="button" class="btn ghost" data-a="leave">&#8249; ${esc(t('trans.note'))}</button><h1>${esc(nameOf(b))}</h1><button type="button" class="tr-ib" data-a="undo" aria-label="${esc(t('common.undo'))}"${D.edits ? '' : ' disabled'}>&#8630;</button></header>
    ${sourceHtml(b)}${transportHtml(b)}${timelineHtml()}${stripHtml(b, deck.length(), D.sel, deck.position())}
    <div class="tr-panel">${panelHtml(b)}</div>${toolsHtml(b)}</div>`;
  const root = /** @type {HTMLElement} */ (app.querySelector('.tr-table'));
  root.addEventListener('click', onClick);
  bindTimeline(root);
  bindStrip(root.querySelector('[data-strip]'));
  paint();
  if (takeAll()) setTimeout(showAll);
}

/** The playing state last shown by the button. */
let shown = null;

/** What moves with the sound: time, line of now, play button. */
function paint() {
  const root = app.querySelector('.tr-table');
  if (!root) return;
  const at = deck.position();
  root.querySelector('[data-now]').textContent = timeText(at);
  root.querySelector('[data-total]').textContent = t('trans.of', { time: timeText(deck.length()) });
  /** @type {HTMLElement} */ (root.querySelector('[data-at]')).style.left =
    `${clamp(at / deck.length(), 0, 1) * 100}%`;
  const g = deck.selected();
  if (g)
    root.querySelectorAll('[data-edge-time]').forEach((el) => {
      el.textContent = timeText(g[/** @type {HTMLElement} */ (el).dataset.edgeTime]);
    });
  const btn = /** @type {HTMLElement} */ (root.querySelector('.tr-play'));
  const on = deck.isPlaying() || D.scrub !== null;
  if (shown !== on || !btn.firstChild) {
    btn.innerHTML = on ? PAUSE : PLAY;
    btn.setAttribute('aria-label', on ? t('trans.pause') : t('trans.play'));
    shown = on;
  }
  paintTimeline();
}

let frame = 0;
/** Repaints at each frame while the sound plays. */
function run() {
  cancelAnimationFrame(frame);
  if (state.view.name !== 'transcription') return;
  paint();
  if (deck.isPlaying()) frame = requestAnimationFrame(run);
}

deck.onDeck((what) => {
  if (state.view.name !== 'transcription') return;
  if (what === 'change') renderTable();
  run();
});

/**
 * The strip of the whole recording: a tap or a slide goes there.
 * @param {HTMLElement} el
 */
function bindStrip(el) {
  const go = (e) => {
    const r = el.firstElementChild.getBoundingClientRect();
    deck.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * deck.length());
  };
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    go(e);
  });
  el.addEventListener('pointermove', (e) => {
    if (el.isConnected && el.hasPointerCapture(e.pointerId)) go(e);
  });
}

// ---------- Actions ----------

/** Names or comments the passage selected. */
function openLabel() {
  const g = deck.selected();
  if (!g) return;
  const sheet = openSheet(
    t('trans.annotate'),
    `<form class="tr-form"><label for="trName">${esc(t('trans.name'))}</label><input type="text" id="trName" maxlength="80" autocomplete="off" placeholder="${esc(regionName(deck.current(), { ...g, name: '' }))}"><label for="trText">${esc(t('trans.comment'))}</label><textarea id="trText" rows="3"></textarea><button type="submit" class="btn primary">${esc(t('common.save'))}</button></form>`,
    () => {},
  );
  const name = /** @type {HTMLInputElement} */ (sheet.el.querySelector('#trName'));
  const text = /** @type {HTMLTextAreaElement} */ (sheet.el.querySelector('#trText'));
  name.value = g.name || '';
  text.value = g.text || '';
  sheet.el.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const patch = { name: name.value, text: text.value };
    sheet.close();
    if (patch.name !== (g.name || '') || patch.text !== (g.text || ''))
      deck.edit((b) => labelRegion(b, g.id, patch));
  });
  name.focus();
}

/** Every passage: a tap plays it in a loop. */
function showAll() {
  const b = deck.current();
  if (!b || !b.regions.length || state.view.name !== 'transcription') return;
  const sheet = openSheet(
    t('trans.count', { n: b.regions.length }),
    `<div class="tr-rows">${b.regions.map((g) => regionRow(b, g, g.id === b.loopId)).join('')}</div>`,
    (_, d) => {
      if (d.a !== 'passage') return;
      deck.playRegion(d.id);
      sheet.close();
    },
  );
}

/** Speed by steps of 5 %, from the slowest to the fastest. */
function openSpeed() {
  const range = `min="${percent(RATE_MIN)}" max="${percent(RATE_MAX)}" step="5"`;
  const now = () => percent(deck.current()?.rate || 1);
  const sheet = openSheet(
    t('trans.speed'),
    `<div class="tr-speed"><button type="button" class="tr-chip" data-a="slower" aria-label="${esc(t('trans.slower'))}">−</button><output></output><button type="button" class="tr-chip" data-a="faster" aria-label="${esc(t('trans.faster'))}">+</button></div><input type="range" ${range} aria-label="${esc(t('trans.speed'))}"><p class="tr-text">${esc(t('trans.speedHint'))}</p>`,
    (_, d) => {
      const by = { slower: -5, faster: 5 }[d.a];
      if (by) set(now() + by);
    },
  );
  const slider = /** @type {HTMLInputElement} */ (sheet.el.querySelector('input'));
  const show = () => {
    slider.value = String(now());
    sheet.el.querySelector('output').textContent = t('trans.percent', { n: now() });
  };
  const set = (pc) => {
    deck.changeRate(pc / 100);
    show();
  };
  slider.addEventListener('input', () => set(Number(slider.value)));
  show();
}

/** A file for the block: the one expected is taken at once, another one has to be confirmed. */
function pickFile() {
  chooseSource(t('trans.choose'), (src) => {
    const b = deck.current();
    if (!b) return;
    if (b.src && b.src.kind === 'audio' && b.src.file !== src.file) {
      other = src;
      deck.tellChange();
    } else useFile(src);
  });
}

/** Gives its recording to the block. */
function useFile(src) {
  other = null;
  if (deck.current()?.src?.file !== src.file)
    deck.edit((b) => {
      b.src = src;
    });
  deck.loadSource();
}

/**
 * Goes back to the note to write what is heard: the recording stays above it, and the next staff is
 * opened (a new one if there is none).
 */
function write() {
  const n = deck.noteOfDeck();
  const i = n.blocks.indexOf(deck.current());
  let staff = n.blocks.slice(i + 1).find((x) => x.type === 'staff');
  if (!staff) {
    deck.edit(() => n.blocks.splice(i + 1, 0, newStaffBlock(false)));
    staff = n.blocks[i + 1];
  }
  D.docked = true;
  D.edits = 0; // what follows is written in the note: undo here must not reach it
  D.write = staff.id;
  backToList();
}

/** Actions of the buttons, by `data-a`. */
const ACTIONS = {
  leave: () => backToList(),
  undo: () => deck.undo(),
  play: () => deck.toggle(),
  back: () => deck.back(),
  loop: () => {
    const b = deck.current();
    const g = deck.selected();
    const on = b.loopId && (!g || b.loopId === g.id);
    deck.loopOn(on ? null : (g || deck.regionHere())?.id);
  },
  speed: openSpeed,
  rate: (d) => deck.changeRate(Number(d.rate) / 100),
  less: (d) => deck.nudgeEdge(d.edge, -NUDGE),
  later: (d) => deck.nudgeEdge(d.edge, NUDGE),
  start: () => deck.markStart(),
  end: () => deck.markEnd(),
  list: showAll,
  label: openLabel,
  write,
  delete: () => deck.deleteRegion(D.sel),
  close: () => deck.select(null),
  file: pickFile,
  useOther: () => useFile(other),
};

/** @param {MouseEvent} e */
function onClick(e) {
  const btn = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-a]'));
  if (btn) ACTIONS[btn.dataset.a](btn.dataset);
}

// Computer keyboard: space plays, like in the staves.
document.addEventListener('keydown', (e) => {
  if (state.view.name !== 'transcription' || e.defaultPrevented || document.querySelector('.psheet')) return;
  if (e.key !== ' ' || /** @type {HTMLElement} */ (e.target).closest('button, input, textarea, select'))
    return;
  e.preventDefault();
  if (deck.canPlay()) deck.toggle();
});

registerScreen('transcription', renderTable);
