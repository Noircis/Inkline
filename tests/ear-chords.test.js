// Ear training, chords (2.29). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITIES,
  CHORD_EAR_DEFAULTS,
  sanitizeChordEar,
  nextChordQuestion,
  chordNotes,
  invert,
  rootless,
  qualityOf,
} from '../js/ear-chords.js';
import { pickWeighted, sanitizeEarStats } from '../js/ear.js';
import { chordInfo, chordTones } from '../js/chords.js';
import fr from '../js/locales/fr.js';
import en from '../js/locales/en.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pcs = (notes) => [...new Set(notes.map((m) => m % 12))].sort((a, b) => a - b);

test('every quality: names in both languages, notes as the chart symbol on C', () => {
  QUALITIES.forEach((q) => {
    assert.ok(fr.ear.qualities[q.id] && en.ear.qualities[q.id], q.id);
    // Triads and sevenths: the symbol after a root is the same chord as in
    // the charts (colors may voice their tensions differently).
    if (q.family === 'colors') return;
    const sym = (q.sym === 'Maj' ? '' : q.sym)
      .replace('−', '-')
      .replace('Δ', '^')
      .replace('ø', 'h')
      .replace('°', 'o');
    const c = chordTones('C' + sym);
    assert.deepEqual(pcs([c.bass, ...c.notes]), pcs(q.tones), q.id);
  });
  assert.equal(chordInfo('C' + qualityOf('hdim7').sym).kind, 'half');
});

test('sanitize: defaults, at least two qualities, unknown values dropped', () => {
  assert.deepEqual(sanitizeChordEar(undefined), {
    ...CHORD_EAR_DEFAULTS,
    set: CHORD_EAR_DEFAULTS.set.slice(),
  });
  const s = sanitizeChordEar({
    set: ['alt', 'maj', 'nope'],
    voicing: 'jazz',
    play: 'both',
    fixed: false,
    series: 20,
  });
  assert.deepEqual(s, { set: ['maj', 'alt'], voicing: 'jazz', play: 'both', fixed: false, series: 20 });
  assert.deepEqual(sanitizeChordEar({ set: ['maj'] }).set, CHORD_EAR_DEFAULTS.set);
  assert.deepEqual(sanitizeEarStats({ maj: { asked: 2, right: 1 }, x: { asked: 1, right: 1 } }, ['maj']), {
    maj: { asked: 2, right: 1 },
  });
});

test('voicings keep the chord: inversions, rootless with the root in the bass', () => {
  const dom9 = qualityOf('dom9');
  assert.deepEqual(invert([48, 52, 55, 58], 1), [52, 55, 58, 60]);
  const a = rootless(dom9, 48, false);
  const b = rootless(dom9, 48, true);
  for (const v of [a, b]) {
    assert.equal(v[0], 36); // root low in the bass
    assert.ok(
      v.slice(1).every((m, i, x) => i === 0 || m > x[i - 1]),
      'ascending',
    );
    assert.ok(!v.slice(1).some((m) => m % 12 === 0), 'no root above');
    assert.ok(
      v.slice(1).every((m) => m >= 52 && m <= 76),
      `middle: ${v}`,
    );
  }
  assert.equal(a[1] % 12, 4); // A: from the third
  assert.equal(b[1] % 12, 10); // B: from the seventh
  assert.equal(rootless(qualityOf('maj'), 48, false), null);
});

test('questions: asked qualities, same pitch classes whatever the voicing', () => {
  const r = rng(5);
  for (const voicing of ['root', 'inv', 'jazz']) {
    const s = sanitizeChordEar({ set: QUALITIES.map((q) => q.id), voicing, fixed: false });
    for (let i = 0; i < 300; i++) {
      const q = nextChordQuestion(s, {}, r);
      const want = pcs(qualityOf(q.answer).tones.map((x) => q.root + x));
      assert.deepEqual(pcs(q.notes), want, `${q.answer} ${voicing}`);
      if (voicing === 'root') assert.equal(q.notes[0], q.root);
      assert.ok(q.notes.every((m) => m >= 30 && m <= 84));
    }
  }
  const fixed = nextChordQuestion(sanitizeChordEar({ fixed: true }), {}, r);
  assert.equal(fixed.root, 48);
});

test('playing: block, arpeggio from the bass, both', () => {
  const q = { answer: 'maj', root: 48, notes: [48, 52, 55], play: 'block' };
  assert.deepEqual(chordNotes(q), [{ at: 0, midi: [48, 52, 55], dur: 1.8 }]);
  const arp = chordNotes({ ...q, play: 'arp' });
  assert.deepEqual(
    arp.map((e) => e.midi[0]),
    [48, 52, 55],
  );
  const both = chordNotes({ ...q, play: 'both' });
  assert.equal(both.length, 4);
  assert.deepEqual(both[3].midi, [48, 52, 55]);
});

test('adaptive draw works with qualities too', () => {
  const r = rng(9);
  const stats = { min7: { asked: 30, right: 3 }, dom7: { asked: 30, right: 30 } };
  let n = 0;
  for (let i = 0; i < 1000; i++) if (pickWeighted(['min7', 'dom7'], stats, r) === 'min7') n++;
  assert.ok(n > 750, String(n));
});
