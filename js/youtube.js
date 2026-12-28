/**
 * @module youtube
 * @description
 * **What the YouTube player says** (2.50), read with care. The player lives in a frame of its own and is
 * driven by messages: no script from YouTube ever runs in Inkline. The form of these messages is not
 * documented, and they come from outside: each value is checked here, and anything unknown is ignored.
 *
 * Pure module: the frame itself is in {@link module:player.youtubePlayer|player}.
 */

import { clamp, oneLine } from './util.js';
import { TIME_MAX } from './transcription.js';

/** The only origin the app may show or listen to. */
export const YT_HOST = 'https://www.youtube-nocookie.com';

/** Longest message read: a normal one is a few thousand characters. */
const MESSAGE_MAX = 200000;

/** Time given to the player to reach the place asked (ms). */
const AIM_MAX = 1500;

/**
 * What a message says. Only what it holds is there.
 * @typedef {Object} Report
 * @property {number} [error] Code of the refusal.
 * @property {number} [state] -1 not started, 0 ended, 1 playing, 2 paused, 3 loading, 5 ready.
 * @property {number} [pos] Position (ms).
 * @property {number} [dur] Length (ms).
 * @property {number} [rate] Real speed.
 * @property {string} [title] Title of the video. Shown, never stored: it is not ours to keep.
 */

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Reads a message of the player.
 * @param {*} data
 * @returns {?Report} `null`: not a message of the player.
 */
export function readReport(data) {
  if (typeof data !== 'string' || data.length > MESSAGE_MAX) return null;
  let d;
  try {
    d = JSON.parse(data);
  } catch {
    return null;
  }
  if (!d || typeof d !== 'object' || typeof d.event !== 'string') return null;
  /** @type {Report} */
  const out = {};
  if (d.event === 'onError') {
    out.error = isNum(d.info) ? d.info : 0;
    return out;
  }
  const i = d.event === 'onStateChange' ? { playerState: d.info } : d.info;
  if (!i || typeof i !== 'object') return out;
  if ([-1, 0, 1, 2, 3, 5].includes(i.playerState)) out.state = i.playerState;
  if (isNum(i.currentTime)) out.pos = clamp(i.currentTime * 1000, 0, TIME_MAX);
  if (isNum(i.duration) && i.duration > 0) out.dur = Math.min(TIME_MAX, i.duration * 1000);
  if (isNum(i.playbackRate) && i.playbackRate > 0) out.rate = clamp(i.playbackRate, 0.1, 4);
  const title = i.videoData && typeof i.videoData === 'object' ? oneLine(i.videoData.title, 200) : '';
  if (title) out.title = title;
  return out;
}

/**
 * Is a position from after the last jump? Reports already on their way still tell the old place.
 * @param {?{pos: number, at: number}} aim Place asked and when, `null`: no jump under way.
 * @param {number} pos Position received (ms).
 * @param {number} now
 * @param {number} rate
 * @returns {boolean}
 */
export function landed(aim, pos, now, rate) {
  if (!aim || now - aim.at > AIM_MAX) return true;
  return pos >= aim.pos - 1000 && pos <= aim.pos + (now - aim.at) * rate + 400;
}

/**
 * Address of the player for a video.
 * @param {string} vid
 * @param {string} origin Site that shows it: the player only answers to this one.
 * @param {string} lang
 * @returns {string}
 */
export function playerUrl(vid, origin, lang) {
  const query = new URLSearchParams({
    enablejsapi: '1',
    playsinline: '1',
    rel: '0',
    fs: '0', // full screen would hide the passages
    hl: lang,
    origin,
  });
  return `${YT_HOST}/embed/${encodeURIComponent(vid)}?${query}`;
}
