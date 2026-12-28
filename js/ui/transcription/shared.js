/**
 * @module ui/transcription/shared
 * @description
 * What the block, the editing table and the dock of a transcription (2.48) have in common: names, times,
 * the row of a passage, the strip of the whole recording, and the sheet that chooses a file.
 */

import { esc, clamp } from '../../util.js';
import { t, locale } from '../../i18n.js';
import { clockText } from '../../timeline.js';
import { loudest } from '../../waveform.js';
import { parseYoutube } from '../../transcription.js';
import { importSound, SOUND_MAX } from '../../sounds.js';
import { LOOP, PLAY } from '../icons.js';
import { openSheet } from '../practice/shared.js';

/**
 * A time with its tenth, in the writing of the language: "1:04,2".
 * @param {number} ms
 * @returns {string}
 */
export const timeText = (ms) => clockText(ms, t('trans.point'));

/**
 * Name of a transcription: its title, else its file, or what the video calls itself.
 * @param {module:transcription~TranscriptionBlock} b
 * @param {string} [video] Title of the video, while it is open.
 * @returns {string}
 */
export const nameOf = (b, video = '') => b.title || fileTitle(b) || video || t('trans.kind');

/**
 * File name without its extension.
 * @param {module:transcription~TranscriptionBlock} b
 * @returns {string}
 */
export const fileTitle = (b) => ((b.src && b.src.name) || '').replace(/\.\w{1,5}$/, '');

/**
 * Name of a passage, or its place in the list.
 * @param {module:transcription~TranscriptionBlock} b
 * @param {module:transcription~Region} g
 * @returns {string}
 */
export const regionName = (b, g) => g.name || t('trans.passageN', { n: b.regions.indexOf(g) + 1 });

/**
 * A file size: "7,2 Mo".
 * @param {number} bytes
 * @returns {string}
 */
export const sizeText = (bytes) =>
  t('trans.mb', { n: (bytes / 1048576).toLocaleString(locale(), { maximumFractionDigits: 1 }) });

/**
 * Line under the name: "solo.mp3 · 5:32 · 7,2 Mo".
 * @param {module:transcription~TranscriptionBlock} b
 * @returns {string}
 */
export function sourceText(b) {
  if (!b.src) return t('trans.noSource');
  if (b.src.kind === 'youtube') return t('trans.video');
  const { name, dur, size } = b.src;
  return [name, dur && clockText(dur), size && sizeText(size)].filter(Boolean).join(' · ');
}

/**
 * Row of a passage: a tap plays it in a loop.
 * @param {module:transcription~TranscriptionBlock} b
 * @param {module:transcription~Region} g
 * @param {boolean} on It is the one looping.
 * @returns {string}
 */
export function regionRow(b, g, on) {
  const text = (g.text || '').replace(/\s+/g, ' ');
  return `<button type="button" class="tr-row${on ? ' on' : ''}" data-a="passage" data-id="${esc(g.id)}">${on ? LOOP : PLAY}<span><b>${esc(regionName(b, g))}</b><small>${esc(t('trans.fromTo', { a: timeText(g.a), b: timeText(g.b) }))}${text ? ' · ' + esc(text) : ''}</small></span></button>`;
}

/** Columns of the waveform of the strip. */
const COLUMNS = 180;

/**
 * Waveform of the whole recording, stretched to the width it is given.
 * @param {Uint8Array} peaks
 * @param {number} total Length (ms).
 * @returns {string}
 */
function stripWave(peaks, total) {
  let d = '';
  for (let k = 0; k < COLUMNS; k++) {
    const h = 1 + 23 * loudest(peaks, (k * total) / COLUMNS, ((k + 1) * total) / COLUMNS);
    d += `M${k} ${(12 - h / 2).toFixed(1)}h.6v${h.toFixed(1)}h-.6z`;
  }
  return `<svg viewBox="0 0 ${COLUMNS} 24" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
}

/**
 * The whole recording in one strip, with its passages.
 * @param {module:transcription~TranscriptionBlock} b
 * @param {number} total Length (ms).
 * @param {?string} [sel] Region to show.
 * @param {?number} [at] Position; `null`: no line.
 * @param {?Uint8Array} [peaks] Waveform.
 * @returns {string}
 */
export function stripHtml(b, total, sel = null, at = null, peaks = null) {
  const pc = (ms) => (clamp(ms / total, 0, 1) * 100).toFixed(3);
  const bars = b.regions
    .map(
      (g) =>
        `<i class="tr-bar${g.id === sel ? ' on' : ''}" style="left:${pc(g.a)}%;width:${pc(g.b - g.a)}%"></i>`,
    )
    .join('');
  return `<div class="tr-strip${peaks ? ' waved' : ''}" data-strip><div>${peaks ? stripWave(peaks, total) : ''}${bars}${at === null ? '' : `<i class="tr-at" data-at style="left:${pc(at)}%"></i>`}</div></div>`;
}

/**
 * Why a file was refused, as a text.
 * @param {*} e
 * @param {File} file
 * @returns {string}
 */
function refusal(e, file) {
  const name = file.name;
  if (e.why === 'size') return t('trans.tooBig', { name, max: sizeText(SOUND_MAX) });
  if (e.why === 'room') return t('trans.noRoom', { name, size: sizeText(file.size), left: sizeText(e.left) });
  return e.why === 'format' ? t('trans.badFormat', { name }) : t('trans.notStored', { name });
}

/**
 * The field of the link.
 * @param {{el: HTMLElement, close: function(function(): void): void}} sheet
 * @param {function(module:transcription~Source, number): void} done
 */
function bindLink(sheet, done) {
  const field = /** @type {HTMLInputElement} */ (sheet.el.querySelector('#trLink'));
  const msg = sheet.el.querySelector('.tr-link .tr-msg');
  const say = (text) => {
    msg.textContent = text;
    msg.classList.toggle('bad', !!text);
    field.setAttribute('aria-invalid', String(!!text));
  };
  field.addEventListener('input', () => say(''));
  sheet.el.querySelector('.tr-link').addEventListener('submit', (e) => {
    e.preventDefault();
    const found = parseYoutube(field.value);
    if (!found) {
      say(t('trans.badLink'));
      return field.focus();
    }
    sheet.close(() => done({ kind: 'youtube', vid: found.vid }, found.at));
  });
}

/**
 * The sheet that chooses a recording: a YouTube link, or a file. Nothing changes until a file is safely
 * copied, and nothing is asked of YouTube here: the link is only read.
 * @param {string} title
 * @param {function(module:transcription~Source, number): void} done Source, and start time of the link (ms).
 */
export function chooseSource(title, done) {
  const sheet = openSheet(
    title,
    `<form class="tr-link" novalidate><label for="trLink">${esc(t('trans.link'))}</label><div><input type="url" id="trLink" autocomplete="off" placeholder="${esc(t('trans.linkExample'))}"><button type="submit" class="btn primary">${esc(t('trans.open'))}</button></div><p class="tr-msg" role="status"></p></form>
    <div class="opt-group"><label class="opt-row" for="trFile"><span>${esc(t('trans.file'))}<small>${esc(t('trans.fileHint'))}</small></span><span class="opt-chev" aria-hidden="true">&#8250;</span></label></div>
    <input type="file" id="trFile" accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.flac" hidden>
    <p class="tr-msg" role="status" data-file></p>`,
    () => {},
  );
  const input = /** @type {HTMLInputElement} */ (sheet.el.querySelector('#trFile'));
  const msg = sheet.el.querySelector('[data-file]');
  bindLink(sheet, done);
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    input.disabled = true;
    msg.classList.remove('bad');
    msg.textContent = t('trans.copying');
    try {
      const src = await importSound(file);
      if (sheet.el.isConnected) sheet.close(() => done(src, 0));
    } catch (e) {
      msg.classList.add('bad');
      msg.textContent = refusal(e, file);
      input.disabled = false;
    }
  });
}
