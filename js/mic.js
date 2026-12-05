/**
 * @module mic
 * @description
 * **Microphone** (2.32): the pitch sung, frame after frame, for the fixed
 * bass module. Browser glue around the pure {@link module:pitch-detect|pitch-detect}.
 *
 * The voice goes through the shared audio context to an analyser, never to
 * the speakers. Every {@link FRAME_MS} ms, the last {@link FRAME} samples are
 * read (the frames overlap) and their pitch detected. The pitch is raw:
 * {@link module:pitch-detect.smoothPitch|smoothPitch} steadies it. The browser's echo cancellation, noise suppression
 * and gain control are turned off: they bend a sung note.
 */

import { getAudioContext } from './audio.js';
import { detectVoice, midiOfFreq } from './pitch-detect.js';

/** Time between two frames (ms). */
const FRAME_MS = 50;

/**
 * Samples read: about 170 ms at 48 kHz. The detection looks at the newest
 * half (85 ms), and at all of it for a low note (2.32.4). They are averaged
 * two by two first: a voice needs no more than half the sample rate.
 */
const FRAME = 8192;

/**
 * A running microphone.
 * @typedef {Object} Mic
 * @property {function(): void} stop Stops listening and releases the microphone.
 */

/**
 * Whether the browser can listen at all.
 * @returns {boolean}
 */
export function micSupported() {
  return !!(
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia
  );
}

/**
 * Starts listening. The browser asks for permission the first time.
 * @param {function(?number, number): void} onFrame Pitch of each frame (MIDI with a
 *   fraction, `null` for silence or no pitch) and its time (ms).
 * @returns {Promise.<Mic>} Rejected if the microphone is refused or missing.
 */
export async function startMic(onFrame) {
  if (!micSupported()) throw new Error('no microphone');
  const ctx = getAudioContext();
  if (!ctx) throw new Error('no audio');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = FRAME;
  source.connect(analyser);
  const buf = new Float32Array(FRAME);
  const half = new Float32Array(FRAME / 2);
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    for (let i = 0; i < half.length; i++) half[i] = (buf[2 * i] + buf[2 * i + 1]) / 2;
    const p = detectVoice(half, ctx.sampleRate / 2);
    onFrame(p ? midiOfFreq(p.freq) : null, performance.now());
  }, FRAME_MS);
  return {
    stop() {
      clearInterval(timer);
      source.disconnect();
      stream.getTracks().forEach((tr) => tr.stop());
    },
  };
}
