/**
 * @module ui/keys
 * @description
 * **Computer keyboard** (2.34.2), for a tablet with a keyboard or a PC.
 *
 * While a staff is being edited (its palette shown):
 *
 * | Keys            | Action                                            |
 * |-----------------|---------------------------------------------------|
 * | A to G          | Write the note (Write) or rename it (Edit)        |
 * | ↑ ↓             | The note one step higher or lower                 |
 * | ← →             | Previous, next                                    |
 * | 1 to 5          | Whole, half, quarter, eighth, sixteenth           |
 * | `.`             | Dot                                               |
 * | R               | Rest                                              |
 * | T               | Tie                                               |
 * | `#` `+` / `-` / `=` | Sharp / flat / natural                        |
 * | ⌫ Delete        | Erase                                             |
 * | Ctrl+Z          | Undo                                              |
 * | Tab             | Write / Edit                                      |
 *
 * Everywhere: Space plays (or stops) the active block, `?` shows this list.
 *
 * Nothing happens while typing in a field: text, title, tempo, chord.
 * Most keys press the palette's own buttons, so they do exactly what a tap
 * does.
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';
import { state } from './state.js';
import { openSheet } from './practice/shared.js';
import { typeNote, nudgeNote } from './staff/input.js';

/** Palette button pressed by each key (staff being edited). */
const PALETTE_KEYS = {
  1: '[data-dur="w"]',
  2: '[data-dur="h"]',
  3: '[data-dur="q"]',
  4: '[data-dur="8"]',
  5: '[data-dur="16"]',
  '.': '[data-act="dot"]',
  r: '[data-act="rest"]',
  t: '[data-act="tie"]',
  '#': '[data-acc="1"]',
  '+': '[data-acc="1"]',
  '-': '[data-acc="-1"]',
  '=': '[data-acc="0"]',
  ArrowLeft: '[data-act="prev"]',
  ArrowRight: '[data-act="next"]',
  Backspace: '[data-act="del"]',
  Delete: '[data-act="del"]',
};

/** Note names, as degrees (C = 0). */
const LETTERS = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };

/**
 * Whether the key goes to a field (text, select…), not to the app.
 * @param {EventTarget} el
 * @returns {boolean}
 */
function inField(el) {
  const e = /** @type {HTMLElement} */ (el);
  return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable);
}

/**
 * Presses a palette button, if it is shown and enabled.
 * @param {string} sel
 * @returns {boolean}
 */
function press(sel) {
  const btn = /** @type {HTMLButtonElement} */ (document.querySelector(`#palette ${sel}`));
  if (!btn || btn.disabled || btn.closest('[hidden]')) return false;
  btn.click();
  return true;
}

/**
 * A key while a staff is edited.
 * @param {KeyboardEvent} e
 * @returns {boolean} Handled.
 */
function staffKey(e) {
  const k = e.key;
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') return press('[data-act="undo"]');
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (k === 'Tab') return press(`[data-mode="${state.mode === 'write' ? 'edit' : 'write'}"]`);
  if (k === 'ArrowUp' || k === 'ArrowDown') return nudgeNote(k === 'ArrowUp' ? 1 : -1);
  const lower = k.length === 1 ? k.toLowerCase() : k;
  if (lower in LETTERS) return typeNote(LETTERS[lower]);
  const sel = PALETTE_KEYS[lower];
  return sel ? press(sel) : false;
}

/** Help sheet: the keys. */
function showHelp() {
  const rows = [
    ['A – G', 'keys.note'],
    ['↑ ↓', 'keys.nudge'],
    ['← →', 'keys.move'],
    ['1 – 5', 'keys.durations'],
    ['.', 'keys.dot'],
    ['R', 'keys.rest'],
    ['T', 'keys.tie'],
    ['# + / − / =', 'keys.accidentals'],
    ['⌫', 'keys.erase'],
    ['Ctrl+Z', 'keys.undo'],
    ['Tab', 'keys.mode'],
    [t('keys.space'), 'keys.play'],
    ['?', 'keys.help'],
  ];
  openSheet(
    t('keys.title'),
    `<p class="hint">${esc(t('keys.intro'))}</p><table class="keys-table">${rows
      .map(([key, what]) => `<tr><th><kbd>${esc(key)}</kbd></th><td>${esc(t(what))}</td></tr>`)
      .join('')}</table>`,
    () => {},
  );
}

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || inField(e.target) || e.isComposing) return;
  // A sheet or an overlay is open: its own keys only.
  if (document.querySelector('.psheet, #metroSheet:not([hidden])')) return;
  let done = false;
  if (e.key === '?') {
    showHelp();
    done = true;
  } else if (e.key === ' ' && state.activeId) {
    const play = /** @type {HTMLElement} */ (document.querySelector('.block.active [data-play]'));
    if (play) {
      play.click();
      done = true;
    }
  } else if (!document.getElementById('palette').hidden) done = staffKey(e);
  if (done) e.preventDefault();
});
