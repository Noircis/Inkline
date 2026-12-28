/**
 * @module player
 * @description
 * **Plays the recording of a transcription** (2.48), slower or faster with the pitch kept: a YouTube
 * video ({@link youtubePlayer}, 2.50) or an audio file, through the browser's own `<audio>` element (never added to the page): it reads the file
 * bit by bit, so a long recording takes no memory, and it goes on with the screen locked.
 *
 * What a player offers is the same whatever plays the sound, so that everything above it does not know
 * what it is: {@link Player}. Loops are not here but in
 * {@link module:ui/transcription/deck|the deck}: no player does them by itself.
 */

import { positionAt } from './transcription.js';
import { YT_HOST, landed, playerUrl, readReport } from './youtube.js';

/**
 * A player. Times are in milliseconds.
 * @typedef {Object} Player
 * @property {function(): Promise<void>} play
 * @property {function(): void} pause
 * @property {function(number): void} seek
 * @property {function(number): void} setRate
 * @property {function(): module:transcription~Sample} sample Where it is now.
 * @property {function(): boolean} wanted Playing, or about to (loading, going back).
 * @property {function(): number} length Length of the recording, 0 if unknown.
 * @property {function(): string} title Title the recording gives itself, empty if unknown.
 * @property {function(): void} close Frees everything. The player is not used after that.
 */

/** Events of the element that mean "ask again where it is". */
const REPORTS = [
  'timeupdate',
  'seeked',
  'playing',
  'pause',
  'ratechange',
  'waiting',
  'durationchange',
  'ended',
];

/** Time given to a file to show it can be read (ms). */
const PROBE_MAX = 15000;

/**
 * Opens an audio file.
 * @param {Blob} blob
 * @param {function(string): void} report Called at each event: `ended`, `error`, or another one.
 * @returns {Player}
 */
export function filePlayer(blob, report) {
  const url = URL.createObjectURL(blob);
  const el = new Audio();
  el.preload = 'auto';
  el.preservesPitch = true;
  el.src = url;
  const tell = (e) => report(e.type);
  [...REPORTS, 'error'].forEach((name) => el.addEventListener(name, tell));
  return {
    play: () => el.play(),
    pause: () => el.pause(),
    seek: (ms) => {
      el.currentTime = ms / 1000;
    },
    setRate: (rate) => {
      // Both: loading a file sets the speed back to the default one.
      el.defaultPlaybackRate = rate;
      el.playbackRate = rate;
    },
    sample: () => ({
      pos: el.currentTime * 1000,
      at: performance.now(),
      rate: el.playbackRate,
      playing: !el.paused && !el.ended && !el.seeking && el.readyState >= 3,
    }),
    wanted: () => !el.paused && !el.ended,
    length: () => (Number.isFinite(el.duration) ? el.duration * 1000 : 0),
    title: () => '',
    close: () => {
      [...REPORTS, 'error'].forEach((name) => el.removeEventListener(name, tell));
      el.pause();
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(url);
    },
  };
}

/**
 * Can the browser play this file, and how long is it?
 * @param {Blob} blob
 * @returns {Promise<number>} Length (ms), 0 if it cannot be read.
 */
export function probeAudio(blob) {
  const url = URL.createObjectURL(blob);
  const el = new Audio();
  el.preload = 'metadata';
  return new Promise((resolve) => {
    const end = (ms) => {
      clearTimeout(timer);
      el.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(ms);
    };
    const timer = setTimeout(() => end(0), PROBE_MAX);
    el.onloadedmetadata = () => end(Number.isFinite(el.duration) ? Math.round(el.duration * 1000) : 0);
    el.onerror = () => end(0);
    el.src = url;
  });
}

/** Time given to the YouTube player to answer (ms). */
const ANSWER_MAX = 10000;
/** Time given to it to start: a browser may refuse to start a sound by itself (ms). */
const START_MAX = 6000;

/**
 * Opens a YouTube video in a frame, driven by messages.
 *
 * - Before the first start, a jump would start the video: the place is kept, and asked at the start.
 * - After a jump, the reports already on their way still tell the old place: they are left out.
 * - The buttons of YouTube stay usable: what they do is reported like the rest.
 *
 * Reports: `ready` once it answers, `silent` if it does not, `error` if the video is refused.
 * @param {string} vid
 * @param {HTMLElement} box Where to show it. The frame must not be moved: that would load it again.
 * @param {{title: string, lang: string}} names
 * @param {function(string): void} report
 * @returns {Player}
 */
export function youtubePlayer(vid, box, names, report) {
  const frame = document.createElement('iframe');
  frame.title = names.title;
  frame.allow = 'autoplay; encrypted-media';
  frame.referrerPolicy = 'strict-origin-when-cross-origin'; // without it, YouTube refuses to play
  frame.src = playerUrl(vid, location.origin, names.lang);
  box.replaceChildren(frame);

  let heard = false;
  let begun = false;
  let want = false;
  let rate = 1;
  let dur = 0;
  let title = '';
  let state = -1;
  let aim = null;
  let startTimer = null;
  let at = { pos: 0, at: performance.now(), rate: 1 };

  const post = (o) =>
    frame.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...o }), YT_HOST);
  const ask = (func, ...args) => post({ event: 'command', func, args });
  const hello = setInterval(() => post({ event: 'listening' }), 250);
  const silent = setTimeout(() => report('silent'), ANSWER_MAX);

  /** Starts for good, at the place and speed kept. */
  const start = () => {
    if (!begun && at.pos > 0) {
      aim = { pos: at.pos, at: performance.now() };
      ask('seekTo', at.pos / 1000, true);
    }
    ask('setPlaybackRate', rate);
    ask('playVideo');
    clearTimeout(startTimer);
    startTimer = setTimeout(() => {
      if (state === 1 || state === 3) return;
      want = false;
      report('pause');
    }, START_MAX);
  };

  /** First answer: the player is there. */
  const greet = () => {
    heard = true;
    clearInterval(hello);
    clearTimeout(silent);
    ['onReady', 'onStateChange', 'onError', 'onPlaybackRateChange'].forEach((x) =>
      ask('addEventListener', x),
    );
    report('ready');
    if (want) start();
  };

  const onState = (next) => {
    state = next;
    if (next === 1) {
      begun = true;
      want = true;
    }
    if (next === 0 || next === 2) want = false;
  };

  const listen = (e) => {
    if (e.origin !== YT_HOST || e.source !== frame.contentWindow) return;
    const r = readReport(e.data);
    if (!r) return;
    if (r.error !== undefined) return report('error');
    if (!heard) greet();
    const now = performance.now();
    const was = state;
    const learnt = (r.dur && Math.abs(r.dur - dur) > 1000) || (r.title && r.title !== title);
    if (r.dur) dur = r.dur;
    if (r.title) title = r.title;
    if (learnt) report('ready');
    if (r.state !== undefined) onState(r.state);
    // Before the start, the player is at 0 whatever place was chosen.
    if (r.pos !== undefined && begun && landed(aim, r.pos, now, at.rate)) {
      aim = null;
      at = { pos: r.pos, at: now, rate: at.rate };
    } else if (state !== was) at = { ...at, at: now };
    if (r.rate) at = { ...at, pos: positionAt(sample(), now), at: now, rate: r.rate };
    report(state === 0 && was !== 0 ? 'ended' : 'timeupdate');
  };

  const sample = () => ({ ...at, playing: state === 1 && !aim });

  addEventListener('message', listen);
  return {
    play: async () => {
      want = true;
      if (heard) start();
      report('play');
    },
    pause: () => {
      want = false;
      ask('pauseVideo');
      report('pause');
    },
    seek: (ms) => {
      const now = performance.now();
      at = { ...at, pos: ms, at: now };
      if (!begun) return;
      aim = { pos: ms, at: now };
      ask('seekTo', ms / 1000, true);
    },
    setRate: (r) => {
      rate = r;
      if (heard) ask('setPlaybackRate', r);
    },
    sample,
    wanted: () => want,
    length: () => dur,
    title: () => title,
    close: () => {
      clearInterval(hello);
      clearTimeout(silent);
      clearTimeout(startTimer);
      removeEventListener('message', listen);
      frame.remove();
    },
  };
}
