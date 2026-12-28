/**
 * @module ui/transcription/youtube-ui
 * @description
 * **Choosing a YouTube video** (2.51): one field, for words or a link. Words are searched and the results
 * listed in the same sheet. Before the first contact with YouTube the user accepts it, and gives the key
 * of the search once. Also holds what the {@link module:ui/transcription/table|editing table} and the
 * Settings show about YouTube.
 */

import { esc } from '../../util.js';
import { t, locale } from '../../i18n.js';
import { getMeta, setMeta } from '../../storage.js';
import { parseYoutube } from '../../transcription.js';
import { QUERY_MAX, cleanKey } from '../../youtube.js';
import { searchVideos } from '../../yt-search.js';
import { LOUPE } from '../icons.js';

/** Terms and privacy pages that YouTube asks to show before it is used. */
const TERMS = 'https://www.youtube.com/t/terms';
const PRIVACY = 'https://policies.google.com/privacy';
/** Where a key is made. */
const CONSOLE = 'https://console.cloud.google.com/apis/library/youtube.googleapis.com';
/** Search on YouTube itself, without a key. */
const OUTSIDE = 'https://www.youtube.com/results?search_query=';

/** Longest link read. */
const LINK_MAX = 2000;

/**
 * A link that opens outside of the app.
 * @param {string} url
 * @param {string} label
 * @param {string} [cls]
 * @returns {string}
 */
export const linkOut = (url, label, cls = '') =>
  `<a${cls ? ` class="${esc(cls)}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;

/**
 * What the user accepts before anything is asked of YouTube.
 * @param {string} title
 * @param {string} more HTML of a second button.
 * @returns {string}
 */
export const consentHtml = (title, more = '') =>
  `<div class="tr-fail"><b>${esc(title)}</b><p>${esc(t('trans.consentSees'))}</p><p>${esc(t('trans.consentKeeps'))}</p><p>${linkOut(TERMS, t('trans.terms'))} ${linkOut(PRIVACY, t('trans.privacy'))}</p><div><button type="button" class="btn primary" data-a="accept">${esc(t('trans.accept'))}</button>${more}</div><small>${esc(t('trans.consentOnce'))}</small></div>`;

/** Field of the key, with its button. */
const keyForm = () =>
  `<form class="tr-key" novalidate><label for="ytKey">${esc(t('trans.key'))}</label><div><input type="password" id="ytKey" maxlength="120" autocomplete="off" spellcheck="false"><button type="submit" class="btn primary">${esc(t('common.save'))}</button></div><p class="tr-msg" role="status"></p></form>`;

/**
 * Wires the field of the key.
 * @param {ParentNode} root
 * @param {function(): void} done Called once a key is kept.
 */
export function bindKey(root, done) {
  const form = root.querySelector('.tr-key');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const field = /** @type {HTMLInputElement} */ (form.querySelector('#ytKey'));
    const key = cleanKey(field.value);
    if (!key) {
      const msg = form.querySelector('.tr-msg');
      msg.textContent = t('trans.badKey');
      msg.classList.add('bad');
      return field.focus();
    }
    setMeta({ ytKey: key });
    done();
  });
}

/**
 * How to get a key, asked once.
 * @param {string} query What was searched: it can be searched on YouTube meanwhile.
 * @returns {string}
 */
const keyHtml = (query) =>
  `<div class="tr-fail"><b>${esc(t('trans.needKey'))}</b><p>${esc(t('trans.needKeyWhy'))}</p><ol><li>${linkOut(CONSOLE, t('trans.keyStep1'))}</li><li>${esc(t('trans.keyStep2'))}</li><li>${esc(t('trans.keyStep3', { site: location.host }))}</li></ol>${keyForm()}<small>${esc(t('trans.keyStays'))}</small><p>${linkOut(OUTSIDE + encodeURIComponent(query), t('trans.searchOutside'))}</p></div>`;

/**
 * Section of the Settings: agreement and key.
 * @returns {string}
 */
export function youtubeOptions() {
  const { youtube, ytKey } = getMeta();
  if (!youtube && !ytKey) return '';
  const key = ytKey
    ? `<div class="opt-row static"><span>${esc(t('trans.key'))}<small>${esc(t('trans.keyEnds', { end: ytKey.slice(-4) }))}</small></span><button class="btn" type="button" id="optKeyOff">${esc(t('trans.takeOff'))}</button></div>`
    : `<div class="opt-pad">${keyForm()}</div>`;
  return `<h2 class="eyebrow">${esc(t('trans.youtube'))}</h2><div class="opt-group"><label class="opt-row" for="optYoutube"><span>${esc(t('trans.allowed'))}<small>${esc(t('trans.allowedHint'))}</small></span><input type="checkbox" class="switch" id="optYoutube"${youtube ? ' checked' : ''}></label>${key}</div>`;
}

/** Is it an address rather than words to search? */
const isAddress = (text) => /^(https?:|www\.)|^\S+\.\S+\/\S*$/i.test(text);

/**
 * The field, in the sheet that chooses a recording.
 * @returns {string}
 */
export const videoField = () =>
  `<form class="tr-link" novalidate><label for="trLink">${esc(t('trans.link'))}</label><div><input type="text" id="trLink" maxlength="${LINK_MAX}" autocomplete="off" enterkeyhint="search" placeholder="${esc(t('trans.linkExample'))}"><button type="submit" class="btn primary" aria-label="${esc(t('trans.search'))}">${LOUPE}</button></div><p class="tr-msg" role="status"></p></form><div data-found></div>`;

/**
 * Wires the field.
 * @param {{el: HTMLElement, close: function(function(): void): void}} sheet
 * @param {function(module:transcription~Source, number): void} done Source, and start time of the link (ms).
 */
export function bindVideoField(sheet, done) {
  const field = /** @type {HTMLInputElement} */ (sheet.el.querySelector('#trLink'));
  const msg = sheet.el.querySelector('.tr-link .tr-msg');
  const box = /** @type {HTMLElement} */ (sheet.el.querySelector('[data-found]'));
  let turn = 0;

  const say = (text, bad = false) => {
    msg.textContent = text;
    msg.classList.toggle('bad', bad);
    field.setAttribute('aria-invalid', String(bad));
  };
  const open = (vid, at) => sheet.close(() => done({ kind: 'youtube', vid }, at));

  /** Searches, or asks first what is missing. */
  const search = async () => {
    const query = field.value.trim();
    const mine = ++turn; // the answer of an older search is left out
    const { youtube, ytKey } = getMeta();
    if (!youtube) {
      box.innerHTML = consentHtml(t('trans.consentSearch'));
      return;
    }
    if (!ytKey) {
      box.innerHTML = keyHtml(query);
      return bindKey(box, search);
    }
    box.innerHTML = '';
    say(t('trans.searching'));
    const { found, why } = await searchVideos(query, ytKey, locale().slice(0, 2));
    if (mine !== turn || !box.isConnected) return;
    if (why) {
      say(t(`trans.searchWhy.${why}`), true);
      if (why === 'key') {
        box.innerHTML = keyHtml(query);
        bindKey(box, search);
      }
      return;
    }
    say(found.length ? '' : t('trans.nothing'));
    box.innerHTML = found.length
      ? `<div class="tr-rows">${found.map((v) => `<button type="button" class="tr-row" data-vid="${esc(v.vid)}"><span><b>${esc(v.title)}</b><small>${esc(v.channel)}</small></span></button>`).join('')}</div><p class="tr-text">${esc(t('trans.from'))}</p>`
      : '';
  };

  field.addEventListener('input', () => say(''));
  sheet.el.querySelector('.tr-link').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = field.value.trim();
    const link = parseYoutube(text);
    if (link) return open(link.vid, link.at);
    if (!text) return field.focus();
    if (isAddress(text) || text.length > QUERY_MAX) {
      say(t(isAddress(text) ? 'trans.badLink' : 'trans.tooLong'), true);
      return field.focus();
    }
    field.blur(); // the keyboard would hide the results
    search();
  });
  box.addEventListener('click', (e) => {
    const hit = /** @type {HTMLElement} */ (
      /** @type {HTMLElement} */ (e.target).closest('[data-vid], [data-a]')
    );
    if (!hit) return;
    if (hit.dataset.vid) return open(hit.dataset.vid, 0);
    if (hit.dataset.a !== 'accept') return;
    setMeta({ youtube: true });
    search();
  });
}
