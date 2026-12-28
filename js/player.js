/**
 * @module player
 * @description
 * **Plays the recording of a transcription** (2.48), slower or faster with the pitch kept. Today an
 * audio file, through the browser's own `<audio>` element (never added to the page): it reads the file
 * bit by bit, so a long recording takes no memory, and it goes on with the screen locked.
 *
 * What a player offers is the same whatever plays the sound, so that everything above it does not know
 * what it is: {@link Player}. Loops are not here but in
 * {@link module:ui/transcription/deck|the deck}: no player does them by itself.
 */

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
