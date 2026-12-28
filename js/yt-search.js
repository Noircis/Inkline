/**
 * @module yt-search
 * @description
 * **Searching YouTube** (2.51), through Google's official service and the user's own key. A search leaves
 * only when it is confirmed, never while typing: a key has a small number of them a day.
 *
 * The key travels in a header, never in an address, where histories and logs would keep it.
 */

import { readFailure, readResults, searchUrl } from './youtube.js';

/** Time given to the service (ms). */
const WAIT_MAX = 12000;
/** Longest answer read: a normal one is a few kilobytes. */
const ANSWER_MAX = 500000;

/**
 * Searches videos.
 * @param {string} query
 * @param {string} key
 * @param {string} lang
 * @returns {Promise.<{found: Array.<module:youtube~Video>, why: string}>} `why`: empty, or `offline`, `key`,
 *   `quota`, `failed`.
 */
export async function searchVideos(query, key, lang) {
  const none = (why) => ({ found: [], why });
  if (navigator.onLine === false) return none('offline');
  try {
    const res = await fetch(searchUrl(query, lang), {
      headers: { 'X-Goog-Api-Key': key },
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(WAIT_MAX),
    });
    const text = await res.text();
    if (text.length > ANSWER_MAX) return none('failed');
    return res.ok ? { found: readResults(text), why: '' } : none(readFailure(res.status, text));
  } catch {
    return none('failed');
  }
}
