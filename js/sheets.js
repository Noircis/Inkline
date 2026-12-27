/**
 * @module sheets
 * @description
 * **Sheets** (2.37): scores kept in a library of their own, apart from the notebook. Pure
 * functions.
 *
 * A sheet is stored like a note (same store, same backup, same sharing), with a `sheet` field
 * that sets it apart: the notebook (home, folders, side list, note pickers) never shows it, the
 * library does. Its blocks are the score (staff blocks, possibly texts).
 *
 * ```
 * { id, title, created, updated, blocks, sheet: { composer?, book?, key? } }
 * ```
 *
 * - `book`: the tunebook it belongs to (an ABC file of several tunes becomes one book).
 * - A sheet **added to a note** is copied (the copy can be annotated and changed freely); added
 *   to a **practice program**, it is linked (a `note` item pointing at the sheet).
 */

import { uid, oneLine } from './util.js';
import { normalize } from './search.js';
import { parseAbc } from './abc.js';
import { tuneToBlocks } from './abc-staff.js';
import { parseXml } from './xml.js';
import { musicXmlTune } from './musicxml.js';
import { sanitizeBlock } from './sanitize.js';

/**
 * What sets a sheet apart from a note.
 * @typedef {Object} SheetInfo
 * @property {string} [composer]
 * @property {string} [book] Tunebook.
 * @property {string} [key] Key as written in the source (`'Gm'`, `'Bb'`).
 */

/**
 * Tells whether a note is a sheet.
 * @param {module:model~Note} n
 * @returns {boolean}
 */
export function isSheet(n) {
  return !!n.sheet;
}

/**
 * The notebook's notes: everything but the sheets.
 * @param {Object.<string, module:model~Note>} notes
 * @returns {Array.<module:model~Note>}
 */
export function notebookNotes(notes) {
  return Object.values(notes).filter((n) => !n.sheet);
}

/**
 * The sheets of the library.
 * @param {Object.<string, module:model~Note>} notes
 * @returns {Array.<module:model~Note>}
 */
export function sheetsOf(notes) {
  return Object.values(notes).filter((n) => !!n.sheet);
}

/**
 * Tells whether a sheet matches a search: every word in its title, composer or book, accents and
 * case ignored.
 * @param {module:model~Note} n
 * @param {string} query
 * @returns {boolean}
 */
export function matchSheet(n, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = normalize([n.title, n.sheet.composer || '', n.sheet.book || ''].join(' '));
  return words.every((w) => hay.includes(w));
}

/**
 * Key as shown: `Bb` → `B♭`, `F#m` → `F♯m`.
 * @param {string} [key]
 * @returns {string}
 */
export function keyName(key) {
  return (key || '').replace(/^([A-G])b/, '$1♭').replace(/^([A-G])#/, '$1♯');
}

/**
 * A book of the library and its sheets.
 * @typedef {Object} BookGroup
 * @property {string} book Its name; empty for the sheets without a book.
 * @property {Array.<module:model~Note>} sheets By title.
 */

/**
 * The library grouped by book: books in alphabetical order, the sheets without a book last.
 * @param {Array.<module:model~Note>} sheets
 * @param {string} [query] Search: only the sheets that match.
 * @returns {Array.<BookGroup>}
 */
export function groupByBook(sheets, query = '') {
  /** @type {Map.<string, Array.<module:model~Note>>} */
  const by = new Map(); // not an object: a book may be named "constructor"
  sheets
    .filter((n) => matchSheet(n, query))
    .forEach((n) => {
      const b = n.sheet.book || '';
      by.set(b, [...(by.get(b) || []), n]);
    });
  const cmp = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
  return [...by.keys()]
    .sort((a, b) => (!a ? 1 : !b ? -1 : cmp(a, b)))
    .map((book) => ({ book, sheets: by.get(book).sort((p, q) => cmp(p.title, q.title)) }));
}

/**
 * Names of the books in use, sorted.
 * @param {Array.<module:model~Note>} sheets
 * @returns {string[]}
 */
export function booksOf(sheets) {
  return [...new Set(sheets.map((n) => n.sheet.book).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/**
 * Result of an import.
 * @typedef {Object} SheetImport
 * @property {Array.<module:model~Note>} sheets The new sheets, in file order.
 * @property {string} book Book they were put in (empty for a single tune).
 * @property {module:abc~AbcIgnored} ignored Totals over every tune.
 */

/**
 * Makes sheets from an ABC text: one per tune. Several tunes go into a book.
 * @param {string} text
 * @param {{book: string, untitled: string}} names `book`: name of the book when the text holds
 *   several tunes (the file name); `untitled`: title of a tune without one.
 * @returns {SheetImport}
 */
export function sheetsFromAbc(text, names) {
  return sheetsFromTunes(parseAbc(text), names);
}

/**
 * Makes a sheet from a MusicXML score (2.40).
 * @param {string} text The score's XML.
 * @param {{untitled: string}} names `untitled`: title if the score has none (the file name).
 * @returns {SheetImport} No sheet if it is not a MusicXML score with music.
 */
export function sheetsFromMusicXml(text, names) {
  const tune = musicXmlTune(parseXml(text));
  return sheetsFromTunes(tune ? [tune] : [], { book: '', untitled: names.untitled });
}

/**
 * Makes sheets from tunes read from ABC or MusicXML.
 * @param {Array.<module:abc~AbcTune>} tunes
 * @param {{book: string, untitled: string}} names See {@link sheetsFromAbc}.
 * @returns {SheetImport}
 */
function sheetsFromTunes(tunes, names) {
  const book = tunes.length > 1 ? oneLine(names.book, 200) : '';
  /** @type {Object.<string, number>} */
  const ignored = {};
  const now = Date.now();
  const sheets = [];
  tunes.forEach((tune, k) => {
    const res = tuneToBlocks(tune);
    Object.entries(res.ignored).forEach(([what, n]) => (ignored[what] = (ignored[what] || 0) + n));
    if (!res.blocks.length) return;
    /** @type {SheetInfo} */
    const info = {};
    const composer = oneLine(tune.composer, 200);
    if (composer) info.composer = composer;
    if (book) info.book = book;
    if (tune.key) info.key = tune.key;
    sheets.push({
      id: uid(),
      title: oneLine(tune.title, 200) || oneLine(names.untitled, 200),
      created: now + k,
      updated: now + k,
      blocks: res.blocks,
      sheet: info,
    });
  });
  return { sheets, book, ignored };
}

/**
 * The sheets of an import that the library does not hold yet: same title in the same book.
 * Used to add the public-domain tunebook again without doubling what is left of it.
 * @param {Array.<module:model~Note>} fresh
 * @param {Array.<module:model~Note>} existing
 * @returns {Array.<module:model~Note>}
 */
export function newSheetsOnly(fresh, existing) {
  const key = (n) => normalize(n.title) + '\n' + normalize(n.sheet.book || '');
  const have = new Set(existing.map(key));
  return fresh.filter((n) => !have.has(key(n)));
}

/**
 * What a sheet adds to a note: a caption (title, composer) then a copy of its blocks, with new
 * ids.
 * @param {module:model~Note} sheet
 * @returns {Array.<module:model~Block>}
 */
export function sheetCopy(sheet) {
  const caption = [sheet.title, sheet.sheet.composer].filter(Boolean).join(' · ');
  const copies = sheet.blocks.map((b) => {
    const c = sanitizeBlock({ ...b, id: uid() }, { own: true });
    delete c.fold;
    return c;
  });
  return [{ id: uid(), type: 'text', text: caption }, ...copies];
}
