/**
 * @module ui/side
 * @description
 * **Notes on the side** (2.34.2): on a wide screen (PC, tablet in landscape,
 * from {@link WIDE} px), the list of notes stays on the left while a note is
 * open on the right. Home already lists the notes: no panel there.
 *
 * A compact list: search, then the notes, pinned first, the most recently
 * changed next (the home screen keeps its folders, categories and views).
 * A tap opens the note in place of the one shown. "+" creates a note.
 *
 * The list is redrawn when the screen changes ({@link module:ui/nav.onView}),
 * and its title follows the note's title as it is typed.
 */

import { t } from '../i18n.js';
import { FIELD_MAX, esc } from '../util.js';
import { state } from './state.js';
import { PIN_ICON } from './icons.js';
import { onView, openNote } from './nav.js';
import { matchNote, sortNotes } from '../search.js';
import { notebookNotes } from '../sheets.js';
import { newNote } from './home.js';

/** Width from which the list stays on the side (px). Also in css/wide.css. */
export const WIDE = 1100;

const media = window.matchMedia(`(min-width: ${WIDE}px)`);

/** The side panel (index.html). */
const side = /** @type {HTMLElement} */ (document.getElementById('side'));

/** Text searched in the side list. */
let query = '';

/**
 * HTML of the notes found.
 * @returns {string}
 */
function itemsHtml() {
  const notes = sortNotes(
    notebookNotes(state.notes).filter((n) => matchNote(n, query)),
    'updated',
  );
  if (!notes.length) return `<p class="side-empty">${esc(t('side.none'))}</p>`;
  const cur = state.view.name === 'note' ? state.view.id : null;
  return notes
    .map(
      (n) =>
        `<button type="button" class="side-item" data-side-note="${esc(n.id)}"${n.id === cur ? ' aria-current="page"' : ''}>${n.pinned ? `<span class="side-pin" aria-hidden="true">${PIN_ICON}</span>` : ''}<span class="side-title">${esc(n.title || t('list.untitled'))}</span></button>`,
    )
    .join('');
}

/** Draws the panel (only on a wide screen, with a note open). */
export function renderSide() {
  side.hidden = !media.matches || state.view.name !== 'note';
  document.body.classList.toggle('with-side', !side.hidden);
  if (side.hidden) return;
  if (!side.firstChild) {
    side.innerHTML = `<div class="side-head">
        <span class="side-brand">Inkline</span>
        <button type="button" class="btn primary side-new" data-side-new aria-label="${esc(t('home.newNote'))}">+</button>
      </div>
      <input type="search" class="side-search" maxlength="${FIELD_MAX.search}" placeholder="${esc(t('side.search'))}" aria-label="${esc(t('side.search'))}" />
      <nav class="side-list" aria-label="${esc(t('side.label'))}"></nav>`;
    const input = /** @type {HTMLInputElement} */ (side.querySelector('.side-search'));
    input.addEventListener('input', () => {
      query = input.value;
      renderSide();
    });
  }
  side.querySelector('.side-list').innerHTML = itemsHtml();
}

side.addEventListener('click', (e) => {
  const el = /** @type {HTMLElement} */ (e.target);
  if (el.closest('[data-side-new]')) return newNote();
  const item = /** @type {HTMLElement} */ (el.closest('[data-side-note]'));
  if (item && item.dataset.sideNote !== state.view.id) openNote(item.dataset.sideNote);
});

// The title of the open note, as it is typed.
document.addEventListener('input', (e) => {
  const el = /** @type {HTMLElement} */ (e.target);
  if (side.hidden || el.id !== 'titleIn' || state.view.name !== 'note') return;
  const row = side.querySelector(`[data-side-note="${CSS.escape(state.view.id)}"] .side-title`);
  if (row) row.textContent = /** @type {HTMLTextAreaElement} */ (el).value || t('list.untitled');
});

onView(renderSide);
media.addEventListener('change', renderSide);
