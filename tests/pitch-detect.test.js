// Sung pitch (2.32): YIN detection and the check of a sung arpeggio. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectPitch,
  midiOfFreq,
  nearestNote,
  newSingCheck,
  feedSung,
  singDone,
  holdProgress,
  smoothPitch,
  SMOOTH_FRAMES,
  HOLD,
  WRONG_HOLD,
} from '../js/pitch-detect.js';

const SR = 48000;

/** A voice-like tone: a fundamental and decreasing harmonics, a little noise. */
function tone(freq, n = 2048, seed = 1) {
  let a = seed;
  const noise = () => ((a = (a * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;
  return Float32Array.from({ length: n }, (_, i) => {
    const x = (2 * Math.PI * freq * i) / SR;
    return 0.4 * Math.sin(x) + 0.25 * Math.sin(2 * x + 0.3) + 0.12 * Math.sin(3 * x + 1) + noise();
  });
}

const cents = (a, b) => 1200 * Math.log2(a / b);

test('detection: male and female voices, within a few cents', () => {
  [82.4, 110, 196, 261.63, 440, 659.25, 880].forEach((f) => {
    const p = detectPitch(tone(f), SR);
    assert.ok(p, String(f));
    assert.ok(Math.abs(cents(p.freq, f)) < 5, `${f}: ${p.freq}`);
    assert.ok(p.clarity > 0.8);
  });
});

test('detection: silence and noise give nothing', () => {
  assert.equal(detectPitch(new Float32Array(2048), SR), null);
  let a = 3;
  const noise = Float32Array.from(
    { length: 2048 },
    () => ((a = (a * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6,
  );
  assert.equal(detectPitch(noise, SR), null);
});

test('MIDI and cents', () => {
  assert.equal(midiOfFreq(440), 69);
  assert.ok(Math.abs(midiOfFreq(261.63) - 60) < 0.01);
  assert.deepEqual(nearestNote(60.2), { note: 60, cents: 20 });
  assert.deepEqual(nearestNote(60.7), { note: 61, cents: -30 });
});

/** Feeds a note held from `t` for `ms`, one frame each 50 ms. */
function sing(c, midi, t, ms) {
  const events = [];
  for (let x = t; x <= t + ms; x += 50) {
    const r = feedSung(c, midi, x);
    c = r.check;
    if (r.event) events.push(r.event);
  }
  return { c, events, t: t + ms + 50 };
}

test('a right arpeggio: every note validated, an octave up is fine', () => {
  // A♭Δ7/C: A♭ C E♭ G.
  let c = newSingCheck([8, 0, 3, 7]);
  let t = 0;
  const all = [];
  for (const m of [68, 72, 75.1, 78.9]) {
    const r = sing(c, m, t, HOLD + 50);
    c = r.c;
    t = r.t;
    all.push(...r.events);
    ({ c, t } = { c: feedSung(c, null, t).check, t: t + 50 });
  }
  assert.deepEqual(all, ['ok', 'ok', 'ok', 'done']);
  assert.ok(singDone(c));
  assert.equal(c.mistakes, 0);
  assert.deepEqual(
    c.slots.map((s) => s.state),
    ['ok', 'ok', 'ok', 'ok'],
  );
});

test('out of tune: not validated until it comes back in tune', () => {
  let c = newSingCheck([0, 4]);
  let r = sing(c, 60.4, 0, 1000); // 40 cents sharp
  assert.deepEqual(r.events, []);
  assert.equal(r.c.mistakes, 0);
  r = sing(r.c, 60.1, r.t, HOLD + 50);
  assert.deepEqual(r.events, ['ok']);
  c = r.c;
  assert.equal(c.done, 1);
});

test('a wrong note held is a mistake, counted once; gliding through is not', () => {
  let c = newSingCheck([0, 4, 7]);
  let r = sing(c, 61, 0, WRONG_HOLD - 100); // passing through C♯
  assert.deepEqual(r.events, []);
  r = sing(r.c, 62, r.t, WRONG_HOLD + 200); // D held
  assert.deepEqual(r.events, ['ko']);
  assert.deepEqual(r.c.slots[0], { state: 'ko', sung: 2 });
  r = sing(r.c, 62, r.t, 1000); // still D: no new mistake
  assert.deepEqual(r.events, []);
  r = sing(r.c, 60, r.t, HOLD + 50); // then C
  assert.deepEqual(r.events, ['ok']);
  // Staying on C (just validated) is no mistake.
  r = sing(r.c, 60, r.t, 1000);
  assert.deepEqual(r.events, []);
  c = r.c;
  assert.equal(c.mistakes, 1);
  assert.equal(c.done, 1);
  // The same wrong note after a silence counts again.
  r = sing(feedSung(c, null, r.t).check, 62, r.t + 50, WRONG_HOLD + 100);
  assert.deepEqual(r.events, ['ko']);
  assert.equal(r.c.mistakes, 2);
});

test('the check given is never modified', () => {
  const c = newSingCheck([0]);
  const copy = JSON.stringify(c);
  feedSung(c, 60, 0);
  feedSung(c, 60, 1000);
  assert.equal(JSON.stringify(c), copy);
});

/** Runs frames through the smoothing, returns the last output. */
function smooth(frames) {
  let h = [];
  let out = null;
  for (const f of frames) ({ history: h, midi: out } = smoothPitch(h, f));
  return { out, h };
}

test('smoothing: a steady voice gives its median, wavering within half a semitone', () => {
  const { out, h } = smooth([60.1, 59.9, 60.2, 60.0, 60.3, 59.8, 60.1, 60.0]);
  assert.ok(Math.abs(out - 60.05) < 0.1, String(out));
  assert.equal(h.length, SMOOTH_FRAMES);
});

test('smoothing: too few frames, a gliding voice or noise give nothing', () => {
  assert.equal(smooth([60, 60, 60, 60]).out, null);
  assert.equal(smooth([60, 60.7, 61.4, 62.1, 62.8, 63.5, 64.2]).out, null);
  assert.equal(smooth([60, null, 60, null, 60, null, 60]).out, null);
  assert.equal(smooth([60, 60, 60, 60, 60, 60, null]).out, null);
});

test('smoothing: a lone wrong frame and octave errors change nothing', () => {
  assert.equal(smooth([60, 60, 60, 66, 60, 60, 60]).out, 60);
  const { out } = smooth([60, 72, 60, 48, 60, 72, 60]);
  assert.equal(out, 60);
  // Never modified.
  const h = [60, 60];
  smoothPitch(h, 60);
  assert.deepEqual(h, [60, 60]);
});

test('progress of a note held in tune: from 0 to 1, back to 0 when out of tune or validated', () => {
  let c = newSingCheck([0, 4]);
  c = feedSung(c, 60, 0).check;
  assert.equal(holdProgress(c, 0), 0);
  c = feedSung(c, 60.1, HOLD / 2).check;
  assert.equal(holdProgress(c, HOLD / 2), 0.5);
  c = feedSung(c, 60.6, HOLD / 2 + 50).check; // C♯ -40 c: out of tune
  assert.equal(holdProgress(c, HOLD / 2 + 50), 0);
  c = feedSung(c, 62, 1000).check; // a wrong note
  assert.equal(holdProgress(c, 1000), 0);
  c = feedSung(c, 60, 2000).check;
  c = feedSung(c, 60, 2000 + HOLD).check; // validated
  assert.equal(c.done, 1);
  assert.equal(holdProgress(c, 2000 + HOLD), 0);
});
