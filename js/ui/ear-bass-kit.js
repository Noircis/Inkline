/**
 * @module ui/ear-bass-kit
 * @description
 * Pieces shared by the screens of the fixed bass (2.32.1): settings and
 * results in the metadata, names, the end of a session.
 */

import { t } from '../i18n.js';
import { app } from './state.js';
import { esc } from '../util.js';
import { getMeta, setMeta } from '../storage.js';
import { backToList } from './nav.js';
import { header } from './drill-kit.js';
import { chordParts } from '../chords.js';
import { sanitizeEarStats, recordAnswer } from '../ear.js';
import { ROLES, ROOT_NAMES, sanitizeBass, sanitizeBassBest, recordBest, localName } from '../ear-bass.js';

/** @returns {module:ear-bass~BassSettings} */
export const settings = () => sanitizeBass(getMeta().earBass);

/** @returns {module:ear~EarStats} Results by role of the bass. */
export const stats = () => sanitizeEarStats(getMeta().earBassStats, ROLES);

/** @returns {module:ear-bass~BassBest} */
export const best = () => sanitizeBassBest(getMeta().earBassBest);

/**
 * Changes some settings.
 * @param {Object} patch
 */
export const update = (patch) => setMeta({ earBass: { ...settings(), ...patch } });

/**
 * Records an answer in the results kept (by role of the bass).
 * @param {string} role
 * @param {boolean} ok
 */
export const keepAnswer = (role, ok) => setMeta({ earBassStats: recordAnswer(stats(), role, ok) });

/**
 * Pitch class written in the interface language (`8` → `La♭`).
 * @param {number} pc
 * @returns {string}
 */
export const pcName = (pc) => localName(ROOT_NAMES[pc]);

/**
 * A chord symbol as text (`A♭Δ7/C`), for the verdicts.
 * @param {string} sym
 * @returns {string}
 */
export function symbolText(sym) {
  const p = chordParts(sym);
  return p ? p.root + p.quality + p.bass : sym;
}

/**
 * The chord and the role of its bass, as text: `A♭Δ7/C · Do = tierce`.
 * @param {module:ear-bass~BassQuestion} q
 * @returns {string}
 */
export const revealText = (q) =>
  `${symbolText(q.symbol)} · ${t('bass.reveal', { name: localName(q.bassName), role: t('bass.roles.' + q.role) })}`;

/**
 * End of a session: score, detail by role, best score of the level kept.
 * @param {{s: module:ear-bass~BassSettings, right: number, asked: number, mine: module:ear~EarStats, full: boolean}} r
 *   `full`: the session went to its end (a best score counts).
 * @param {function(): void} again
 */
export function renderEnd(r, again) {
  if (r.full) setMeta({ earBassBest: recordBest(best(), r.s, r.right, r.asked) });
  const rows = ROLES.filter((k) => r.mine[k])
    .map((k) => {
      const x = r.mine[k];
      return `<div class="opt-row ear-row"><span>${esc(t('bass.roles.' + k))}</span><span class="ear-rate${x.right < x.asked ? ' ko' : ''}">${x.right} / ${x.asked}</span></div>`;
    })
    .join('');
  app.innerHTML = `${header(t('bass.title'), t('ear.done'))}
  <section class="opt">
    ${r.asked ? `<p class="ear-total">${esc(t('ear.score', { right: r.right, n: r.asked }))}</p>` : ''}
    ${rows ? `<div class="opt-group">${rows}</div>` : ''}
    <button type="button" class="btn primary wide" id="earAgain">${esc(t('ear.again'))}</button>
    <button type="button" class="btn wide" id="earSettings">${esc(t('ear.settings'))}</button>
  </section>`;
  app.querySelector('#back').addEventListener('click', backToList);
  app.querySelector('#earSettings').addEventListener('click', backToList);
  app.querySelector('#earAgain').addEventListener('click', again);
}
