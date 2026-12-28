/**
 * @module ui/transcription/table
 * @description
 * **Editing table of a transcription** (2.48), a child screen of its note, laid out like a video editor on
 * a phone: play and speed on top, the {@link module:ui/transcription/timeline|timeline}, then the card of
 * the passage selected.
 *
 * Revised in 2.49 after a trial on a phone:
 *
 * - One large button marks a passage: a tap starts it, a tap at the same place ends it, and it loops.
 * - The bar at the bottom never changes places. In 2.48, "Delete" took the place of "Speed" as soon as a
 *   passage was made. It is now in the menu of the passage, and a message offers to undo it.
 *
 * Without its file (note received, backup restored) everything can still be read and changed.
 */

import { esc, clamp } from '../../util.js';
import { t, locale } from '../../i18n.js';
import { app, state } from '../state.js';
import { registerScreen, backToList } from '../nav.js';
import { hideAllPalettes } from '../blocks.js';
import { newStaffBlock } from '../../model.js';
import { labelRegion, RATE_MAX, RATE_MIN } from '../../transcription.js';
import {
  BACK,
  COMMENT,
  CROSS,
  DOTS,
  LIST,
  LOOP,
  MARK,
  MARK_OUT,
  PAUSE,
  PENCIL,
  PLAY,
  TRASH,
} from '../icons.js';
import { openSheet } from '../practice/shared.js';
import * as deck from './deck.js';
import { chooseSource, nameOf, regionName, regionRow, stripHtml, timeText } from './shared.js';
import { bindTimeline, drawTimeline, paintTimeline, timelineHtml } from './timeline.js';
import { takeAll } from './open.js';
import { placeVideo, slotHtml } from './screen.js';

/** Speeds one tap away (%). */
const RATES = [50, 60, 70, 80, 90, 100];
/** Step of the speed (%). */
const RATE_STEP = 5;
/** Step of the ends of a passage (ms). */
const NUDGE = 100;

const { D } = deck;

/** Time left to take back a deletion from its message (ms). The arrow of the header stays. */
const SNACK = 8000;

/** Is the menu of the passage open? */
let menu = false;

/**
 * The passage just deleted, while its message is shown.
 * @type {?{id: string, block: string, name: string, edits: number, timer: *}}
 */
let gone = null;

/** The file just chosen when it is not the one expected: to be confirmed. */
let other = null;

const percent = (rate) => Math.round(rate * 100);

// ---------- Drawing ----------

/** Terms and privacy pages that YouTube asks to show before its player is used. */
const TERMS = 'https://www.youtube.com/t/terms';
const PRIVACY = 'https://policies.google.com/privacy';

/** A link that opens outside of the app. */
const linkOut = (url, label, cls = '') =>
  `<a${cls ? ` class="${esc(cls)}"` : ''} href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;

/** In the place of the video: what is asked before the first one, or why it cannot be seen. */
function videoHtml(b) {
  const btn = (a, label, main = false) =>
    `<button type="button" class="btn${main ? ' primary' : ''}" data-a="${esc(a)}">${esc(label)}</button>`;
  const change = btn('file', t('trans.change'));
  const watch = linkOut(`https://www.youtube.com/watch?v=${b.src?.vid}`, t('trans.watch'), 'btn');
  const box = (title, hint, buttons) =>
    `<div class="tr-fail"><b>${esc(title)}</b><p>${esc(hint)}</p><div>${buttons}</div></div>`;
  switch (D.status) {
    case 'consent':
      return `<div class="tr-fail"><b>${esc(t('trans.consent'))}</b><p>${esc(t('trans.consentSees'))}</p><p>${esc(t('trans.consentKeeps'))}</p><p>${linkOut(TERMS, t('trans.terms'))} ${linkOut(PRIVACY, t('trans.privacy'))}</p><div>${btn('accept', t('trans.accept'), true)}${change}</div><small>${esc(t('trans.consentOnce'))}</small></div>`;
    case 'offline':
      return box(t('trans.offline'), t('trans.offlineHint'), btn('retry', t('trans.retry'), true));
    case 'refused':
      return box(t('trans.refused'), t('trans.refusedHint'), watch + change);
    case 'silent':
      return box(t('trans.silent'), t('trans.silentHint'), btn('retry', t('trans.retry'), true) + watch);
    default:
      return '';
  }
}

/** Why the recording cannot be heard, if so. */
function sourceHtml(b) {
  const why = { none: 'noSource', missing: 'missing', broken: 'broken' }[D.status];
  if (!why) return videoHtml(b);
  const texts = {
    noSource: [t('trans.noSource'), t('trans.noSourceHint')],
    missing: [t('trans.missing'), t('trans.missingHint', { name: b.src?.name || t('trans.kind') })],
    broken: [t('trans.broken'), t('trans.brokenHint')],
  }[why];
  const [title, hint] = other ? [t('trans.notSame'), t('trans.otherHint', { name: other.name })] : texts;
  const buttons = other
    ? `<button type="button" class="btn primary" data-a="useOther">${esc(t('trans.useOther'))}</button><button type="button" class="btn" data-a="file">${esc(t('trans.chooseAgain'))}</button>`
    : `<button type="button" class="btn primary" data-a="file">${esc(t('trans.choose'))}</button>`;
  return `<div class="tr-fail"><b>${esc(title)}</b><p>${esc(hint)}</p><div>${buttons}</div></div>`;
}

/** Position, back, play, speed. */
function transportHtml(b) {
  const off = deck.canPlay() || D.status === 'loading' ? '' : ' disabled';
  const rate = percent(b.rate || 1);
  const level = (100 * (rate - percent(RATE_MIN))) / (percent(RATE_MAX) - percent(RATE_MIN));
  return `<div class="tr-transport">
    <span class="tr-time"><b data-now></b><small data-total></small></span><button type="button" class="tr-ib" data-a="back" aria-label="${esc(t('trans.back'))}"${off}>${BACK}</button><button type="button" class="tr-play" data-a="play"${off}></button>
    <div class="tr-rate"><button type="button" data-a="slower" aria-label="${esc(t('trans.slower'))}"${rate <= percent(RATE_MIN) ? ' disabled' : ''}>−</button><button type="button" data-a="speed"><b>${esc(t('trans.percent', { n: rate }))}</b><small>${esc(t('trans.speed'))}</small></button><button type="button" data-a="faster" aria-label="${esc(t('trans.faster'))}"${rate >= percent(RATE_MAX) ? ' disabled' : ''}>+</button><i style="width:${level.toFixed(1)}%"></i><output aria-hidden="true"></output></div>
  </div>`;
}

/** One end of the passage, with its two steps. */
const edgeHtml = (edge, label, ms) =>
  `<div class="tr-edge"><button type="button" data-a="less" data-edge="${edge}" aria-label="${esc(t('trans.earlier', { edge: label }))}">−</button><span><small>${esc(label)}</small><b data-edge-time="${edge}">${esc(timeText(ms))}</b></span><button type="button" data-a="later" data-edge="${edge}" aria-label="${esc(t('trans.later', { edge: label }))}">+</button></div>`;

/** The passage selected: name, loop, menu, ends, comment. */
function cardHtml(b, g) {
  const list = menu
    ? `<div class="tr-menu" role="menu"><button type="button" role="menuitem" data-a="rename">${PENCIL}${esc(t('trans.rename'))}</button><button type="button" role="menuitem" class="bad" data-a="delete">${TRASH}${esc(t('trans.remove'))}</button></div>`
    : '';
  return `<section class="tr-card"><div class="tr-cardhd"><h2>${esc(regionName(b, g))}</h2><button type="button" class="tr-chip" data-a="loop" aria-pressed="${b.loopId === g.id}"${deck.canPlay() ? '' : ' disabled'}>${LOOP}${esc(t('trans.loop'))}</button><button type="button" class="tr-ib" data-a="menu" aria-haspopup="menu" aria-expanded="${menu}" aria-label="${esc(t('trans.actions'))}">${DOTS}</button></div>
    <div class="tr-edges">${edgeHtml('a', t('trans.start'), g.a)}${edgeHtml('b', t('trans.end'), g.b)}</div>
    <button type="button" class="tr-note" data-a="comment">${COMMENT}<span>${esc(g.text || t('trans.addComment'))}</span></button>${list}</section>`;
}

/** Card of the passage selected, or what can be done. */
function panelHtml(b) {
  const g = deck.selected();
  if (g) return cardHtml(b, g);
  const [title, hint] =
    D.from !== null
      ? [t('trans.started', { time: timeText(D.from) }), t('trans.startedHint')]
      : b.regions.length
        ? [t('trans.count', { n: b.regions.length }), t('trans.countHint')]
        : [t('trans.none'), t('trans.noneHint')];
  return `<div class="tr-hint"><h2>${esc(title)}</h2><p>${esc(hint)}</p></div>`;
}

/** Bar of the bottom: three places that never change. */
function barHtml(b) {
  const side = (a, icon, label, off) =>
    `<button type="button" class="tr-side" data-a="${a}"${off ? ' disabled' : ''}>${icon}<span>${esc(label)}</span></button>`;
  const marking = D.from !== null;
  const mark = marking
    ? `<button type="button" class="tr-mark on" data-a="end">${MARK_OUT}<span>${esc(t('trans.endHere'))}<small data-long></small></span></button>`
    : `<button type="button" class="tr-mark" data-a="start">${MARK}<span>${esc(t('trans.mark'))}</span></button>`;
  const left = marking
    ? side('drop', CROSS, t('trans.drop'), false)
    : side('list', LIST, t('trans.passages'), !b.regions.length);
  return `<nav class="tr-tools" aria-label="${esc(t('trans.tools'))}">${left}${mark}${side('write', PENCIL, t('trans.write'), marking)}</nav>`;
}

/** Message after a deletion, with the way back. */
const snackHtml = () =>
  gone
    ? `<div class="tr-snack" role="status"><span>${esc(t('trans.removed', { name: gone.name }))}</span><button type="button" data-a="restore">${esc(t('common.undo'))}</button></div>`
    : '';

/**
 * Editing table.
 * @returns {boolean|void} `false` if the note or the block no longer exists.
 */
function renderTable() {
  const b = deck.current();
  if (!b || state.view.id !== D.noteId) return false;
  hideAllPalettes();
  if (!deck.selected()) menu = false;
  if (gone && (gone.edits !== D.edits || gone.block !== D.blockId)) forgetGone();
  const focus = focusKey();
  if (D.status !== 'missing' && D.status !== 'none' && D.status !== 'broken') other = null;
  app.innerHTML = `<div class="tr-table">
    <header class="tr-hd"><button type="button" class="btn ghost" data-a="leave">&#8249; ${esc(t('trans.note'))}</button><h1>${esc(nameOf(b, deck.videoTitle()))}</h1><button type="button" class="tr-ib" data-a="undo" aria-label="${esc(t('common.undo'))}"${D.edits ? '' : ' disabled'}>&#8630;</button></header>
    ${slotHtml()}${sourceHtml(b)}${transportHtml(b)}${timelineHtml()}${stripHtml(b, deck.length(), D.sel, deck.position(), deck.peaks())}
    <div class="tr-panel">${panelHtml(b)}</div>${snackHtml()}${barHtml(b)}</div>`;
  const root = /** @type {HTMLElement} */ (app.querySelector('.tr-table'));
  root.addEventListener('click', onClick);
  placeVideo();
  bindTimeline(root);
  bindRate(root.querySelector('.tr-rate'));
  bindStrip(root.querySelector('[data-strip]'));
  paint();
  if (focus) /** @type {?HTMLElement} */ (root.querySelector(focus))?.focus({ preventScroll: true });
  if (takeAll()) setTimeout(showAll);
}

/** Selector of the button that has the focus, to give it back once the table is drawn again. */
function focusKey() {
  const el = /** @type {HTMLElement} */ (document.activeElement);
  if (!el || !el.closest('.tr-table') || !el.dataset.a) return '';
  const edge = el.dataset.edge ? `[data-edge="${CSS.escape(el.dataset.edge)}"]` : '';
  return `[data-a="${CSS.escape(el.dataset.a)}"]${edge}`;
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
  const long = root.querySelector('[data-long]');
  if (long && D.from !== null)
    long.textContent = t('trans.seconds', {
      n: (Math.abs(at - D.from) / 1000).toLocaleString(locale(), {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    });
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
  if (what === 'wave') showWave();
  run();
});

/** The waveform has just been worked out: only what shows it is drawn, a finger may be on the timeline. */
function showWave() {
  const old = app.querySelector('.tr-table [data-strip]');
  const b = deck.current();
  if (!old || !b) return;
  old.insertAdjacentHTML('afterend', stripHtml(b, deck.length(), D.sel, deck.position(), deck.peaks()));
  bindStrip(/** @type {HTMLElement} */ (old.nextElementSibling));
  old.remove();
  drawTimeline();
}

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

/**
 * Names or comments the passage selected.
 * @param {'name'|'text'} field The one to write first.
 */
function openLabel(field) {
  const g = deck.selected();
  if (!g) return;
  const sheet = openSheet(
    t('trans.annotate'),
    `<form class="tr-form"><label for="trName">${esc(t('trans.name'))}</label><input type="text" id="trName" maxlength="80" autocomplete="off" placeholder="${esc(t('trans.passageN', { n: deck.current().regions.indexOf(g) + 1 }))}"><label for="trText">${esc(t('trans.comment'))}</label><textarea id="trText" rows="3"></textarea><button type="submit" class="btn primary">${esc(t('common.save'))}</button></form>`,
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
  (field === 'name' ? name : text).focus();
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

/** Deletes the passage selected, and offers to take it back for a while. */
function remove() {
  const g = deck.selected();
  const name = regionName(deck.current(), g);
  forgetGone();
  deck.deleteRegion(g.id);
  gone = { id: g.id, block: D.blockId, name, edits: D.edits, timer: null };
  gone.timer = setTimeout(() => {
    gone = null;
    app.querySelector('.tr-snack')?.remove();
  }, SNACK);
  renderTable();
}

/** The message about the deletion is over. */
function forgetGone() {
  if (gone) clearTimeout(gone.timer);
  gone = null;
}

/** Brings back the passage just deleted, selected. */
function restore() {
  const { id } = gone;
  forgetGone();
  deck.undo();
  deck.select(id);
}

/** Way of the finger for one step of speed (px), and before a tap becomes a slide. */
const RATE_PX = 10;
const RATE_SLIDE = 8;

/**
 * Slides the speed: to the right faster, to the left slower, one step each {@link RATE_PX}. The value is
 * shown large under the control, where the finger does not hide it. The table is only drawn again once
 * the finger is up: until then the control must stay in the page.
 * @param {HTMLElement} el
 */
function bindRate(el) {
  let from = null;
  let slid = false;
  const show = () => {
    const now = percent(deck.current().rate || 1);
    const text = t('trans.percent', { n: now });
    el.querySelector('b').textContent = text;
    el.querySelector('output').textContent = text;
    el.querySelector('i').style.width =
      `${(100 * (now - percent(RATE_MIN))) / (percent(RATE_MAX) - percent(RATE_MIN))}%`;
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    from = { at: e.clientX, rate: percent(deck.current().rate || 1) };
    slid = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (!from) return;
    const way = e.clientX - from.at;
    if (!slid && Math.abs(way) < RATE_SLIDE) return;
    if (!slid) {
      slid = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add('sliding');
    }
    const next = clamp(
      from.rate + Math.round(way / RATE_PX) * RATE_STEP,
      percent(RATE_MIN),
      percent(RATE_MAX),
    );
    if (next !== percent(deck.current().rate || 1)) deck.changeRate(next / 100, true);
    show();
  });
  const end = () => {
    if (!from) return;
    from = null;
    // After the click that a mouse sends at the end of a slide: it must not press a button.
    if (slid) setTimeout(() => deck.tellChange());
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  el.addEventListener('click', (e) => slid && e.stopPropagation(), true);
}

/** Every speed: usual ones, and a slider from the slowest to the fastest. */
function openSpeed() {
  const range = `min="${percent(RATE_MIN)}" max="${percent(RATE_MAX)}" step="${RATE_STEP}"`;
  const now = () => percent(deck.current()?.rate || 1);
  const sheet = openSheet(
    t('trans.speed'),
    `<div class="tr-rates">${RATES.map((r) => `<button type="button" class="tr-chip" data-a="rate" data-rate="${r}">${r}</button>`).join('')}</div><input type="range" ${range} aria-label="${esc(t('trans.speed'))}"><output class="tr-speed"></output><p class="tr-text">${esc(t('trans.speedHint'))}</p>`,
    (_, d) => {
      if (d.a === 'rate') set(Number(d.rate));
    },
  );
  const slider = /** @type {HTMLInputElement} */ (sheet.el.querySelector('input'));
  const show = () => {
    slider.value = String(now());
    sheet.el.querySelector('output').textContent = t('trans.percent', { n: now() });
    sheet.el
      .querySelectorAll('[data-rate]')
      .forEach((el) =>
        el.setAttribute(
          'aria-pressed',
          String(Number(/** @type {HTMLElement} */ (el).dataset.rate) === now()),
        ),
      );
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
  chooseSource(t('trans.chooseSource'), (src, at) => {
    const b = deck.current();
    if (!b) return;
    if (b.src?.kind === 'audio' && src.kind === 'audio' && b.src.file !== src.file) {
      other = src;
      deck.tellChange();
    } else useFile(src, at);
  });
}

/** Gives its recording to the block, with the place of the link (ms). */
function useFile(src, at = 0) {
  other = null;
  const old = deck.current()?.src;
  if (old?.file !== src.file || old?.vid !== src.vid)
    deck.edit((b) => {
      b.src = src;
    });
  deck.loadSource();
  if (at) deck.seek(at);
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

/** One step of speed. */
const changeRate = (by) => deck.changeRate((percent(deck.current().rate || 1) + by) / 100);

/** Actions of the buttons, by `data-a`. */
const ACTIONS = {
  leave: () => backToList(),
  undo: () => deck.undo(),
  play: () => deck.toggle(),
  back: () => deck.back(),
  loop: () => deck.loopOn(deck.current().loopId === D.sel ? null : D.sel),
  speed: openSpeed,
  slower: () => changeRate(-RATE_STEP),
  faster: () => changeRate(RATE_STEP),
  less: (d) => deck.nudgeEdge(d.edge, -NUDGE),
  later: (d) => deck.nudgeEdge(d.edge, NUDGE),
  start: () => deck.markStart(),
  end: () => deck.markEnd(),
  list: showAll,
  drop: () => deck.markCancel(),
  menu: () => {
    menu = !menu;
    renderTable();
  },
  rename: () => openLabel('name'),
  comment: () => openLabel('text'),
  delete: remove,
  restore,
  write,
  file: pickFile,
  accept: () => deck.acceptYoutube(),
  retry: () => deck.retry(),
  useOther: () => useFile(other),
};

/** @param {MouseEvent} e */
function onClick(e) {
  const btn = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-a]'));
  // Any tap closes the menu.
  if (menu && btn?.dataset.a !== 'menu') {
    menu = false;
    app.querySelector('.tr-menu')?.remove();
    app.querySelector('[data-a=menu]')?.setAttribute('aria-expanded', 'false');
  }
  if (btn) ACTIONS[btn.dataset.a](btn.dataset);
}

// Computer keyboard: space plays, like in the staves; Escape closes the menu.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu && state.view.name === 'transcription') return ACTIONS.menu();
  if (state.view.name !== 'transcription' || e.defaultPrevented || document.querySelector('.psheet')) return;
  if (e.key !== ' ' || /** @type {HTMLElement} */ (e.target).closest('button, input, textarea, select'))
    return;
  e.preventDefault();
  if (deck.canPlay()) deck.toggle();
});

registerScreen('transcription', renderTable);
