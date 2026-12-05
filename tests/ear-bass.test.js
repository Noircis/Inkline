// Ear training, fixed bass (2.32). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASS_QUALITIES,
  BASS_DEFAULTS,
  LEVELS,
  POSITIONS,
  ROLES,
  sanitizeBass,
  sanitizeBassBest,
  recordBest,
  planOf,
  pairsOf,
  rolesOf,
  roleOf,
  bassQuestion,
  nextBassQuestion,
  isRight,
  localName,
  chordEvents,
  arpEvents,
  demoEvents,
  rootEvents,
  seriesOf,
  sessionSeries,
  maskedSymbol,
  seriesEvents,
} from '../js/ear-bass.js';
import { qualityOf } from '../js/ear-chords.js';
import { chordTones, chordOk } from '../js/chords.js';
import { initLang } from '../js/i18n.js';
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

const pcs = (notes) => [...new Set(notes.map((m) => ((m % 12) + 12) % 12))].sort((a, b) => a - b);

test('the example of the method: C in the bass, major sevenths', () => {
  const got = POSITIONS.map((i) => bassQuestion('maj7', i, 48));
  assert.deepEqual(
    got.map((q) => q.symbol),
    ['CMaj7', 'AbMaj7/C', 'FMaj7/C', 'DbMaj7/C'],
  );
  assert.deepEqual(
    got.map((q) => q.role),
    ['R', '3', '5', '7'],
  );
  // Sung from the bass: only the inversion changes.
  assert.deepEqual(got[1].names, ['C', 'Eb', 'G', 'Ab']);
  assert.deepEqual(got[2].names, ['C', 'E', 'F', 'A']);
  assert.deepEqual(got[3].names, ['C', 'Db', 'F', 'Ab']);
  got.forEach((q) => assert.equal(q.notes[0], 60));
});

test('every question: the bass is the chord tone, the symbol is the chord heard', () => {
  for (let bass = 43; bass < 55; bass++)
    BASS_QUALITIES.forEach((id) => {
      const q = qualityOf(id);
      q.tones.forEach((_, idx) => {
        const b = bassQuestion(id, idx, bass);
        // The arpeggio starts on the bass note an octave up, and rises.
        assert.equal(b.notes[0], bass + 12, b.symbol);
        assert.equal(b.names[0], b.bassName, b.symbol);
        b.notes.slice(1).forEach((m, k) => assert.ok(m > b.notes[k], b.symbol));
        assert.ok(b.notes[b.notes.length - 1] - b.notes[0] < 12, b.symbol);
        assert.ok(b.notes.some((m) => m % 12 === b.rootPc));
        assert.ok(chordOk(b.symbol), b.symbol);
        const t = chordTones(b.symbol);
        assert.deepEqual(pcs([t.bass, ...t.notes]), pcs(b.notes), b.symbol);
      });
    });
});

test('spelling from the bass: flats or sharps, as in the chord', () => {
  assert.equal(bassQuestion('hdim7', 2, 48).symbol, 'F#m7b5/C');
  assert.equal(bassQuestion('maj7', 1, 49).symbol, 'AMaj7/C#');
  assert.equal(bassQuestion('min7', 1, 49).symbol, 'Bbm7/Db');
  assert.equal(bassQuestion('sus7', 1, 48).symbol, 'G7sus4/C');
});

test('no two chords of the module sound the same over the same bass', () => {
  const seen = new Map();
  BASS_QUALITIES.forEach((id) =>
    qualityOf(id).tones.forEach((_, idx) => {
      const b = bassQuestion(id, idx, 48);
      const key = pcs(b.notes).join(',');
      assert.ok(!seen.has(key), `${b.symbol} = ${seen.get(key)}`);
      seen.set(key, b.symbol);
    }),
  );
});

test('roles: third, fourth of a sus chord, fifth, seventh', () => {
  assert.deepEqual([0, 3, 4, 5, 6, 7, 8, 10, 11].map(roleOf), ['R', '3', '3', '4', '5', '5', '5', '7', '7']);
  const s = sanitizeBass({ level: 0, set: ['maj', 'sus7'], pos: [1, 3] });
  assert.deepEqual(rolesOf(s), ['3', '4', '7']);
  // A triad has no seventh.
  assert.deepEqual(
    pairsOf({ set: ['maj'], pos: [0, 3] }).map((p) => p.idx),
    [0],
  );
});

test('levels: from the major triad to six seventh chords, all of the module', () => {
  assert.equal(LEVELS.length, 7);
  assert.deepEqual(rolesOf(sanitizeBass({ level: 1 })), ['R', '5']);
  assert.deepEqual(rolesOf(sanitizeBass({ level: 2 })), ['R', '3', '5']);
  assert.deepEqual(rolesOf(sanitizeBass({ level: 7 })), ['R', '3', '4', '5', '7']);
  LEVELS.forEach((l) => l.set.forEach((id) => assert.ok(BASS_QUALITIES.includes(id))));
  assert.deepEqual(planOf(sanitizeBass({ level: 0, set: ['dim'], pos: [0, 2] })), {
    set: ['dim'],
    pos: [0, 2],
  });
});

test('settings: validated, defaults, one quality and two positions at least', () => {
  assert.deepEqual(sanitizeBass(null), { ...BASS_DEFAULTS, set: BASS_DEFAULTS.set, pos: BASS_DEFAULTS.pos });
  const s = sanitizeBass({
    level: 9,
    mode: 'x',
    fixed: 'no',
    answer: 'chord',
    mic: false,
    series: 7,
    set: ['dim7', 'min'],
    pos: [3],
  });
  assert.equal(s.level, 1);
  assert.equal(s.mode, 'sing');
  assert.equal(s.fixed, true);
  assert.equal(s.answer, 'chord');
  assert.equal(s.mic, false);
  assert.equal(s.series, 10);
  assert.deepEqual(s.set, ['min']);
  assert.deepEqual(s.pos, [0, 1, 2, 3]);
  assert.equal(sanitizeBass({ level: 0 }).level, 0);
});

test('draw: roles often missed come more often, never the same role twice from three', () => {
  const s = sanitizeBass({ level: 3 });
  const rnd = rng(7);
  const count = {};
  let last = null;
  const stats = { 7: { asked: 10, right: 0 } };
  for (let i = 0; i < 2000; i++) {
    const q = nextBassQuestion(s, stats, rnd, last);
    assert.notEqual(q.role, last);
    assert.equal(q.bass, 48);
    last = q.role;
    count[q.role] = (count[q.role] || 0) + 1;
  }
  assert.ok(count['7'] > count.R, JSON.stringify(count));
  // Random bass: G2 to F♯3.
  const r = sanitizeBass({ level: 6, fixed: false });
  for (let i = 0; i < 200; i++) {
    const q = nextBassQuestion(r, {}, rnd);
    assert.ok(q.bass >= 43 && q.bass <= 54);
  }
});

test('answers: by role or by root', () => {
  const q = bassQuestion('maj7', 1, 48);
  assert.ok(isRight(q, '3', 'pos'));
  assert.ok(!isRight(q, '5', 'pos'));
  assert.ok(isRight(q, '8', 'chord'));
  assert.ok(!isRight(q, '3', 'chord'));
});

test('best scores: by mode and level, only better ones, not imitate nor free', () => {
  const s = sanitizeBass({ level: 3, mode: 'recognize' });
  let b = recordBest({}, s, 7, 10);
  assert.deepEqual(b, { recognize: { 3: 70 } });
  assert.equal(recordBest(b, s, 6, 10), b);
  b = recordBest(b, s, 9, 10);
  assert.equal(b.recognize[3], 90);
  assert.equal(recordBest(b, { ...s, mode: 'imitate' }, 10, 10), b);
  assert.equal(recordBest(b, { ...s, level: 0 }, 10, 10), b);
  assert.deepEqual(sanitizeBassBest({ sing: { 1: 80, 9: 50, 2: 120 }, x: {} }), { sing: { 1: 80 } });
});

test('sound: chord with its bass, arpeggio over the held bass, demo', () => {
  const q = bassQuestion('maj7', 1, 48);
  assert.deepEqual(chordEvents(q)[0].midi, [48, 60, 63, 67, 68]);
  assert.deepEqual(rootEvents(q)[0].midi, [68]);
  const arp = arpEvents(q);
  assert.deepEqual(arp[0].midi, [48]);
  assert.deepEqual(
    arp.slice(1).map((e) => e.midi[0]),
    q.notes,
  );
  // The bass lasts until the last note ends.
  const end = (e) => e.at + e.dur;
  assert.ok(end(arp[0]) >= Math.max(...arp.slice(1).map(end)) - 0.01);
  const demo = demoEvents(q);
  assert.equal(demo.length, 1 + arp.length);
  assert.ok(demo[1].at > 2);
});

test('note names in both languages, every label translated', () => {
  initLang('fr');
  assert.equal(localName('Ab'), 'La♭');
  assert.equal(localName('F#'), 'Fa♯');
  initLang('en');
  assert.equal(localName('Ab'), 'A♭');
  ROLES.forEach((r) => {
    assert.ok(fr.bass.roles[r] && en.bass.roles[r], r);
    assert.ok(fr.bass.labels[r] && en.bass.labels[r], r);
  });
  LEVELS.forEach((l) => assert.ok(fr.bass.levels[l.id] && en.bass.levels[l.id], l.id));
});

test('series: every chord of a quality over one bass, in the order of the chord tones', () => {
  const sr = seriesOf('maj7', [3, 0, 2, 1], 48);
  assert.deepEqual(
    sr.chords.map((q) => q.symbol),
    ['CMaj7', 'AbMaj7/C', 'FMaj7/C', 'DbMaj7/C'],
  );
  assert.deepEqual(sr.chords.map(maskedSymbol), ['?', '?/C', '?/C', '?/C']);
  // A triad: no seventh.
  assert.equal(seriesOf('maj', POSITIONS, 48).chords.length, 3);
  assert.equal(seriesOf('maj', [3], 48).chords.length, 0);
});

test('session: one series per quality of the level, on C or each on its own bass', () => {
  const on = sessionSeries(sanitizeBass({ level: 6 }), rng(3));
  assert.deepEqual(
    on.map((x) => x.id),
    ['maj7', 'min7', 'dom7'],
  );
  on.forEach((x) => {
    assert.equal(x.bass, 48);
    assert.equal(x.chords.length, 4);
  });
  assert.deepEqual(
    sessionSeries(sanitizeBass({ level: 1 }), rng(1))[0].chords.map((q) => q.symbol),
    ['C', 'F/C'],
  );
  const rnd = sessionSeries(sanitizeBass({ level: 7, fixed: false }), rng(5));
  rnd.forEach((x) => {
    assert.ok(x.bass >= 43 && x.bass <= 54);
    x.chords.forEach((q) => assert.equal(q.bass, x.bass));
  });
  // Free level: positions without the seventh leave a triad its chords.
  const free = sessionSeries(sanitizeBass({ level: 0, set: ['maj', 'dom7'], pos: [0, 3] }), rng(1));
  assert.deepEqual(
    free.map((x) => x.chords.length),
    [1, 2],
  );
});

test('series sound: every arpeggio in turn over the bass', () => {
  const sr = seriesOf('maj7', POSITIONS, 48);
  const ev = seriesEvents(sr);
  assert.equal(ev.length, 4 * 5);
  const starts = ev.filter((e) => e.midi.length === 1 && e.midi[0] === 48).map((e) => e.at);
  assert.equal(starts.length, 4);
  starts.slice(1).forEach((x, i) => assert.ok(x > starts[i] + 2));
});
