/**
 * @module ui/transcription/dock
 * @description
 * **The recording above the note** (2.48): after "Write" in the editing table, it stays at the top of the
 * screen, with its loop, while the staff is written below. Its height is reserved (`--deck-h`).
 *
 * This module also decides when the recording is taken off: it lives as long as its editing table, or its
 * note with the dock, is on the screen.
 */

import { esc, clamp } from '../../util.js';
import { t } from '../../i18n.js';
import { app, state } from '../state.js';
import { onView } from '../nav.js';
import { setActive } from '../blocks.js';
import { BACK, CROSS, PAUSE, PLAY } from '../icons.js';
import * as deck from './deck.js';
import { nameOf, regionName, stripHtml, timeText } from './shared.js';
import { openTable } from './open.js';
import { placeVideo, slotHtml } from './screen.js';

const { D } = deck;

const dock = document.createElement('section');
dock.className = 'tr-dock';
dock.hidden = true;
document.body.appendChild(dock);

/** Draws the dock. */
function draw() {
  const b = deck.current();
  if (dock.hidden || !b) return;
  const g = b.regions.find((x) => x.id === b.loopId);
  const off = deck.canPlay() ? '' : ' disabled';
  const speed = t('trans.percent', { n: Math.round((b.rate || 1) * 100) });
  dock.setAttribute('aria-label', t('trans.kind'));
  dock.innerHTML = `${slotHtml()}${stripHtml(b, deck.length(), b.loopId, deck.position(), deck.peaks())}<div class="tr-dockrow"><button type="button" class="tr-play" data-a="play"${off}></button><span><b>${esc(g ? regionName(b, g) : nameOf(b, deck.videoTitle()))}</b><small>${esc(g ? t('trans.looped') : '')}${g ? ' · ' : ''}${esc(speed)} · <span data-now></span></small></span><button type="button" class="tr-ib" data-a="back" aria-label="${esc(t('trans.back'))}"${off}>${BACK}</button><button type="button" class="btn" data-a="table">${esc(t('trans.table'))}</button><button type="button" class="tr-ib" data-a="close" aria-label="${esc(t('common.close'))}">${CROSS}</button></div>`;
  paint();
}

/** What moves with the sound. */
function paint() {
  const btn = /** @type {HTMLElement} */ (dock.querySelector('.tr-play'));
  if (!btn) return;
  const at = deck.position();
  const on = deck.isPlaying();
  dock.querySelector('[data-now]').textContent = timeText(at);
  /** @type {HTMLElement} */ (dock.querySelector('[data-at]')).style.left =
    `${clamp(at / deck.length(), 0, 1) * 100}%`;
  if (btn.dataset.on === String(on)) return;
  btn.dataset.on = String(on);
  btn.innerHTML = on ? PAUSE : PLAY;
  btn.setAttribute('aria-label', on ? t('trans.pause') : t('trans.play'));
}

let frame = 0;
/** Repaints at each frame while the sound plays. */
function run() {
  cancelAnimationFrame(frame);
  if (dock.hidden) return;
  paint();
  if (deck.isPlaying()) frame = requestAnimationFrame(run);
}

deck.onDeck((what) => {
  if (what === 'wave') return show(!dock.hidden);
  if (what === 'change') show(!dock.hidden); // its height too: the video may be there or not
  run();
});

/** Shows or hides the dock, and reserves its height. */
function show(on) {
  dock.hidden = !on;
  if (on) draw();
  document.documentElement.style.setProperty('--deck-h', on ? `${dock.offsetHeight}px` : '0px');
  placeVideo();
  run();
}

/** After each screen: is the recording still at its place? */
function sync() {
  if (!D.blockId) return show(false);
  const { name, id } = state.view;
  const here = id === D.noteId && !!deck.current();
  if (here && name === 'transcription') return show(false);
  if (!here || name !== 'note' || !D.docked) {
    const block = here && name === 'note' ? D.blockId : null;
    deck.closeDeck();
    show(false);
    // Back from the table: at the place of the block (nav scrolls to the top just after this).
    if (block)
      setTimeout(() =>
        app.querySelector(`[data-block="${CSS.escape(block)}"]`)?.scrollIntoView({ block: 'center' }),
      );
    return;
  }
  show(true);
  const staff = D.write;
  D.write = null;
  if (!staff) return;
  setTimeout(() => {
    setActive(staff);
    app.querySelector(`[data-block="${CSS.escape(staff)}"]`)?.scrollIntoView({ block: 'start' });
  });
}

dock.addEventListener('click', (e) => {
  const a = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-a]'))?.dataset.a;
  if (a === 'play') deck.toggle();
  if (a === 'back') deck.back();
  if (a === 'table') openTable(D.noteId, D.blockId);
  if (a === 'close') {
    deck.closeDeck();
    show(false);
  }
});

onView(sync);
