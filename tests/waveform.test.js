// Waveform of a recording: cutting an mp3 between its frames, peaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PEAK_MS, addPeaks, loudest, mp3Slices, packPeaks } from '../js/waveform.js';
import { forAll } from './axioms/gen.js';

/** An mp3 without music: frames of 44.1 kHz, of any bitrate, after an optional tag. */
function mp3(r) {
  const kbits = [32, 64, 128, 192, 320];
  const codes = { 32: 1, 64: 5, 128: 9, 192: 11, 320: 14 };
  const tag = r.chance(0.5) ? r.int(0, 3000) : -1;
  const bytes =
    tag < 0 ? [] : [0x49, 0x44, 0x33, 4, 0, 0, 0, 0, tag >> 7, tag & 127, ...Array(tag).fill(0xff)];
  const starts = [];
  r.list(2, 60, () => {
    const k = r.pick(kbits);
    const size = Math.floor((144 * k * 1000) / 44100);
    starts.push(bytes.length);
    bytes.push(0xff, 0xfb, codes[k] << 4, 0, ...Array(size - 4).fill(r.int(0, 254)));
  });
  return { bytes: Uint8Array.from(bytes), starts, max: r.int(500, 9000) };
}

test('mp3: pieces start on a frame, follow one another, at their exact time', () => {
  forAll('mp3 slices', mp3, ({ bytes, starts, max }) => {
    const slices = mp3Slices(bytes, max);
    assert.equal(slices[0].from, starts[0]);
    assert.equal(slices.at(-1).to, bytes.length);
    slices.forEach((s, k) => {
      const frame = starts.indexOf(s.from);
      assert.ok(frame >= 0);
      assert.ok(Math.abs(s.at - (frame * 1152000) / 44100) < 0.001);
      if (k) assert.equal(s.from, slices[k - 1].to);
      assert.ok(s.to - s.from < max + 1100);
    });
  });
});

test('mp3: any other data gives no piece, or pieces inside the file, without an error', () => {
  forAll(
    'mp3 any',
    (r) => r.list(0, 3000, () => (r.chance(0.3) ? 255 : r.int(0, 255))),
    (data) => {
      const u = Uint8Array.from(data);
      for (const s of mp3Slices(u, 500)) assert.ok(s.from >= 0 && s.from <= s.to && s.to <= u.length);
    },
  );
  assert.deepEqual(mp3Slices(new Uint8Array(100000), 500), []);
});

test('peaks: a sound is found at its time, whatever the pieces', () => {
  forAll(
    'peaks',
    (r) => ({ at: r.int(0, 7999), cut: r.int(1, 49) }),
    ({ at, cut }) => {
      const samples = new Float32Array(8000);
      samples[at] = -0.5;
      const whole = [];
      addPeaks(whole, samples, 8000);
      const pieces = [];
      addPeaks(pieces, samples.subarray(cut * 160), 8000, cut * PEAK_MS);
      addPeaks(pieces, samples.subarray(0, cut * 160), 8000);
      const packed = packPeaks(pieces);
      assert.deepEqual(packed, packPeaks(whole));
      assert.equal(packed.length, 50);
      assert.equal(packed.indexOf(255), Math.floor(at / 160));
      const ms = at / 8;
      assert.equal(loudest(packed, ms - 1, ms + 1), 1);
      assert.equal(loudest(packed, ms + 60, ms + 100), 0);
    },
  );
  assert.equal(loudest(new Uint8Array(0), 0, 100), 0);
  assert.deepEqual([...packPeaks([0, 0])], [0, 0]);
});
