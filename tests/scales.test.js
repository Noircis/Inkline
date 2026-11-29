// Scales: the modes of the major scale (2.19). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MODES,
  TONICS,
  SCALE_DEFAULTS,
  modeSpelling,
  resolveScale,
  writeScale,
  scaleBlock,
  sanitizeScale,
} from '../js/scales.js';
import { resolveMidis } from '../js/pitch.js';
import { sanitizeBlock } from '../js/sanitize.js';
import { qlen } from '../js/model.js';
import { segmentMeasures } from '../js/rhythm.js';

const settings = (patch = {}) => ({ ...SCALE_DEFAULTS, ...patch });
/** Sounding pitches of the notes, rests left out. */
const pitches = (s) =>
  resolveMidis(scaleBlock(settings(s), { id: 'x', tempo: 100, swing: false }).block).filter((m) => m != null);
/** Intervals between consecutive notes. */
const steps = (list) => list.slice(1).map((m, i) => m - list[i]);

const MODE_STEPS = {
  ionian: [2, 2, 1, 2, 2, 2, 1],
  dorian: [2, 1, 2, 2, 2, 1, 2],
  phrygian: [1, 2, 2, 2, 1, 2, 2],
  lydian: [2, 2, 2, 1, 2, 2, 1],
  mixolydian: [2, 2, 1, 2, 2, 1, 2],
  aeolian: [2, 1, 2, 2, 1, 2, 2],
  locrian: [1, 2, 2, 1, 2, 2, 2],
};

test('every mode on every tonic: the right intervals, from the right note', () => {
  MODES.forEach((name, mode) =>
    TONICS.forEach((tonic) => {
      const p = pitches({ mode, tonic, dir: 'up' });
      assert.equal(p.length, 8);
      assert.equal(p[0] % 12, tonic, `${name} on ${tonic}`);
      assert.deepEqual(steps(p), MODE_STEPS[name], `${name} on ${tonic}`);
    }),
  );
});

test('modeSpelling: key of the parent major scale, fewest accidentals', () => {
  assert.deepEqual(modeSpelling(2, 1), { ks: 0, degree: 1, acc: 0 }); // D dorian: C major
  assert.deepEqual(modeSpelling(1, 1), { ks: 5, degree: 0, acc: 1 }); // C♯ dorian: B major
  assert.deepEqual(modeSpelling(1, 0), { ks: -5, degree: 1, acc: -1 }); // D♭ major
  assert.deepEqual(modeSpelling(5, 6), { ks: -6, degree: 3, acc: 0 }); // F locrian: G♭ major
  assert.deepEqual(modeSpelling(6, 0), { ks: 6, degree: 3, acc: 1 }); // F♯ major, not G♭
  assert.deepEqual(modeSpelling(4, 2), { ks: 0, degree: 2, acc: 0 }); // E phrygian
  assert.deepEqual(modeSpelling(10, 3), { ks: -1, degree: 6, acc: -1 }); // B♭ lydian: F major
  // Never more than six accidentals in the key signature.
  MODES.forEach((_, mode) =>
    TONICS.forEach((tonic) => assert.ok(Math.abs(modeSpelling(tonic, mode).ks) <= 6)),
  );
});

test('writeScale: key signature only, directions, range on the staff', () => {
  const w = writeScale(settings({ tonic: 1, mode: 1 }));
  assert.equal(w.ks, 5);
  assert.ok(w.items.every((it) => it.a == null)); // no accidental in the staff
  assert.deepEqual(
    w.names.map((n) => [n.degree, n.acc]),
    [
      [0, 1],
      [1, 1],
      [2, 0],
      [3, 1],
      [4, 1],
      [5, 1],
      [6, 0],
    ],
  ); // C♯ D♯ E F♯ G♯ A♯ B
  const up = pitches({ dir: 'up' });
  assert.deepEqual(pitches({ dir: 'down' }), up.slice().reverse());
  assert.deepEqual(pitches({ dir: 'updown' }), [...up, ...up.slice(0, -1).reverse()]);
  assert.equal(pitches({ octaves: 3, dir: 'up' }).length, 22);
  const s = (patch) => writeScale(settings({ tonic: 7, ...patch })).items.find((it) => !it.r).s;
  assert.ok(s({ height: 'low' }) < s({ height: 'mid' }) && s({ height: 'mid' }) < s({ height: 'high' }));
});

test('writeScale: rhythms, full measures, final barline', () => {
  const check = (rhythm, dir) => {
    const { items } = writeScale(settings({ rhythm, dir }));
    const total = items.reduce((q, it) => q + qlen(it), 0);
    assert.ok(
      Math.abs(total - Math.round(total)) < 1e-6 && Math.round(total) % 4 === 0,
      `${rhythm} ${dir}: ${total}`,
    );
    assert.equal(items[items.length - 1].bar, 'final');
    assert.ok(segmentMeasures(items, '4/4').every((m) => m.full));
    return items;
  };
  assert.ok(check('q', 'up').every((it) => it.r || it.d === 'q'));
  assert.ok(
    check('8t', 'up')
      .filter((it) => !it.r)
      .every((it) => it.tup),
  );
  check('8', 'updown');
  check('8t', 'updown');
});

test('a transposing instrument reads its own written scale', () => {
  const written = writeScale(settings({ tonic: 2, mode: 1, tr: 'Bb' }));
  assert.equal(written.ks, 0); // D dorian written…
  assert.equal(pitches({ tonic: 2, mode: 1, tr: 'Bb', dir: 'up' })[0] % 12, 0); // …C dorian heard
  const { block } = scaleBlock(settings({ tr: 'Eb', clef: 'bass' }), { id: 'x', tempo: 90, swing: true });
  assert.equal(block.tr, 'Eb');
  assert.equal(block.clef, 'bass');
  assert.deepEqual(sanitizeBlock(block), block);
});

test('random mode and tonic: drawn from the number, the same each time', () => {
  const a = resolveScale(settings({ mode: -1, tonic: -1, seed: 77 }));
  assert.deepEqual(a, resolveScale(settings({ mode: -1, tonic: -1, seed: 77 })));
  assert.deepEqual(resolveScale(settings({ mode: 3, tonic: -1, seed: 77 })).mode, 3);
  const drawn = new Set(
    Array.from({ length: 60 }, (_, k) => resolveScale(settings({ mode: -1, seed: k + 1 })).mode),
  );
  assert.equal(drawn.size, MODES.length);
});

test('sanitizeScale', () => {
  assert.equal(sanitizeScale('x'), undefined);
  assert.deepEqual(sanitizeScale({}), SCALE_DEFAULTS);
  const ok = {
    mode: -1,
    tonic: 11,
    octaves: 3,
    dir: 'down',
    rhythm: '8t',
    height: 'high',
    clef: 'bass',
    tr: 'Eb',
    seed: 9,
  };
  assert.deepEqual(sanitizeScale(ok), ok);
  assert.deepEqual(
    sanitizeScale({
      mode: 7,
      tonic: 12,
      octaves: 4,
      dir: 'x',
      rhythm: '16',
      height: 0,
      clef: 'rhythm',
      tr: 'Z',
      seed: 0,
    }),
    SCALE_DEFAULTS,
  );
});
