/**
 * @module ui/transcription/deck
 * @description
 * **The recording being played** (2.48): one at a time in the whole app, whatever screen shows it (the
 * editing table, or the dock above a note being written).
 *
 * It holds what must outlive a redraw: the player, the position, the region selected, a start mark
 * waiting for its end. The block itself is looked up at every use ({@link current}): undo replaces the
 * blocks of the note.
 *
 * Screens listen with {@link onDeck}: `change` means "draw again", `wave` that the waveform is there, `time` means that only the position
 * or the playing state may have moved (several times a second: nothing is rebuilt, a press in progress
 * would be lost).
 *
 * ## Loop
 *
 * A timer is set for the end of the passage ({@link module:transcription.loopStep|loopStep}), set again
 * at every report of the player. Moving out of the passage by hand stops the loop: pulling the user
 * back would be worse.
 */

import { clamp } from '../../util.js';
import { t, locale } from '../../i18n.js';
import { state, touch, saveArrangement } from '../state.js';
import { getMeta, loadSound, savePeaks, setMeta } from '../../storage.js';
import { soundPeaks } from '../../sounds.js';
import { filePlayer, youtubePlayer } from '../../player.js';
import { isSeen, videoBox } from './screen.js';
import { pushSnapshot, popSnapshot } from '../../history.js';
import { bindLockScreen } from '../../metro-engine.js';
import * as audio from '../../audio.js';
import {
  REGION_MIN,
  addRegion,
  loopStep,
  moveEdge,
  positionAt,
  removeRegion,
  setLoop,
  setRate,
} from '../../transcription.js';

/** Way back of the "back" button (ms). */
export const BACK = 2000;

/** What is heard before the end of a passage that was just moved (ms). */
const TAIL = 1500;

/** Snapshots a note keeps (js/history.js). */
const UNDO_MAX = 80;

/**
 * State of the deck.
 *
 * `none`: no source chosen. For a video: `consent`, the user has not accepted YouTube yet; `offline`;
 * `refused`, YouTube will not play it here; `silent`, its player does not answer. `sel`: region selected. `from`: start mark waiting for its end.
 * `scrub`: position under the finger. `docked`: kept above the note. `write`: staff to open
 * there. `edits`: changes made here, that undo may take back (never those made elsewhere in the note).
 * @type {{
 *   noteId: ?string, blockId: ?string,
 *   status: ('none'|'loading'|'ready'|'missing'|'broken'|'consent'|'offline'|'refused'|'silent'),
 *   sel: ?string, from: ?number, scrub: ?number, docked: boolean, write: ?string, edits: number
 * }}
 */
export const D = {
  noteId: null,
  blockId: null,
  status: 'none',
  sel: null,
  from: null,
  scrub: null,
  docked: false,
  write: null,
  edits: 0,
};

/** Waveform of the recording, `null` until it is known. @type {?Uint8Array} */
let wave = null;

/** @type {?module:player~Player} */
let player = null;
/** Fingerprint of the file, or id of the video, that the player holds or is being given. */
let held = null;
/** Position without a player (ms). */
let resting = 0;
/** Play as soon as the file is there. */
let eager = false;
/** See loopStep. */
let jumpedAt = null;
let timer = null;

/** @type {Array.<function(string): void>} */
const listeners = [];

/**
 * Listens to the deck.
 * @param {function(string): void} fn `change`, `wave` or `time`.
 */
export function onDeck(fn) {
  listeners.push(fn);
}

/** @param {'change'|'wave'|'time'} what */
const tell = (what) => listeners.forEach((fn) => fn(what));

/** Tells that the position or a time moved. */
export const tellTime = () => tell('time');
/** Tells that everything must be drawn again. */
export const tellChange = () => tell('change');

/**
 * The note of the deck.
 * @returns {?module:model~Note}
 */
export const noteOfDeck = () => (D.noteId && state.notes[D.noteId]) || null;

/**
 * The block of the deck, as it is now.
 * @returns {?module:transcription~TranscriptionBlock} `null` if it was deleted.
 */
export function current() {
  const n = noteOfDeck();
  const b = n && n.blocks.find((x) => x.id === D.blockId);
  return b && b.type === 'transcription' ? b : null;
}

/**
 * The region selected.
 * @returns {module:transcription~Region|undefined}
 */
export const selected = () => current()?.regions.find((g) => g.id === D.sel);

/** The region that loops. */
const looping = () => {
  const b = current();
  return b && b.regions.find((g) => g.id === b.loopId);
};

// ---------- Opening ----------

/**
 * Puts a transcription on the deck. The same one goes on playing.
 * @param {string} noteId
 * @param {string} blockId
 */
export function openDeck(noteId, blockId) {
  if (D.noteId === noteId && D.blockId === blockId) return loadSource();
  closeDeck();
  D.noteId = noteId;
  D.blockId = blockId;
  D.edits = 0;
  const loop = looping();
  if (loop) {
    D.sel = loop.id;
    resting = loop.a;
  }
  loadSource();
}

/** Takes the recording off: sound stopped, everything forgotten. */
export function closeDeck() {
  dropPlayer();
  Object.assign(D, {
    noteId: null,
    blockId: null,
    status: 'none',
    sel: null,
    from: null,
    docked: false,
    write: null,
  });
  resting = 0;
}

/** Frees the player. */
function dropPlayer() {
  clearTimeout(timer);
  if (player) {
    player.close();
    bindLockScreen(); // back to the metronome
  }
  player = null;
  held = null;
  wave = null;
  eager = false;
  jumpedAt = null;
  D.scrub = null;
}

/** Opens the source of the block, if it is not the one already there. */
export async function loadSource() {
  const src = current()?.src;
  if (src && held === idOf(src) && D.status !== 'missing') return;
  resting = position();
  const wasEager = eager;
  dropPlayer();
  eager = wasEager;
  D.status = src ? 'loading' : 'none';
  if (!src) return tell('change');
  if (src.kind === 'youtube') return openVideo(src.vid);
  held = src.file;
  tell('change');
  const sound = await loadSound(src.file);
  // Something else was put on the deck meanwhile.
  if (held !== src.file || player) return;
  if (!sound) {
    D.status = 'missing';
    return tell('change');
  }
  player = filePlayer(sound.blob, report);
  player.setRate(current()?.rate || 1);
  player.seek(resting);
  D.status = 'ready';
  if (eager) play();
  wave = sound.peaks || null;
  tell('change');
  if (!wave) drawWave(sound);
}

/** What tells a source from another. */
const idOf = (src) => (src.kind === 'youtube' ? src.vid : src.file);

/** @returns {boolean} The recording is a video. */
export const isVideo = () => current()?.src?.kind === 'youtube';

/** Title that the video gives itself, for display only. */
export const videoTitle = () => (player && D.status === 'ready' ? player.title() : '');

/**
 * Opens a video. Nothing is asked of YouTube before the user has accepted it, once.
 * @param {string} vid
 */
function openVideo(vid) {
  const why = !getMeta().youtube ? 'consent' : navigator.onLine === false ? 'offline' : null;
  if (why) {
    D.status = why;
    return tell('change');
  }
  held = vid;
  player = youtubePlayer(
    vid,
    videoBox(),
    { title: t('trans.video'), lang: locale().slice(0, 2) },
    reportVideo,
  );
  player.setRate(current()?.rate || 1);
  player.seek(resting);
  if (eager) player.play();
  tell('change');
}

/** The user accepts to use YouTube: asked once, taken back in the Settings. */
export function acceptYoutube() {
  setMeta({ youtube: true });
  retry();
}

/** Opens the source again after a failure. */
export function retry() {
  resting = position();
  dropPlayer();
  loadSource();
}

/**
 * An event of the video.
 * @param {string} type
 */
function reportVideo(type) {
  if (type === 'error') {
    resting = position();
    dropPlayer();
    held = current()?.src?.vid; // refused: not asked again at every drawing
    D.status = 'refused';
    return tell('change');
  }
  if (type === 'ready' || type === 'silent') {
    D.status = type;
    return tell('change');
  }
  // YouTube: nothing may play unseen.
  if (player.sample().playing && !isSeen()) player.pause();
  else report(type);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && isVideo()) pause();
});
addEventListener('online', () => {
  if (D.status === 'offline') retry();
});

/**
 * Works out the waveform of a sound just opened, once: it is then kept with the file.
 * @param {module:storage~SoundFile} sound
 */
async function drawWave(sound) {
  const peaks = await soundPeaks(sound.blob, current()?.src?.dur || 0);
  await savePeaks(sound.id, peaks);
  if (held !== sound.id) return;
  wave = peaks;
  tell('wave');
}

/**
 * Waveform of the recording.
 * @returns {?Uint8Array} `null`: not known yet, or never (video, file that cannot be read).
 */
export const peaks = () => (wave && wave.length ? wave : null);

/**
 * An event of the player.
 * @param {string} type
 */
function report(type) {
  if (type === 'error') {
    D.status = 'broken';
    return tell('change');
  }
  const loop = looping();
  // The passage goes to the very end of the recording: no report comes after it.
  if (type === 'ended' && loop && D.scrub === null) {
    jumpedAt = performance.now();
    player.seek(loop.a);
    player.play().catch(() => {});
  } else step();
  tell('time');
}

/** Goes back to the start of the passage when it is time, or waits for it. */
function step() {
  clearTimeout(timer);
  const loop = looping();
  if (!loop || !player || D.scrub !== null) return;
  const next = loopStep(loop, player.sample(), performance.now(), jumpedAt);
  jumpedAt = next.jumpedAt;
  if (next.jump !== undefined) player.seek(next.jump);
  else if (next.wait !== null) timer = setTimeout(step, next.wait);
}

// ---------- Reading ----------

/** @returns {boolean} The sound can be played. */
export const canPlay = () => D.status === 'ready';

/** @returns {boolean} Playing, or about to. */
export const isPlaying = () => !!player && player.wanted();

/**
 * Position now, or under the finger.
 * @returns {number} (ms)
 */
export function position() {
  if (D.scrub !== null) return D.scrub;
  return player ? positionAt(player.sample(), performance.now()) : resting;
}

/**
 * Length of the recording; without it, enough to see every passage.
 * @returns {number} (ms)
 */
export function length() {
  const b = current();
  const known = (player && player.length()) || (b && b.src && b.src.dur);
  return known || Math.max(60000, ...(b ? b.regions : []).map((g) => g.b + 5000));
}

/**
 * The passage at a time, the shortest if there are several.
 * @param {number} at (ms)
 * @returns {module:transcription~Region|undefined}
 */
export function regionAt(at) {
  return current()
    ?.regions.filter((g) => g.a <= at && at < g.b)
    .sort((p, q) => p.b - p.a - (q.b - q.a))[0];
}

// ---------- Playing ----------

/** Starts the sound. A staff or a chart being played stops. */
export function play() {
  if (!player) {
    eager = D.status === 'loading';
    return;
  }
  audio.stop();
  const loop = looping();
  const at = position();
  if (loop && (at < loop.a || at >= loop.b)) go(loop.a);
  else if (at >= length() - 50) go(0);
  player.play().catch(() => tell('time')); // refused by the browser: the button shows it
  if (!isVideo()) lockScreen();
  tell('time');
}

/** Pauses the sound. */
export function pause() {
  eager = false;
  if (player) player.pause();
}

/** Play or pause. */
export const toggle = () => (isPlaying() ? pause() : play());

/** Moves the player, or the position it will start from. */
function go(ms) {
  resting = clamp(ms, 0, length());
  jumpedAt = null;
  if (player) player.seek(resting);
}

/**
 * Goes to a time chosen by the user. Out of the passage that loops, the loop stops.
 * @param {number} ms
 */
export function seek(ms) {
  const loop = looping();
  go(ms);
  if (loop && (resting < loop.a || resting >= loop.b)) {
    setLoop(current(), null);
    keep();
    tell('change');
  }
  step();
  tell('time');
}

/** Two seconds back, not before the start of the passage that loops. */
export function back() {
  const loop = looping();
  const at = position();
  seek(loop && at >= loop.a ? Math.max(loop.a, at - BACK) : at - BACK);
}

/** Lock screen: the name of the recording, and its buttons instead of those of the metronome. */
function lockScreen() {
  const b = current();
  bindLockScreen({
    title: b.title || (b.src && b.src.name) || t('trans.kind'),
    play,
    pause,
    back,
  });
}

// ---------- Changes ----------

/** Saves what is not a change of the music: speed and loop. */
const keep = () => saveArrangement(noteOfDeck());

/** One more change that undo can take back here. */
export function countEdit() {
  D.edits = Math.min(UNDO_MAX, D.edits + 1);
}

/**
 * Changes the block, so that it can be undone.
 * @param {function(module:transcription~TranscriptionBlock): void} fn
 */
export function edit(fn) {
  const n = noteOfDeck();
  const b = current();
  if (!b) return;
  pushSnapshot(n);
  countEdit();
  fn(b);
  touch(n);
  tell('change');
}

/** Takes back the last change made here. The speed is a setting: it stays. */
export function undo() {
  const n = noteOfDeck();
  if (!D.edits) return;
  D.edits--;
  const { rate = 1 } = current();
  if (!popSnapshot(n)) return;
  const b = current();
  if (b) setRate(b, rate);
  if (!selected()) D.sel = null;
  touch(n);
  loadSource(); // the file may have been the change
  step();
  tell('change');
}

/**
 * Sets the speed.
 * @param {number} rate
 * @param {boolean} [sliding] A finger is still on it: nothing is drawn again under it.
 */
export function changeRate(rate, sliding = false) {
  const b = current();
  setRate(b, rate);
  if (player) player.setRate(b.rate || 1);
  keep();
  step();
  tell(sliding ? 'time' : 'change');
}

/**
 * Selects a region, or none. The loop follows: it is always the one of the passage shown.
 * @param {?string} id
 */
export function select(id) {
  const loop = looping();
  D.sel = id;
  D.from = null;
  if (loop && loop.id !== id) {
    setLoop(current(), id);
    keep();
    const next = looping();
    const at = position();
    if (next && (at < next.a || at >= next.b)) go(next.a);
    step();
  }
  tell('change');
}

/**
 * Loops a region from its start, or stops looping.
 * @param {?string} id
 */
export function loopOn(id) {
  const b = current();
  setLoop(b, id);
  keep();
  const loop = looping();
  if (loop) {
    D.sel = loop.id;
    D.from = null;
    const at = position();
    if (at < loop.a || at >= loop.b) go(loop.a);
    play();
  }
  step();
  tell('change');
}

/**
 * Plays a passage in a loop, from its start.
 * @param {string} id
 */
export function playRegion(id) {
  const g = current()?.regions.find((x) => x.id === id);
  if (!g) return;
  go(g.a);
  loopOn(id);
}

/** Marks the start of a new passage, here. */
export function markStart() {
  D.sel = null;
  if (looping()) setLoop(current(), null);
  D.from = position();
  tell('change');
}

/** Forgets the start mark. */
export function markCancel() {
  D.from = null;
  tell('change');
}

/** Ends the passage started: it is selected and loops at once. Too short, it goes on: a double tap. */
export function markEnd() {
  if (D.from === null || Math.abs(position() - D.from) < REGION_MIN) return;
  const from = D.from;
  const to = position();
  let made;
  edit((b) => {
    made = addRegion(b, from, to);
    setLoop(b, made.id);
    D.sel = made.id;
    D.from = null;
  });
  go(made.a);
  step();
  tell('change');
}

/**
 * Deletes a region.
 * @param {string} id
 */
export function deleteRegion(id) {
  if (D.sel === id) D.sel = null;
  edit((b) => removeRegion(b, id));
  step();
}

/**
 * Moves one end of a region by a step, and lets it be heard.
 * @param {'a'|'b'} edge
 * @param {number} by (ms)
 */
export function nudgeEdge(edge, by) {
  const g = selected();
  if (!g) return;
  edit((b) => moveEdge(b, g.id, edge, Math.min(length(), g[edge] + by)));
  hearEdge(edge);
}

/**
 * After an end was moved: plays from the new start, or a little before the new end.
 * @param {'a'|'b'} edge
 */
export function hearEdge(edge) {
  const g = selected();
  if (!g || !isPlaying()) return step();
  go(edge === 'a' ? g.a : Math.max(g.a, g.b - TAIL));
  step();
}

// A staff, a chart or an exercise is played: one thing at a time.
audio.onPlaybackStart(pause);
