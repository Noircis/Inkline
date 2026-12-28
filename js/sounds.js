/**
 * @module sounds
 * @description
 * **Bringing an audio file into the notebook** (2.48): checked, given a fingerprint, then copied into
 * the `audio` store ({@link module:storage.saveSound|saveSound}). It works whole or not at all: a file
 * that is refused leaves nothing behind.
 *
 * The fingerprint is the id of the file: the same recording used in three notes is stored once, and
 * chosen again after a backup is restored, it is recognized whatever its name.
 *
 * Of a video (2.52), only the sound is kept, as it is: {@link module:mp4}.
 */

import { saveSound } from './storage.js';
import { probeAudio } from './player.js';
import { VideoError, isMp4, soundOf } from './mp4.js';
import { addPeaks, mp3Slices, packPeaks } from './waveform.js';

/** Largest sound accepted (bytes): of a video, only the sound counts. */
export const SOUND_MAX = 100 * 1024 * 1024;

/** Room left free on the device, so that the notes can still be written (bytes). */
const ROOM_KEPT = 20 * 1024 * 1024;

/** Longest file name kept. */
const NAME_MAX = 200;

/** Why a file is refused: `size`, `room`, `format`, `store`, or for a video `mute` or `video`. */
export class SoundError extends Error {
  /**
   * @param {'size'|'room'|'format'|'store'|'mute'|'video'} why
   * @param {number} [left] Room left (bytes), for `room`.
   * @param {number} [size] Room needed (bytes), for `room`.
   */
  constructor(why, left = 0, size = 0) {
    super(why);
    this.why = why;
    this.left = left;
    this.size = size;
  }
}

/**
 * Fingerprint of a file: the start of its SHA-256, 32 letters and digits.
 * @param {ArrayBuffer} bytes
 * @returns {Promise<string>}
 */
export async function fingerprint(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Room left for the app (bytes), as the browser tells it.
 * @returns {Promise<number>} `Infinity` if it does not say.
 */
async function roomLeft() {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    return Math.max(0, quota - usage - ROOM_KEPT);
  } catch (e) {
    return Infinity;
  }
}

/**
 * What is kept of a file: itself, or the sound of a video.
 * @param {File} file
 * @returns {Promise<Blob>}
 * @throws {SoundError}
 */
async function soundIn(file) {
  const read = async (from, to) => new Uint8Array(await file.slice(from, to).arrayBuffer());
  const video = file.type.startsWith('video/');
  try {
    if (isMp4(await read(0, 8))) {
      const found = await soundOf(file.size, read, SOUND_MAX);
      if (!found) return file;
      if (found.bytes > SOUND_MAX) throw new SoundError('size');
      return new Blob([found.file], { type: 'audio/mp4' });
    }
  } catch (e) {
    if (e instanceof SoundError) throw e;
    // A sound file with other tables than those of a video: the browser says if it can play it.
    if (file.type.startsWith('audio/')) return file;
    throw new SoundError(e instanceof VideoError ? e.why : 'store');
  }
  if (video) throw new SoundError('video'); // never kept whole
  return file;
}

/**
 * Copies a file into the notebook.
 * @param {File} file
 * @param {function(Blob): Promise<number>} [probe] Length of a sound (ms), 0 if it cannot be read.
 * @returns {Promise<module:transcription~Source>} The source to put in the block.
 * @throws {SoundError} Refused: nothing was stored.
 */
export async function importSound(file, probe = probeAudio) {
  const sound = await soundIn(file);
  if (sound.size > SOUND_MAX) throw new SoundError('size');
  const left = await roomLeft();
  if (sound.size > left) throw new SoundError('room', left, sound.size);
  const dur = await probe(sound);
  if (!dur) throw new SoundError('format');
  const name = file.name.slice(0, NAME_MAX);
  let id;
  try {
    const bytes = await sound.arrayBuffer();
    id = await fingerprint(bytes);
    // A copy, not the file of the phone: that one may be moved or deleted.
    const blob = new Blob([bytes], { type: sound.type });
    await saveSound({ id, name, size: sound.size, added: Date.now(), blob });
  } catch (e) {
    if (e && /** @type {Error} */ (e).name === 'QuotaExceededError')
      throw new SoundError('room', left, sound.size);
    throw new SoundError('store');
  }
  return { kind: 'audio', file: id, name, size: sound.size, dur };
}

/** Piece of an mp3 decoded at once (bytes): about 40 s of music. */
const SLICE = 1024 * 1024;
/** Longest file of another kind: it is decoded whole, 20 MB of memory per minute (ms). */
const WHOLE_MAX = 600000;
/** Samples per second kept: enough for the shape of the sound. */
const RATE = 8000;

/**
 * Works out the waveform of a sound file.
 * @param {Blob} blob
 * @param {number} dur Its length (ms).
 * @returns {Promise<Uint8Array>} See {@link module:waveform}. Empty: too long, or not readable.
 */
export async function soundPeaks(blob, dur) {
  const peaks = [];
  try {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const slices = mp3Slices(bytes, SLICE);
    if (!slices.length) {
      if (!dur || dur > WHOLE_MAX) return new Uint8Array(0);
      slices.push({ from: 0, to: bytes.length, at: 0 });
    }
    const ctx = new OfflineAudioContext(1, 1, RATE);
    for (const s of slices) {
      const sound = await ctx.decodeAudioData(bytes.slice(s.from, s.to).buffer);
      addPeaks(peaks, sound.getChannelData(0), RATE, s.at);
    }
  } catch (e) {
    return new Uint8Array(0);
  }
  return packPeaks(peaks);
}
