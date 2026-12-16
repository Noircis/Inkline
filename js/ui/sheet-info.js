/**
 * @module ui/sheet-info
 * @description
 * **Composer and book of a sheet** (2.37): the line under a sheet's title, and the panel that
 * changes them. The title itself is edited in place, like a note's.
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';
import { state } from './state.js';
import { sheetsOf, booksOf, keyName } from '../sheets.js';
import { openSheet } from './practice/shared.js';

/**
 * Button under the title: "Kosma · Freed Jazz · Gm", or an invitation to fill them in.
 * @param {module:model~Note} n A sheet.
 * @returns {string}
 */
export function sheetInfoHtml(n) {
  const s = n.sheet;
  const parts = [s.composer, s.book, keyName(s.key)].filter(Boolean);
  const label = parts.length ? parts.map(esc).join(' · ') : esc(t('sheets.addInfo'));
  return `<button type="button" class="note-folder" id="sheetInfo" aria-haspopup="dialog"><span class="nf-name">${label}</span><span class="nf-chev" aria-hidden="true">&#9662;</span></button>`;
}

/**
 * Opens the panel to change a sheet's composer and book.
 * @param {module:model~Note} n A sheet.
 * @param {function()} done Called after a change was saved.
 */
export function openSheetInfo(n, done) {
  const books = booksOf(sheetsOf(state.notes));
  const field = (key, label, extra = '') =>
    `<label class="sh-field"><span>${esc(label)}</span><input class="psheet-search" data-f="${key}" value="${esc(n.sheet[key] || '')}" autocomplete="off" maxlength="200"${extra}></label>`;
  const body = `${field('composer', t('sheets.composer'))}
  ${field('book', t('sheets.book'), ' list="shBooks"')}
  <datalist id="shBooks">${books.map((b) => `<option value="${esc(b)}"></option>`).join('')}</datalist>
  <div class="ir-actions"><button class="btn primary" type="button" data-a="save">${esc(t('common.save'))}</button></div>`;
  const panel = openSheet(t('sheets.info'), body, (_el, d) => {
    if (d.a !== 'save') return;
    panel.el.querySelectorAll('[data-f]').forEach((inp) => {
      const key = /** @type {HTMLInputElement} */ (inp).dataset.f;
      const v = /** @type {HTMLInputElement} */ (inp).value.replace(/\s+/g, ' ').trim();
      if (v) n.sheet[key] = v;
      else delete n.sheet[key];
    });
    panel.close();
    done();
  });
}
