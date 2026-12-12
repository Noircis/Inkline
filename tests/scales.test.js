// Scales: the modes of the major scale (2.19). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FAMILIES,
  TONICS,
  SCALE_DEFAULTS,
  spellScale,
  degreeLabels,
  modeChords,
  resolveScale,
  writeScale,
  scaleBlock,
  sanitizeScale,
  diminishedSet,
  noteSet,
  SET_COUNTS,
} from '../js/scales.js';
import { chordTones } from '../js/chords.js';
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
  melodicMinor: [2, 1, 2, 2, 2, 2, 1],
  dorianB9: [1, 2, 2, 2, 2, 1, 2],
  lydianAug: [2, 2, 2, 2, 1, 2, 1],
  lydianDom: [2, 2, 2, 1, 2, 1, 2],
  mixolydianB13: [2, 2, 1, 2, 1, 2, 2],
  locrianN9: [2, 1, 2, 1, 2, 2, 2],
  altered: [1, 2, 1, 2, 2, 2, 2],
  wholeHalf: [2, 1, 2, 1, 2, 1, 2, 1],
  halfWhole: [1, 2, 1, 2, 1, 2, 1, 2],
  // 2.35
  harmonicMinor: [2, 1, 2, 2, 1, 3, 1],
  locrianN6: [1, 2, 2, 1, 3, 1, 2],
  ionianAug: [2, 2, 1, 3, 1, 2, 1],
  dorianS4: [2, 1, 3, 1, 2, 1, 2],
  phrygianDom: [1, 3, 1, 2, 1, 2, 2],
  lydianS2: [3, 1, 2, 1, 2, 2, 1],
  ultralocrian: [1, 2, 1, 2, 2, 1, 3],
  harmonicMajor: [2, 2, 1, 2, 1, 3, 1],
  dorianB5: [2, 1, 2, 1, 3, 1, 2],
  phrygianB4: [1, 2, 1, 3, 1, 2, 2],
  lydianB3: [2, 1, 3, 1, 2, 2, 1],
  mixolydianB9: [1, 3, 1, 2, 2, 1, 2],
  lydianAugS2: [3, 1, 2, 2, 1, 2, 1],
  locrianBb7: [1, 2, 2, 1, 2, 1, 3],
  wholeTone: [2, 2, 2, 2, 2, 2],
  augmented: [3, 1, 3, 1, 3, 1],
  augmentedInverse: [1, 3, 1, 3, 1, 3],
  bebopDominant: [2, 2, 1, 2, 2, 1, 1, 1],
  bebopMajor: [2, 2, 1, 2, 1, 1, 2, 1],
  bebopDorian: [2, 1, 1, 1, 2, 2, 1, 2],
  bebopMelodic: [2, 1, 2, 2, 1, 1, 2, 1],
};

/** Name of a spelled note, as letters. */
const N = (n) => 'CDEFGAB'[n.degree] + (n.acc < 0 ? 'b' : n.acc > 0 ? '#' : '');
/** Notes of a scale, as letters. */
const spelled = (tonic, family, mode) => spellScale(tonic, family, mode).notes.map(N).join(' ');

test('every mode of every family on every tonic: the right intervals, from the right note', () => {
  Object.entries(FAMILIES).forEach(([family, f]) =>
    f.modes.forEach((name, mode) =>
      TONICS.forEach((tonic) => {
        const p = pitches({ family, mode, tonic, dir: 'up' });
        assert.equal(p.length, MODE_STEPS[name].length + 1);
        assert.equal(p[0] % 12, tonic, `${name} on ${tonic}`);
        assert.deepEqual(steps(p), MODE_STEPS[name], `${name} on ${tonic}`);
      }),
    ),
  );
});

test('spelling of the major modes: key of the parent major scale, at most six accidentals', () => {
  const key = (tonic, mode) => spellScale(tonic, 'major', mode).ks;
  assert.equal(key(2, 1), 0); // D dorian: C major
  assert.equal(spelled(1, 'major', 1), 'C# D# E F# G# A# B'); // C♯ dorian: B major
  assert.equal(key(1, 1), 5);
  assert.equal(spelled(1, 'major', 0), 'Db Eb F Gb Ab Bb C');
  assert.equal(key(5, 6), -6); // F locrian: G♭ major
  assert.equal(spelled(6, 'major', 0), 'F# G# A# B C# D# E#'); // F♯ major, not G♭
  assert.equal(key(10, 3), -1); // B♭ lydian: F major
  Object.keys(FAMILIES.major.modes).forEach((mode) =>
    TONICS.forEach((tonic) => assert.ok(Math.abs(key(tonic, Number(mode))) <= 6)),
  );
});

test('spelling of the melodic minor modes', () => {
  assert.equal(spelled(0, 'melodic', 0), 'C D Eb F G A B');
  assert.equal(spellScale(0, 'melodic', 0).ks, -3); // C minor key signature, A♮ and B♮ written
  assert.equal(spelled(2, 'melodic', 1), 'D Eb F G A B C'); // D dorian ♭9: from C melodic minor
  assert.equal(spellScale(2, 'melodic', 1).ks, -3);
  assert.equal(spelled(7, 'melodic', 6), 'G Ab Bb Cb Db Eb F'); // G altered
  assert.equal(spellScale(7, 'melodic', 6).ks, 0); // parent A♭ minor: seven flats, none written
  assert.equal(spelled(0, 'melodic', 6), 'C Db Eb Fb Gb Ab Bb'); // C altered, not B♯ altered
  assert.equal(spelled(5, 'melodic', 6), 'F Gb Ab A Cb Db Eb'); // F altered: A, not B𝄫
  assert.equal(spellScale(5, 'melodic', 6).ks, 0);
  assert.equal(spelled(11, 'melodic', 2), 'B C# D# E# G G# A#'); // B lydian augmented: G, not F𝄪
  assert.equal(spellScale(11, 'melodic', 2).ks, 5); // G♯ minor
  assert.equal(spelled(5, 'melodic', 3), 'F G A B C D Eb'); // F lydian ♭7
  // Never a double accidental, never more than six in the key signature.
  Object.entries(FAMILIES).forEach(([family, f]) =>
    f.modes.forEach((_, mode) =>
      TONICS.forEach((tonic) => {
        const sp = spellScale(tonic, family, mode);
        assert.ok(Math.abs(sp.ks) <= 6);
        assert.ok(sp.notes.every((n) => Math.abs(n.acc) <= 1));
      }),
    ),
  );
});

test('degrees and chords of each mode', () => {
  assert.deepEqual(degreeLabels('major', 0), ['1', '2', '3', '4', '5', '6', '7']);
  assert.deepEqual(degreeLabels('major', 1), ['1', '2', '♭3', '4', '5', '6', '♭7']);
  assert.deepEqual(degreeLabels('melodic', 0), ['1', '2', '♭3', '4', '5', '6', '7']);
  assert.deepEqual(degreeLabels('melodic', 1), ['1', '♭2', '♭3', '4', '5', '6', '♭7']);
  assert.deepEqual(degreeLabels('melodic', 2), ['1', '2', '3', '♯4', '♯5', '6', '7']);
  assert.deepEqual(degreeLabels('melodic', 3), ['1', '2', '3', '♯4', '5', '6', '♭7']);
  assert.deepEqual(degreeLabels('melodic', 4), ['1', '2', '3', '4', '5', '♭6', '♭7']);
  assert.deepEqual(degreeLabels('melodic', 5), ['1', '2', '♭3', '4', '♭5', '♭6', '♭7']);
  assert.deepEqual(degreeLabels('melodic', 6), ['1', '♭2', '♭3', '♭4', '♭5', '♭6', '♭7']);
  assert.deepEqual(modeChords({ degree: 4, acc: 0 }, 'melodic', 6), ['G7alt']);
  assert.deepEqual(modeChords({ degree: 1, acc: -1 }, 'melodic', 0), ['Db-^7', 'Db-69']);
  // Every chord is understood by the player.
  Object.values(FAMILIES).forEach((f) => f.chords.flat().forEach((q) => assert.ok(chordTones('C' + q), q)));
});

test('melodic minor in the staff: accidentals once per measure', () => {
  const w = writeScale(settings({ family: 'melodic', mode: 0, tonic: 0, dir: 'updown' }));
  assert.equal(w.ks, -3);
  // C D E♭ F G A♮ B♮ C | B♮ A♮ G F E♭ D C: the naturals are written again in the 2nd measure.
  assert.deepEqual(
    w.items.filter((it) => !it.r).map((it) => it.a ?? null),
    [null, null, null, null, null, 0, 0, null, 0, 0, null, null, null, null, null],
  );
  const alt = writeScale(settings({ family: 'melodic', mode: 6, tonic: 5, dir: 'up' }));
  // F G♭ A♭ A♮ C♭ D♭ E♭ F: A♭ and A♮ on the same line.
  assert.deepEqual(
    alt.items.filter((it) => !it.r).map((it) => [it.s, it.a ?? null]),
    [
      [1, null],
      [2, -1],
      [3, -1],
      [3, 0],
      [5, -1],
      [6, -1],
      [7, -1],
      [8, null],
    ],
  );
});

test('writeScale (major): key signature only, directions, range on the staff', () => {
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

test('random family, mode and tonic: drawn from the number, the same each time', () => {
  const a = resolveScale(settings({ family: 'any', mode: 2, tonic: -1, seed: 77 }));
  assert.deepEqual(a, resolveScale(settings({ family: 'any', mode: 2, tonic: -1, seed: 77 })));
  assert.equal(resolveScale(settings({ mode: 3, tonic: -1, seed: 77 })).mode, 3);
  assert.equal(resolveScale(settings({ family: 'melodic', mode: -1, seed: 5 })).family, 'melodic');
  const drawn = Array.from({ length: 80 }, (_, k) => resolveScale(settings({ family: 'any', seed: k + 1 })));
  assert.equal(new Set(drawn.map((d) => d.family)).size, 8); // every family
  assert.ok(drawn.filter((d) => d.family === 'diminished').every((d) => d.mode < 2)); // two modes only
  // A mode the family does not have (Locrian from the major family) is drawn.
  assert.ok(resolveScale(settings({ family: 'diminished', mode: 6, seed: 3 })).mode < 2);
  assert.equal(new Set(drawn.map((d) => d.mode)).size, 7); // the mode is drawn too
});

test('sanitizeScale', () => {
  assert.equal(sanitizeScale('x'), undefined);
  assert.deepEqual(sanitizeScale({}), SCALE_DEFAULTS);
  const ok = {
    family: 'melodic',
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
      family: 'minor',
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

test('diminished scales: degrees faithful to the letters, no key signature', () => {
  assert.equal(spelled(0, 'diminished', 0), 'C D Eb F Gb Ab A B');
  assert.equal(spelled(0, 'diminished', 1), 'C Db D# E F# G A Bb'); // ♯2 written D♯
  assert.equal(spelled(7, 'diminished', 1), 'G Ab A# B C# D E F');
  [0, 1].forEach((mode) =>
    TONICS.forEach((tonic) => assert.equal(spellScale(tonic, 'diminished', mode).ks, 0)),
  );
  assert.deepEqual(degreeLabels('diminished', 1), ['1', '♭2', '♯2', '3', '♯4', '5', '6', '♭7']);
  assert.deepEqual(modeChords({ degree: 4, acc: 0 }, 'diminished', 1), ['G7b9', 'G13b9', 'G7#9']);
  assert.deepEqual(modeChords({ degree: 0, acc: 0 }, 'diminished', 0), ['Co7']);
  // Eight notes: one octave of eighths fills a measure; D♭ and D♯ share a line.
  const w = writeScale(settings({ family: 'diminished', mode: 1, tonic: 0, dir: 'up' }));
  const notes = w.items.filter((it) => !it.r);
  assert.equal(notes.length, 9);
  assert.deepEqual(
    notes.map((it) => [it.s, it.a ?? null]),
    [
      [-2, null],
      [-1, -1],
      [-1, 1],
      [0, null],
      [1, 1],
      [2, null],
      [3, null],
      [4, -1],
      [5, null],
    ],
  );
  assert.equal(w.names.length, 8);
});

test('diminishedSet: three sets of notes, the same for scales a minor third apart', () => {
  const notes = (tonic, mode) =>
    pitches({ family: 'diminished', mode, tonic, dir: 'up' })
      .slice(0, 8)
      .map((m) => m % 12)
      .sort((a, b) => a - b)
      .join(',');
  for (let tonic = 0; tonic < 12; tonic++)
    for (let mode = 0; mode < 2; mode++)
      for (let other = 0; other < 12; other++)
        for (let m2 = 0; m2 < 2; m2++)
          assert.equal(
            diminishedSet(tonic, mode) === diminishedSet(other, m2),
            notes(tonic, mode) === notes(other, m2),
            `${tonic}/${mode} vs ${other}/${m2}`,
          );
  assert.equal(diminishedSet(0, 0), 0); // C whole-half: set 1
  assert.equal(diminishedSet(0, 1), 1); // C half-whole = D♭ whole-half
  assert.equal(diminishedSet(1, 0), 1);
  // On the circle of fifths, a set is every third tonic: a square.
  [0, 1, 2].forEach((set) =>
    assert.deepEqual(
      TONICS.map((pc, k) => [pc, k])
        .filter(([pc]) => diminishedSet(pc, 0) === set)
        .map(([, k]) => k % 3),
      [set, set, set, set],
    ),
  );
});

test('harmonic minor and harmonic major modes (2.35): parent key signature, raised notes written', () => {
  assert.equal(spelled(0, 'harmonic', 0), 'C D Eb F G Ab B');
  assert.equal(spellScale(0, 'harmonic', 0).ks, -3); // C minor key signature, B♮ written
  assert.equal(spelled(7, 'harmonic', 4), 'G Ab B C D Eb F'); // G phrygian dominant: from C harmonic minor
  assert.equal(spellScale(7, 'harmonic', 4).ks, -3);
  assert.deepEqual(degreeLabels('harmonic', 6), ['1', '♭2', '♭3', '♭4', '♭5', '♭6', '♭♭7']); // ultralocrian
  assert.equal(spelled(11, 'harmonic', 6), 'B C D Eb F G Ab'); // B ultralocrian: B°7 notes
  assert.equal(spelled(0, 'harmonicMajor', 0), 'C D E F G Ab B');
  assert.equal(spellScale(0, 'harmonicMajor', 0).ks, 0); // C major, A♭ written
  assert.equal(spelled(7, 'harmonicMajor', 4), 'G Ab B C D E F'); // G mixolydian ♭9
});

test('whole tone, augmented (2.35): six notes, no key signature', () => {
  assert.equal(spelled(0, 'wholeTone', 0), 'C D E F# G# Bb');
  assert.equal(spelled(0, 'augmented', 0), 'C D# E G G# B');
  assert.equal(spellScale(7, 'wholeTone', 0).ks, 0);
  const sc = writeScale(settings({ family: 'augmented', mode: 0, tonic: 0, dir: 'up', rhythm: 'q' }));
  assert.equal(sc.items.filter((i) => !i.r).length, 7);
});

test('bebop scales (2.35): eight notes, the key of the scale they come from, one octave in one measure', () => {
  assert.equal(spelled(7, 'bebop', 0), 'G A B C D E F F#');
  assert.equal(spellScale(7, 'bebop', 0).ks, 0); // G mixolydian: C major
  assert.equal(spellScale(0, 'bebop', 0).ks, -1); // C mixolydian: F major
  assert.equal(spelled(0, 'bebop', 1), 'C D E F G G# A B');
  assert.equal(spelled(2, 'bebop', 2), 'D E F F# G A B C'); // D dorian bebop: C major
  assert.equal(spellScale(2, 'bebop', 2).ks, 0);
  assert.equal(spellScale(0, 'bebop', 3).ks, -3); // C melodic minor bebop: C minor
  // Eighth notes: the eight notes fill a 4/4 measure, the octave lands on the next downbeat.
  const sc = writeScale(settings({ family: 'bebop', mode: 0, tonic: 7, dir: 'up', rhythm: '8' }));
  const notes = sc.items.filter((i) => !i.r);
  assert.equal(notes.length, 9);
  assert.equal(sc.items[7].a, 1); // F♯ written
  assert.equal(sc.items[6].a, undefined); // F from the key signature
});

test('noteSet (2.35.1): symmetric scales share their notes exactly within a set', () => {
  Object.entries(SET_COUNTS).forEach(([family, count]) => {
    const modes = FAMILIES[family].modes.length;
    const n = FAMILIES[family].degrees[0].length;
    const notes = (tonic, mode) =>
      pitches({ family, mode, tonic, dir: 'up' })
        .slice(0, n)
        .map((m) => m % 12)
        .sort((a, b) => a - b)
        .join(',');
    const seen = new Set();
    for (let tonic = 0; tonic < 12; tonic++)
      for (let mode = 0; mode < modes; mode++) {
        seen.add(noteSet(family, tonic, mode));
        for (let other = 0; other < 12; other++)
          for (let m2 = 0; m2 < modes; m2++)
            assert.equal(
              noteSet(family, tonic, mode) === noteSet(family, other, m2),
              notes(tonic, mode) === notes(other, m2),
              `${family} ${tonic}/${mode} vs ${other}/${m2}`,
            );
      }
    assert.equal(seen.size, count, family);
  });
  assert.equal(noteSet('wholeTone', 0, 0), noteSet('wholeTone', 2, 0)); // C = D whole tone
  assert.equal(noteSet('augmented', 0, 0), noteSet('augmented', 4, 0)); // C = E augmented
  assert.equal(noteSet('augmented', 0, 1), noteSet('augmented', 1, 0)); // C inverse = D♭ augmented
  assert.equal(noteSet('major', 0, 0), null);
  assert.equal(spelled(0, 'augmented', 1), 'C Db E F G# A');
});
