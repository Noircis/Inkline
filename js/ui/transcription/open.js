/**
 * @module ui/transcription/open
 * @description
 * Opening the editing table of a transcription (2.48), from its block, the dock, or a new block. Apart
 * from the table itself, so that the note screen does not import a screen.
 */

import { goChild } from '../nav.js';
import { openDeck, playRegion, seek } from './deck.js';

/** What the table must do once drawn: show every passage. Taken by {@link takeAll}. */
let all = false;

/**
 * Opens the editing table.
 * @param {string} noteId
 * @param {string} blockId
 * @param {Object} [opt]
 * @param {boolean} [opt.all] Show the list of passages.
 * @param {string} [opt.region] Play this passage.
 * @param {number} [opt.at] Place to open it at (ms): that of the link.
 */
export function openTable(noteId, blockId, opt = {}) {
  all = !!opt.all;
  openDeck(noteId, blockId);
  if (opt.at) seek(opt.at);
  if (opt.region) playRegion(opt.region);
  goChild('transcription', noteId);
}

/**
 * Was the list of passages asked for? (Once.)
 * @returns {boolean}
 */
export function takeAll() {
  const was = all;
  all = false;
  return was;
}
