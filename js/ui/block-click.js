/**
 * @module ui/block-click
 * @description
 * **Click on playback** (2.33): the metronome button of a staff, rhythm line
 * or chart header.
 *
 * - A **tap** turns the click on or off: Listen then plays the block with a
 *   metronome click (and a count-in measure). The button is lit while it is on.
 * - A **long press** opens its settings: click on or off, the beats that
 *   click, accent on the first beat, count-in measure, and "Metronome at this
 *   tempo", which opens the metronome set from the block (what a tap did
 *   before 2.33).
 *
 * The settings belong to the block ({@link module:block-click|block-click}).
 * A change applies to the next playback.
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';
import { METRONOME } from './icons.js';
import { blockById, curNote, touch } from './state.js';
import { LONG_PRESS_MS } from './measure-select.js';
import { openSheet } from './practice/shared.js';
import { openFromBlock } from './metronome/targets.js';
import { clickOf, setClick, toggleBeat } from '../block-click.js';

/** A finger moving more than this (px) is no long press. */
const SLOP = 10;

/**
 * Metronome button of a staff or chart block header.
 * @param {module:model~StaffBlock|module:model~GridBlock} b
 * @returns {string}
 */
export function clickButton(b) {
  return `<button type="button" class="chip metro-chip" data-metro-block="${esc(b.id)}" aria-pressed="${clickOf(b).on}" aria-label="${esc(t('click.button'))}">${METRONOME}</button>`;
}

/**
 * The block of a button, if it is still in the note.
 * @param {HTMLElement} btn
 * @returns {?(module:model~StaffBlock|module:model~GridBlock)}
 */
function blockOf(btn) {
  const b = blockById(btn.dataset.metroBlock);
  return b && (b.type === 'staff' || b.type === 'grid') ? /** @type {any} */ (b) : null;
}

/**
 * Saves a change of the block and shows it on its button.
 * @param {module:model~StaffBlock|module:model~GridBlock} b
 */
function changed(b) {
  const n = curNote();
  if (n) touch(n);
  const btn = document.querySelector(`[data-metro-block="${CSS.escape(b.id)}"]`);
  if (btn) btn.setAttribute('aria-pressed', String(clickOf(b).on));
}

/**
 * Body of the settings sheet.
 * @param {module:model~StaffBlock|module:model~GridBlock} b
 * @returns {string}
 */
function sheetBody(b) {
  const c = clickOf(b);
  const chip = (a, label, on) =>
    `<button type="button" class="chip" data-a="${a}" aria-pressed="${on}">${esc(label)}</button>`;
  return `<div class="drill-row">${chip('on', t('click.on'), c.on)}</div>
    <div class="drill-row"><span class="drill-lbl">${esc(t('train.beats'))}</span><div class="beats" role="group" aria-label="${esc(t('train.beatsLabel'))}">${c.beats
      .map(
        (on, k) =>
          `<button type="button" data-a="beat" data-k="${k}" aria-pressed="${on}" aria-label="${esc(t('train.beatN', { n: k + 1 }))}">${k + 1}</button>`,
      )
      .join('')}</div></div>
    <div class="drill-row">${chip('accent', t('train.accent'), c.accent)}${chip('countIn', t('train.countIn'), c.countIn)}</div>
    <button type="button" class="opt-row" data-a="open"><span>${esc(t('metro.blockOpen'))}</span><span class="opt-chev" aria-hidden="true">&#8250;</span></button>`;
}

/**
 * Opens the settings of a block's click.
 * @param {module:model~StaffBlock|module:model~GridBlock} b
 */
export function openClickSheet(b) {
  const sheet = openSheet(t('click.title'), sheetBody(b), (el, d) => {
    if (d.a === 'open') {
      // Once the sheet's history entry is gone, the metronome opens on top.
      window.addEventListener('popstate', () => setTimeout(() => openFromBlock(b.id)), { once: true });
      sheet.close();
      return;
    }
    const c = clickOf(b);
    if (d.a === 'on') setClick(b, { on: !c.on });
    else if (d.a === 'accent') setClick(b, { accent: !c.accent });
    else if (d.a === 'countIn') setClick(b, { countIn: !c.countIn });
    else if (d.a === 'beat') toggleBeat(b, Number(d.k));
    else return;
    changed(b);
    sheet.el.querySelector('.psheet-body').innerHTML = sheetBody(b);
  });
}

// ---------- Tap and long press (delegated: headers are redrawn often) ----------

/** @type {?{btn: HTMLElement, x: number, y: number, timer: number}} */
let press = null;

/** The long press fired: the click that follows is swallowed. */
let swallow = false;

const cancel = () => {
  if (press) clearTimeout(press.timer);
  press = null;
};

document.addEventListener('pointerdown', (e) => {
  const btn = /** @type {HTMLElement} */ (
    /** @type {HTMLElement} */ (e.target).closest('[data-metro-block]')
  );
  if (!btn) return;
  cancel();
  swallow = false;
  press = {
    btn,
    x: e.clientX,
    y: e.clientY,
    timer: window.setTimeout(() => {
      press = null;
      const b = blockOf(btn);
      if (!b) return;
      swallow = true;
      try {
        navigator.vibrate?.(15);
      } catch {
        /* no vibrator */
      }
      openClickSheet(b);
    }, LONG_PRESS_MS),
  };
});
document.addEventListener('pointermove', (e) => {
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) cancel();
});
document.addEventListener('pointerup', cancel);
document.addEventListener('pointercancel', cancel);
document.addEventListener('contextmenu', (e) => {
  if (/** @type {HTMLElement} */ (e.target).closest('[data-metro-block]')) e.preventDefault();
});
document.addEventListener('click', (e) => {
  const btn = /** @type {HTMLElement} */ (
    /** @type {HTMLElement} */ (e.target).closest('[data-metro-block]')
  );
  if (!btn) return;
  if (swallow) {
    swallow = false;
    return;
  }
  const b = blockOf(btn);
  if (!b) return;
  setClick(b, { on: !clickOf(b).on });
  changed(b);
});
