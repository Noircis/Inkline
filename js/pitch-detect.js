/**
 * @module pitch-detect
 * @description
 * **Sung pitch** (2.32): what note is sung, and was the arpeggio right? Pure
 * code, fed by {@link module:mic|mic} with the samples of the microphone.
 *
 * ## Detection
 *
 * {@link detectPitch} uses the YIN algorithm (de Cheveigné and Kawahara,
 * 2002): the period of a voice is the lag where the signal looks most like
 * itself, measured by a cumulative mean normalized difference. Quiet frames
 * (breath, room noise) and frames with no clear period give `null`.
 *
 * ## Low voices (2.32.4)
 *
 * A low voice is harder to measure: a phone microphone cuts most of its
 * fundamental, and a short window holds few of its periods. {@link detectVoice}
 * looks at a short window first; for a low or unclear note, it looks again
 * at a window twice as long, with a looser threshold. The tolerance in cents
 * stays the same at every pitch: a note out of tune is out of tune.
 *
 * ## Smoothing (2.32.1)
 *
 * A voice wavers, and a frame now and then is an octave off or noise.
 * {@link smoothPitch} keeps the last {@link SMOOTH_FRAMES} frames and gives
 * their median, octave errors folded back, only when most of them agree:
 * a lone wrong frame changes nothing.
 *
 * ## Checking a sung arpeggio
 *
 * {@link feedSung} follows the notes sung, one smoothed frame at a time.
 * Only the pitch class counts: a voice sings an octave or two above the piano.
 *
 * - The expected note is **validated** when it is held in tune (within
 *   {@link IN_TUNE} cents) for {@link HOLD} ms.
 * - Another note held for {@link WRONG_HOLD} ms is a **mistake**: the slot
 *   shows the note sung, and still waits for the right one. Gliding through
 *   notes, or staying on the note just validated, is not a mistake.
 */

/** Lowest and highest pitches looked for (Hz): a low male voice to a high soprano. */
export const MIN_FREQ = 70;
export const MAX_FREQ = 1100;

/** Below this level (RMS), a frame is silence. */
const SILENCE = 0.01;

/** YIN threshold: below it, the dip of the difference function is a period. */
const THRESHOLD = 0.15;

/** Below this pitch (Hz), a note is low: looked at again over a long window. */
export const LOW_FREQ = 200;

/** YIN threshold over the long window: a low voice through a phone is less clean. */
const LOW_THRESHOLD = 0.2;

/** A note counts as in tune within this many cents. */
export const IN_TUNE = 35;

/** Time (ms) a note must be held to be validated. */
export const HOLD = 500;

/** Time (ms) a wrong note must be held to be a mistake. */
export const WRONG_HOLD = 700;

/** Frames looked at together by {@link smoothPitch}: about 350 ms. */
export const SMOOTH_FRAMES = 7;

/** Frames of the window that must agree (within half a semitone) for a pitch. */
const AGREE = 5;

/**
 * Pitch of a frame.
 * @typedef {Object} Pitch
 * @property {number} freq Hz.
 * @property {number} clarity 0 to 1: how periodic the frame is.
 */

/**
 * Pitch of a frame of samples, with YIN.
 *
 * 1. Difference function: d(τ) = Σ (x[i] − x[i+τ])², for the lags of the
 *    pitches looked for.
 * 2. Cumulative mean normalization: d′(τ) = d(τ) · τ / Σ d(1..τ), so that
 *    short lags (high harmonics) are not favored.
 * 3. The first lag under the threshold, then down to the bottom of its dip.
 * 4. Parabolic interpolation around that lag, for a pitch between samples.
 *
 * @param {Float32Array|Array.<number>} buf Samples, −1 to 1.
 * @param {number} sampleRate Hz.
 * @param {number} [threshold] YIN threshold.
 * @returns {?Pitch} `null`: silence, or no clear pitch.
 */
export function detectPitch(buf, sampleRate, threshold = THRESHOLD) {
  const n = buf.length;
  let energy = 0;
  for (let i = 0; i < n; i++) energy += buf[i] * buf[i];
  if (Math.sqrt(energy / n) < SILENCE) return null;
  const maxTau = Math.min(Math.floor(sampleRate / MIN_FREQ), Math.floor(n / 2));
  const minTau = Math.max(2, Math.floor(sampleRate / MAX_FREQ));
  const win = n - maxTau;
  const d = normalizedDifference(buf, maxTau, win);
  const tau = firstDip(d, minTau, maxTau, threshold);
  if (tau < 0) return null;
  return { freq: sampleRate / refine(d, tau), clarity: Math.max(0, 1 - d[tau]) };
}

/**
 * Steps 1 and 2: cumulative mean normalized difference.
 * @param {Float32Array|Array.<number>} buf
 * @param {number} maxTau
 * @param {number} win Samples compared at each lag.
 * @returns {Float32Array} d′, from lag 0 (always 1) to `maxTau`.
 */
function normalizedDifference(buf, maxTau, win) {
  const d = new Float32Array(maxTau + 1);
  d[0] = 1;
  let sum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let s = 0;
    for (let i = 0; i < win; i++) {
      const x = buf[i] - buf[i + tau];
      s += x * x;
    }
    sum += s;
    d[tau] = sum ? (s * tau) / sum : 1;
  }
  return d;
}

/**
 * Step 3: first lag under the threshold, then the bottom of its dip.
 * @param {Float32Array} d
 * @param {number} minTau
 * @param {number} maxTau
 * @param {number} threshold
 * @returns {number} −1 if there is none.
 */
function firstDip(d, minTau, maxTau, threshold) {
  for (let tau = minTau; tau < maxTau; tau++) {
    if (d[tau] < threshold) {
      while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
      return tau;
    }
  }
  return -1;
}

/**
 * Step 4: parabolic interpolation through the lag and its two neighbors.
 * @param {Float32Array} d
 * @param {number} tau
 * @returns {number} Lag, with a fraction.
 */
function refine(d, tau) {
  if (tau < 1 || tau + 1 >= d.length) return tau;
  const a = d[tau - 1];
  const b = d[tau];
  const c = d[tau + 1];
  const den = a - 2 * b + c;
  return den ? tau + (a - c) / (2 * den) : tau;
}

/**
 * Pitch of a voice, with a window fitted to its height.
 *
 * 1. The second half of the samples (the newest): a high or middle note is
 *    measured there, as quick to follow as before.
 * 2. A low note, or no clear pitch: all the samples, with the looser
 *    {@link LOW_THRESHOLD}. Kept if it is a low note indeed; otherwise the
 *    short window's answer stands.
 *
 * @param {Float32Array|Array.<number>} buf Samples, the newest last.
 * @param {number} sampleRate Hz.
 * @returns {?Pitch}
 */
export function detectVoice(buf, sampleRate) {
  const short = detectPitch(buf.slice(buf.length >> 1), sampleRate);
  if (short && short.freq >= LOW_FREQ) return short;
  const long = detectPitch(buf, sampleRate, LOW_THRESHOLD);
  if (long && long.freq < LOW_FREQ * 1.06) return long;
  return short;
}

/**
 * MIDI pitch of a frequency, with a fraction (69 = A 440 Hz).
 * @param {number} freq
 * @returns {number}
 */
export function midiOfFreq(freq) {
  return 69 + 12 * Math.log2(freq / 440);
}

/**
 * Nearest note of a pitch, and how far from it.
 * @param {number} midi With a fraction.
 * @returns {{note: number, cents: number}} `cents` from −50 to 50.
 */
export function nearestNote(midi) {
  const note = Math.round(midi);
  return { note, cents: Math.round((midi - note) * 100) };
}

/**
 * Last frames of a voice, for {@link smoothPitch}.
 * @typedef {Array.<?number>} PitchHistory
 */

/**
 * Smoothed pitch: the frame is added to the history, then the pitch of the
 * last {@link SMOOTH_FRAMES} frames is given if it is steady.
 *
 * 1. Each voiced frame is folded to the octave of the newest one, so an
 *    octave error of the detector counts as the same note.
 * 2. The median of the folded frames is the pitch.
 * 3. It is kept only if {@link AGREE} frames are within half a semitone of
 *    it: otherwise the voice is moving, or it is noise.
 *
 * @param {PitchHistory} history Not modified.
 * @param {?number} midi Raw pitch of the new frame.
 * @returns {{history: PitchHistory, midi: ?number}}
 */
export function smoothPitch(history, midi) {
  const h = [...history, midi].slice(-SMOOTH_FRAMES);
  const voiced = h.filter((x) => x != null);
  if (midi == null || voiced.length < AGREE) return { history: h, midi: null };
  const folded = voiced.map((x) => x + 12 * Math.round((midi - x) / 12)).sort((a, b) => a - b);
  const mid = folded.length >> 1;
  const median = folded.length % 2 ? folded[mid] : (folded[mid - 1] + folded[mid]) / 2;
  const agree = folded.filter((x) => Math.abs(x - median) <= 0.5).length;
  return { history: h, midi: agree >= AGREE ? median : null };
}

/**
 * A slot of the arpeggio.
 * @typedef {Object} SungSlot
 * @property {'wait'|'ok'|'ko'} state Waiting, sung right, or a mistake on it
 *   (still waiting for the right note).
 * @property {number} [sung] Pitch class sung by mistake.
 */

/**
 * Check of a sung arpeggio in progress.
 * @typedef {Object} SingCheck
 * @property {Array.<number>} expected Pitch classes, in order.
 * @property {Array.<SungSlot>} slots
 * @property {number} done Notes validated.
 * @property {number} mistakes
 * @property {?{note: number, since: number, tuned: boolean}} held Note heard now.
 * @property {?number} lastOk Pitch class just validated.
 * @property {?number} lastKo Pitch class of the last mistake (counted once).
 */

/**
 * A new check.
 * @param {Array.<number>} pcs Pitch classes to sing, in order.
 * @returns {SingCheck}
 */
export function newSingCheck(pcs) {
  return {
    expected: pcs.map((p) => ((p % 12) + 12) % 12),
    slots: pcs.map(() => ({ state: 'wait' })),
    done: 0,
    mistakes: 0,
    held: null,
    lastOk: null,
    lastKo: null,
  };
}

/**
 * Whether every note is sung.
 * @param {SingCheck} c
 * @returns {boolean}
 */
export const singDone = (c) => c.done >= c.expected.length;

/**
 * How far the expected note is held in tune, toward its validation: 0 when
 * it is not sung (or out of tune), 1 when it is about to be validated.
 * @param {SingCheck} c
 * @param {number} now Time of the last frame (ms).
 * @returns {number} 0 to 1.
 */
export function holdProgress(c, now) {
  const h = c.held;
  if (!h || !h.tuned || singDone(c)) return 0;
  return Math.min(1, Math.max(0, (now - h.since) / HOLD));
}

/**
 * Follows one frame. The check given is not modified.
 *
 * The note heard is the nearest semitone; it is "held" from the first frame
 * it was heard (and, for the expected note, in tune) without a break.
 * Silence or no pitch ends a held note and forgets the last mistake, so the
 * same wrong note sung again counts again.
 *
 * @param {SingCheck} c
 * @param {?number} midi Pitch of the frame (with a fraction), `null` for none.
 * @param {number} now Time of the frame (ms).
 * @returns {{check: SingCheck, event: ?('ok'|'ko'|'done')}}
 */
export function feedSung(c, midi, now) {
  if (singDone(c)) return { check: c, event: null };
  if (midi == null) return { check: { ...c, held: null, lastKo: null }, event: null };
  const { note, cents } = nearestNote(midi);
  const pc = ((note % 12) + 12) % 12;
  const want = c.expected[c.done];
  const tuned = pc === want && Math.abs(cents) <= IN_TUNE;
  const same = c.held && c.held.note === note && c.held.tuned === tuned;
  const held = same ? c.held : { note, since: now, tuned };
  const time = now - held.since;
  if (tuned && time >= HOLD) return validate({ ...c, held: null }, pc);
  if (pc !== want && pc !== c.lastOk && pc !== c.lastKo && time >= WRONG_HOLD)
    return mistake({ ...c, held }, pc);
  return { check: { ...c, held }, event: null };
}

/**
 * The expected note is sung.
 * @param {SingCheck} c
 * @param {number} pc
 * @returns {{check: SingCheck, event: 'ok'|'done'}}
 */
function validate(c, pc) {
  const slots = c.slots.map((s, i) => (i === c.done ? { state: 'ok' } : s));
  const check = { ...c, slots, done: c.done + 1, lastOk: pc, lastKo: null };
  return { check, event: singDone(check) ? 'done' : 'ok' };
}

/**
 * A wrong note is held.
 * @param {SingCheck} c
 * @param {number} pc
 * @returns {{check: SingCheck, event: 'ko'}}
 */
function mistake(c, pc) {
  const slots = c.slots.map((s, i) => (i === c.done ? { state: 'ko', sung: pc } : s));
  return { check: { ...c, slots, mistakes: c.mistakes + 1, lastKo: pc }, event: 'ko' };
}
