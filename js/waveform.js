/**
 * @module waveform
 * @description
 * **Waveform of a recording** (2.49), the part that needs no browser: one loudness every
 * {@link PEAK_MS} milliseconds, from 0 to 255, and what is drawn from it.
 *
 * ## Cutting an mp3
 *
 * A browser decodes a whole file at once: five minutes take more than 100 MB of memory. An mp3 is a
 * row of small independent frames, so it can be cut between two of them and decoded piece after piece.
 * {@link mp3Slices} walks from frame to frame (each header gives the size of its frame), and so knows
 * the exact time of each piece: nothing drifts along a long recording.
 */

/** Time of one peak (ms). */
export const PEAK_MS = 20;

/** Bitrates of an mp3 (kbit/s), by the code in the header: MPEG 1, then MPEG 2 and 2.5. */
const BITRATES = [
  [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
];
/** Sample rates of MPEG 1 (Hz); halved for MPEG 2, and again for 2.5. */
const RATES = [44100, 48000, 32000];

/**
 * Reads the header of an mp3 frame.
 * @param {Uint8Array} u
 * @param {number} i Place of the header.
 * @returns {?{size: number, ms: number, rate: number}} `null`: no frame starts here.
 */
function frameAt(u, i) {
  if (i + 4 > u.length || u[i] !== 0xff || (u[i + 1] & 0xe6) !== 0xe2) return null; // layer III
  const version = (u[i + 1] >> 3) & 3; // 3: MPEG 1, 2: MPEG 2, 0: MPEG 2.5
  const code = u[i + 2] >> 4;
  const rateCode = (u[i + 2] >> 2) & 3;
  if (version === 1 || code === 0 || code === 15 || rateCode === 3) return null;
  const one = version === 3;
  const rate = RATES[rateCode] / (one ? 1 : version === 2 ? 2 : 4);
  const kbit = BITRATES[one ? 0 : 1][code];
  const padding = (u[i + 2] >> 1) & 1;
  const samples = one ? 1152 : 576;
  return { size: Math.floor((samples * 125 * kbit) / rate) + padding, ms: (samples / rate) * 1000, rate };
}

/**
 * What a browser takes off the start of an mp3 (ms): the first frame when it is a card about the file
 * ("Xing" or "Info"), and the silence that the encoder says it added.
 * @param {Uint8Array} u
 * @param {number} i Place of the first frame.
 * @returns {number}
 */
function leadIn(u, i) {
  const f = frameAt(u, i);
  for (let k = i + 4; k < i + 40; k++) {
    const word = String.fromCharCode(...u.subarray(k, k + 4));
    if (word !== 'Xing' && word !== 'Info') continue;
    const delay = (u[k + 141] << 4) | (u[k + 142] >> 4);
    return f.ms + (delay ? ((delay + 529) / f.rate) * 1000 : 0); // 529: delay of any decoder
  }
  return 0;
}

/**
 * Cuts an mp3 between two frames, into pieces that can be decoded alone.
 * @param {Uint8Array} u The file.
 * @param {number} max Size of a piece (bytes), about.
 * @returns {Array.<{from: number, to: number, at: number}>} Places in the file, and time of each piece
 *   (ms). Empty: not an mp3.
 */
export function mp3Slices(u, max) {
  // The tag before the music may hold a picture: skipped, its size is in its header.
  let i = 0;
  if (u[0] === 0x49 && u[1] === 0x44 && u[2] === 0x33)
    i = 10 + ((u[6] & 127) << 21) + ((u[7] & 127) << 14) + ((u[8] & 127) << 7) + (u[9] & 127);
  const start = (at) => {
    // Two frames in a row: a lone match may be chance.
    const f = frameAt(u, at);
    return f && (at + f.size >= u.length || frameAt(u, at + f.size)) ? f : null;
  };
  const near = Math.min(u.length, i + 65536);
  while (i < near && !start(i)) i++;
  if (i >= near) return [];
  const slices = [{ from: i, to: i, at: 0 }];
  let ms = -leadIn(u, i);
  while (i < u.length) {
    const f = frameAt(u, i);
    if (!f) {
      i++; // a damaged place, or the tag of the end
      continue;
    }
    const last = slices.at(-1);
    if (i - last.from >= max) slices.push({ from: i, to: i, at: ms });
    i = Math.min(u.length, i + f.size);
    slices.at(-1).to = i;
    ms += f.ms;
  }
  return slices;
}

/**
 * Adds the peaks of decoded samples.
 * @param {Array.<number>} peaks Filled in place, from 0 to 1.
 * @param {ArrayLike.<number>} samples From -1 to 1.
 * @param {number} rate Samples per second.
 * @param {number} [at] Time of the first sample (ms).
 */
export function addPeaks(peaks, samples, rate, at = 0) {
  const each = (rate * PEAK_MS) / 1000;
  const first = Math.round(at / PEAK_MS);
  for (let k = 0; k * each < samples.length; k++) {
    let top = 0;
    const end = Math.min(samples.length, Math.round((k + 1) * each));
    for (let i = Math.round(k * each); i < end; i++) top = Math.max(top, Math.abs(samples[i]));
    peaks[first + k] = Math.max(peaks[first + k] || 0, top);
  }
}

/**
 * Peaks ready to be stored: the loudest is 255, so that a quiet recording can be read too.
 * @param {Array.<number>} peaks
 * @returns {Uint8Array}
 */
export function packPeaks(peaks) {
  const top = peaks.reduce((m, v) => Math.max(m, v || 0), 0);
  return Uint8Array.from({ length: peaks.length }, (_, i) =>
    top ? Math.round(((peaks[i] || 0) / top) * 255) : 0,
  );
}

/**
 * The loudest of a stretch of time.
 * @param {Uint8Array} peaks
 * @param {number} from (ms)
 * @param {number} to (ms)
 * @returns {number} From 0 to 1.
 */
export function loudest(peaks, from, to) {
  const first = Math.max(0, Math.floor(from / PEAK_MS));
  const end = Math.min(peaks.length, Math.max(first + 1, Math.ceil(to / PEAK_MS)));
  let top = 0;
  for (let i = first; i < end; i++) top = Math.max(top, peaks[i]);
  return top / 255;
}
