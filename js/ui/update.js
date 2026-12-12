/**
 * @module ui/update
 * @description
 * **Update available** (2.34): a banner at the top of the app when a new
 * version has been downloaded in the background.
 *
 * The service worker (`sw.js`) preloads a new version as soon as it is
 * published, then takes over the page (`skipWaiting`, `clients.claim`): the
 * page gets a `controllerchange` event. The app on screen is still the old
 * one; reloading shows the new one, from the cache just filled. So:
 *
 * - `controllerchange` while a worker already controlled the page: the
 *   banner shows ("Reload" or ✕). On the very first visit there was none:
 *   nothing to say.
 * - The app looks for a new version when it starts, and each time it comes
 *   back to the foreground (an installed app may stay open for days).
 *
 * Reloading loses nothing: notes are saved as they are typed.
 */

import { t } from '../i18n.js';
import { esc } from '../util.js';

/** The banner, once shown. */
let bar = null;

/** Shows the banner (once). */
export function showUpdateBanner() {
  if (bar) return;
  bar = document.createElement('div');
  bar.className = 'update-bar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>${esc(t('update.available'))}</span>
    <button type="button" class="btn primary" data-update="reload">${esc(t('update.reload'))}</button>
    <button type="button" class="update-x" data-update="close" aria-label="${esc(t('update.dismiss'))}">✕</button>`;
  bar.addEventListener('click', (e) => {
    const btn = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-update]'));
    if (!btn) return;
    if (btn.dataset.update === 'reload') location.reload();
    else bar.hidden = true;
  });
  document.body.appendChild(bar);
}

/**
 * Registers the service worker and watches for new versions.
 * @param {ServiceWorkerContainer} sw `navigator.serviceWorker`.
 */
export function watchUpdates(sw) {
  // A page already controlled by a worker: a change of worker is a new version.
  const hadController = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (hadController) showUpdateBanner();
  });
  sw.register('sw.js')
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {
      /* offline unavailable, the app still works */
    });
}
