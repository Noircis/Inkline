/**
 * @module ui/sheets
 * @description
 * **Sheets library** (2.37): the scores imported from ABC or MusicXML (2.40), grouped by book, and
 * the import panel.
 *
 * ```
 * ‹ Back          Sheets     [Import]
 * 🔍 Search a title, a composer
 * ▾ Freed Jazz · 52
 *    Autumn Leaves     Kosma      Gm
 *    Blue Monk         Monk       Bb
 * ▾ No book · 3
 * ```
 *
 * A sheet opens on the note screen ({@link module:ui/note|ui/note}), as a child of the library:
 * the back button returns here. The data side is in {@link module:sheets|sheets}.
 *
 * The first visit adds the **public-domain tunebook** shipped with the app
 * (`data/public-domain.abc`, cached for offline use). It can be deleted like any book, and added
 * again from the import panel (only the tunes that are missing).
 */

import { t, locale } from '../i18n.js';
import { FIELD_MAX, esc } from '../util.js';
import { state, app } from './state.js';
import { flushSave, getMeta, setMeta } from '../storage.js';
import {
  sheetsOf,
  groupByBook,
  sheetsFromAbc,
  sheetsFromMusicXml,
  keyName,
  newSheetsOnly,
} from '../sheets.js';
import { parseXml, child } from '../xml.js';
import { readZip, mxlScore } from '../zip.js';
import { looksLikeAbc } from '../abc.js';
import { registerScreen, goChild } from './nav.js';
import { mainHeader } from './tabs.js';
import { openSheet } from './practice/shared.js';
import { LOUPE } from './icons.js';

/** Text searched in the library (kept while the app is open). */
let query = '';

/** Message shown at the top after an import, until the next visit. */
let notice = '';

/** The public-domain tunebook shipped with the app. */
const PD_BOOK_URL = 'data/public-domain.abc';

/**
 * Adds the public-domain tunebook to the library: only the tunes it does not hold yet.
 * @returns {Promise.<number>} Number of sheets added (0 if the file cannot be read).
 */
async function addPublicDomain() {
  let text;
  try {
    const res = await fetch(PD_BOOK_URL);
    if (!res.ok) return 0;
    text = await res.text();
  } catch {
    return 0;
  }
  const { sheets } = sheetsFromAbc(text, { book: t('sheets.pdBook'), untitled: t('list.untitled') });
  const fresh = newSheetsOnly(sheets, sheetsOf(state.notes));
  fresh.forEach((n) => (state.notes[n.id] = n));
  if (fresh.length) flushSave(state.notes);
  return fresh.length;
}

/**
 * First visit: adds the public-domain tunebook once, then redraws the library if it is still
 * on screen.
 */
async function firstVisit() {
  if (getMeta().pdBook) return;
  const n = await addPublicDomain();
  if (!n) return;
  setMeta({ pdBook: true });
  notice = t('sheets.pdAdded', { n });
  if (state.view.name === 'sheets') renderSheets();
}

/**
 * Text of what an import left out: "Ignored: lyrics (12), ornaments (3)."
 * @param {module:abc~AbcIgnored} ignored
 * @returns {string} Empty if nothing was left out.
 */
function ignoredText(ignored) {
  const parts = Object.entries(ignored)
    .filter(([, n]) => n > 0)
    .map(([what, n]) => `${t('sheets.ign.' + what)} (${n})`);
  return parts.length ? ' ' + t('sheets.ignored', { list: parts.join(', ') }) : '';
}

/**
 * HTML of the list, book by book.
 * @returns {string}
 */
function listHtml() {
  const groups = groupByBook(sheetsOf(state.notes), query);
  if (!groups.length) return `<p class="empty">${esc(t('sheets.noMatch'))}</p>`;
  return groups
    .map(
      (
        g,
      ) => `<details class="sh-book" open><summary class="eyebrow">${esc(g.book || t('sheets.noBook'))} · ${g.sheets.length}</summary>
      <div class="opt-group">${g.sheets
        .map(
          (n) =>
            `<button type="button" class="opt-row sh-row" data-open="${esc(n.id)}"><span>${esc(n.title || t('list.untitled'))}<small>${esc(n.sheet.composer || '')}</small></span><span class="sh-key">${esc(keyName(n.sheet.key))}</span></button>`,
        )
        .join('')}</div></details>`,
    )
    .join('');
}

/**
 * Library screen.
 */
function renderSheets() {
  const all = sheetsOf(state.notes);
  app.innerHTML = `${mainHeader('sheets', t('sheets.title'), `<button class="btn primary" id="shImport" type="button">${esc(t('sheets.import'))}</button>`)}
  ${notice ? `<div class="status sh-notice" role="status">${esc(notice)}</div>` : ''}
  ${
    all.length
      ? `<div class="search"><span class="search-ico">${LOUPE}</span><input type="search" id="shQ" maxlength="${FIELD_MAX.search}" placeholder="${esc(t('sheets.search'))}" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="${esc(t('sheets.search'))}"></div><div id="shList">${listHtml()}</div>`
      : `<div class="sh-empty"><p>${esc(t('sheets.empty'))}</p><p class="muted">${esc(t('sheets.emptyHint'))}</p></div>`
  }`;
  notice = '';
  app.querySelector('#shImport').onclick = openImport;
  const q = /** @type {?HTMLInputElement} */ (app.querySelector('#shQ'));
  if (q) {
    q.value = query;
    q.addEventListener('input', () => {
      query = q.value;
      app.querySelector('#shList').innerHTML = listHtml();
    });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') q.blur();
    });
  }
  app.querySelector('#shList')?.addEventListener('click', onListClick);
  firstVisit();
}

/**
 * Opens a sheet tapped in the list.
 * @param {MouseEvent} e
 */
function onListClick(e) {
  const row = /** @type {?HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-open]'));
  if (row && state.notes[row.dataset.open]) goChild('note', row.dataset.open);
}

/**
 * Name of the book for pasted text holding several tunes: "Import of 12/16/2026".
 * @returns {string}
 */
function pastedBook() {
  return t('sheets.pastedBook', { date: new Date().toLocaleDateString(locale()) });
}

/**
 * Reads a pasted or opened text: MusicXML if it starts like XML, ABC otherwise.
 * @param {string} text
 * @param {string} book Book name for several ABC tunes.
 * @param {string} untitled Title of a MusicXML score without one.
 * @returns {?module:sheets~SheetImport} `null` if it is neither.
 */
function readText(text, book, untitled) {
  if (/^\s*(<\?xml|<!DOCTYPE|<score-partwise)/.test(text)) return sheetsFromMusicXml(text, { untitled });
  if (looksLikeAbc(text)) return sheetsFromAbc(text, { book, untitled: t('list.untitled') });
  return null;
}

/** Largest score read, once inflated (bytes): the largest tunebooks take a few megabytes. */
const SCORE_MAX = 50 * 1024 * 1024;

/**
 * Reads a stream as text, up to {@link SCORE_MAX}: a few kilobytes of ZIP can hold gigabytes.
 * @param {ReadableStream} stream
 * @returns {Promise.<?string>} `null` if it is larger.
 */
async function boundedText(stream) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > SCORE_MAX) {
      reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Text of the score inside a compressed MusicXML file (`.mxl`, a ZIP archive), inflated with the
 * browser's `DecompressionStream`.
 * @param {Uint8Array} bytes
 * @returns {Promise.<?string>} `null` if the archive cannot be read.
 */
async function mxlText(bytes) {
  const entries = readZip(bytes);
  if (!entries) return null;
  const text = async (e) => {
    if (e.method === 0) return new TextDecoder().decode(e.data);
    if (e.method !== 8 || typeof DecompressionStream === 'undefined') return null;
    const stream = new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return boundedText(stream);
  };
  const container = entries.find((e) => e.name === 'META-INF/container.xml');
  const rootfiles = container ? child(parseXml((await text(container)) || ''), 'rootfiles') : null;
  const rootPath = rootfiles ? child(rootfiles, 'rootfile')?.attrs['full-path'] : null;
  const score = mxlScore(entries, rootPath || null);
  return score ? text(score) : null;
}

/**
 * Stores the sheets of an import, then opens the only one, or shows the library with a summary.
 * @param {?module:sheets~SheetImport} res
 * @param {{close: function()}} panel The import panel.
 * @param {HTMLElement} msg Its status line.
 */
function finishImport(res, panel, msg) {
  if (!res) {
    msg.textContent = t('sheets.notAbc');
    return;
  }
  if (!res.sheets.length) {
    msg.textContent = t('sheets.none');
    return;
  }
  res.sheets.forEach((n) => (state.notes[n.id] = n));
  flushSave(state.notes);
  notice =
    t('sheets.imported', { n: res.sheets.length }) +
    (res.book ? ' ' + t('sheets.inBook', { book: res.book }) : '') +
    ignoredText(res.ignored);
  // The panel closes through history: go on once its entry is gone.
  window.addEventListener(
    'popstate',
    () =>
      setTimeout(() => {
        if (res.sheets.length === 1) goChild('note', res.sheets[0].id);
        else renderSheets();
      }, 0),
    { once: true },
  );
  panel.close();
}

/**
 * Imports an opened file: ABC, MusicXML, or compressed MusicXML.
 * @param {File} f
 * @param {{close: function()}} panel
 * @param {HTMLElement} msg
 */
async function importFile(f, panel, msg) {
  const name = f.name.replace(/\.[^.]+$/, '');
  if (f.size > SCORE_MAX) return finishImport(null, panel, msg);
  const bytes = new Uint8Array(await f.arrayBuffer());
  // "PK": a ZIP archive.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const text = await mxlText(bytes).catch(() => null);
    finishImport(text ? sheetsFromMusicXml(text, { untitled: name }) : null, panel, msg);
    return;
  }
  finishImport(readText(new TextDecoder().decode(bytes), name, name), panel, msg);
}

/**
 * Import panel: paste ABC or MusicXML text, or open a `.abc`, `.musicxml` or `.mxl` file.
 */
function openImport() {
  const body = `<p class="psheet-hint">${esc(t('sheets.importHint'))}</p>
  <textarea class="sh-abc" data-abc maxlength="${FIELD_MAX.paste}" rows="7" spellcheck="false" placeholder="X:1&#10;T:…&#10;M:4/4&#10;K:C&#10;CDEF GABc|]" aria-label="${esc(t('sheets.paste'))}"></textarea>
  <div class="ir-actions"><button class="btn primary" type="button" data-a="paste">${esc(t('sheets.importBtn'))}</button><label class="btn" for="shFile">${esc(t('sheets.openFile'))}</label><input type="file" id="shFile" accept=".abc,.txt,.musicxml,.xml,.mxl,text/plain,text/vnd.abc,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml" hidden></div>
  <div class="status" data-msg role="status"></div>
  <h3 class="eyebrow">${esc(t('sheets.pdTitle'))}</h3>
  <p class="psheet-hint">${esc(t('sheets.pdHint'))}</p>
  <div class="ir-actions"><button class="btn" type="button" data-a="pd">${esc(t('sheets.pdAdd'))}</button></div>`;
  const panel = openSheet(t('sheets.importTitle'), body, async (_el, d) => {
    if (d.a === 'paste') finishImport(readText(area.value, pastedBook(), t('list.untitled')), panel, msg);
    if (d.a === 'pd') {
      const n = await addPublicDomain();
      if (!n) {
        msg.textContent = t('sheets.pdNone');
        return;
      }
      notice = t('sheets.pdAdded', { n });
      window.addEventListener('popstate', () => setTimeout(renderSheets, 0), { once: true });
      panel.close();
    }
  });
  const area = /** @type {HTMLTextAreaElement} */ (panel.el.querySelector('[data-abc]'));
  const msg = /** @type {HTMLElement} */ (panel.el.querySelector('[data-msg]'));
  const file = /** @type {HTMLInputElement} */ (panel.el.querySelector('#shFile'));
  file.onchange = () => {
    const f = file.files[0];
    if (!f) return;
    importFile(f, panel, msg);
    file.value = '';
  };
}

registerScreen('sheets', renderSheets);
