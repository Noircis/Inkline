// Axioms A6 to A10 and A23: pitches, measures, play order, chords and sounds agree with each
// other. See AXIOMS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forAll, items, staff, omit, okItems, okStaff, CHORDS } from './gen.js';
import {
  INSTRUMENTS,
  STAFF_TIMES,
  STEP_MIN,
  STEP_MAX,
  DUR,
  groupStarts,
  mlen,
  qlen,
} from '../../js/model.js';
import { midiOf, degreeOf, keyAcc, stepForDegree, resolvePitches } from '../../js/pitch.js';
import { changeInstrument } from '../../js/transpose.js';
import { transposeChord, chordInfo } from '../../js/chords.js';
import { normalizeStaff, resizeEvent } from '../../js/measure-fit.js';
import { segmentMeasures } from '../../js/rhythm.js';
import { partsOf, partView } from '../../js/parts.js';
import { scoreMeasures, scorePlayOrder, scoreEvents, scoreSegment, chordTimeline } from '../../js/score.js';
import { clickTimeline } from '../../js/block-click.js';
import { gridPlayOrder } from '../../js/grid.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} instead of ${b}`);
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const pc = (m) => ((m % 12) + 12) % 12;

// ---------- A6: pitches ----------

test('A6: a staff position and its MIDI pitch agree, in both clefs and every key', () => {
  const MAJOR = [2, 2, 1, 2, 2, 2, 1];
  for (const clef of ['treble', 'bass']) {
    for (const s of range(STEP_MIN, STEP_MAX)) {
      assert.equal(midiOf(clef, s + 7, 0) - midiOf(clef, s, 0), 12);
      assert.equal(pc(midiOf(clef, s, 0)), [0, 2, 4, 5, 7, 9, 11][degreeOf(clef, s)]);
      for (const d of range(0, 6)) {
        const near3 = stepForDegree(clef, d, s);
        assert.ok(degreeOf(clef, near3) === d && Math.abs(near3 - s) <= 3);
      }
    }
    // Reading a key signature gives the major scale of its tonic.
    for (const ks of range(-7, 7)) {
      const scale = range(0, 7).map((s) => midiOf(clef, s, keyAcc(clef, s, ks)));
      const tonic = scale.findIndex((m) => pc(m) === pc(ks * 7));
      assert.ok(tonic >= 0, `tonic of ${ks}`);
      range(0, 6).forEach((k) => {
        const s = tonic + k;
        const up = midiOf(clef, s + 1, keyAcc(clef, s + 1, ks)) - midiOf(clef, s, keyAcc(clef, s, ks));
        assert.equal(up, MAJOR[k], `${clef} ${ks} degree ${k + 1}`);
      });
    }
  }
});

test('A6: a written accidental holds until the end of its measure, and no further', () => {
  forAll(
    'A6 accidentals',
    (r) => staff(r, { parts: 1 }),
    (b) => {
      const got = resolvePitches(b);
      const shift = INSTRUMENTS.find((x) => x.key === (b.tr || 'C')).semis;
      // Another way to compute it: measure by measure, as they are drawn.
      const want = b.items.map(() => []);
      segmentMeasures(b.items, b.time).forEach((m) => {
        const written = {};
        m.idx.forEach((i) => {
          const it = b.items[i];
          const prev = b.items[i - 1];
          if (it.r || b.clef === 'rhythm') return;
          if (prev && prev.tie && !prev.r) want[i] = want[i - 1];
          else
            want[i] = [it, ...(it.x || [])].map((h) => {
              if (h.a != null) written[h.s] = h.a;
              return midiOf(b.clef, h.s, written[h.s] ?? keyAcc(b.clef, h.s, b.ks)) - shift;
            });
        });
      });
      assert.deepEqual(got, want);
    },
    { valid: okStaff },
  );
});

test('A6: changing the instrument keeps the sound, there and back', () => {
  forAll(
    'A6 transpose',
    (r) => ({ b: staff(r, { parts: 1 }), to: r.pick(INSTRUMENTS).key }),
    ({ b, to }) => {
      // (B sharp and C in one chord: the same sound, one note is enough.)
      const sound = (x) => resolvePitches(x).map((m) => [...new Set(m)].sort((p, q) => p - q));
      // Not for a chord wider than 19 positions: no octave shift may bring it back on the staff.
      const wide = (it) => {
        const all = [it, ...(it.x || [])].map((h) => h.s);
        return !it.r && Math.max(...all) - Math.min(...all) > 19;
      };
      if (b.items.some(wide)) return;
      const from = b.tr || 'C';
      const before = sound(b);
      const work = structuredClone(b);
      const there = changeInstrument(work, to).octaves;
      const mid = sound(work);
      const back = changeInstrument(work, from).octaves;
      const after = sound(work);
      assert.equal(work.tr || 'C', from);
      // Notes too high or low for the staff are moved by octaves, and the user is told.
      const classes = (m) => [...new Set(m.map(pc))].sort();
      const same = (p, q, exact) => assert.deepEqual(exact ? p : p.map(classes), exact ? q : q.map(classes));
      same(mid, before, !there);
      same(after, before, !there && !back);
      work.items.forEach((it) =>
        assert.ok(it.r || b.clef === 'rhythm' || (it.s >= STEP_MIN && it.s <= STEP_MAX)),
      );
    },
    { valid: ({ b, to }) => INSTRUMENTS.some((x) => x.key === to) && okStaff(b) },
  );
});

test('A6: a chord symbol transposed there and back keeps its notes', () => {
  for (const c of CHORDS.filter((x) => chordInfo(x)))
    for (const a of INSTRUMENTS)
      for (const b of INSTRUMENTS) {
        const back = transposeChord(
          transposeChord(c, b.steps - a.steps, b.semis - a.semis),
          a.steps - b.steps,
          a.semis - b.semis,
        );
        assert.deepEqual(omit(chordInfo(back), 'name'), omit(chordInfo(c), 'name'), `${c} ${a.key} ${b.key}`);
      }
});

// ---------- A7: measures ----------

/** Notes as typed, before they are fitted into measures (no `auto`). */
const typed = (r) => {
  const time = r.pick(STAFF_TIMES);
  return { time, items: items(r, r.pick(['treble', 'rhythm']), time, { raw: true }) };
};

/** Duration of a list of items. */
const total = (list) => list.reduce((t, it) => t + qlen(it), 0);

/** Checks that no measure is longer than its meter. */
function noOverflow(list, time) {
  segmentMeasures(list, time).forEach((m, k) => {
    const len = total(m.idx.map((i) => list[i]));
    assert.ok(len <= mlen(time) + 1e-6, `measure ${k + 1}: ${len} quarters in ${time}`);
  });
}

test('A7: notes fitted into measures: none overflows, each keeps its length, pitch and marks', () => {
  forAll(
    'A7',
    typed,
    ({ time, items: list }) => {
      const { items: out, startOf } = normalizeStaff(list, time);
      const stacks = out.flatMap((it) => (it.x ? [it.x] : []));
      assert.equal(new Set(stacks).size, stacks.length, 'pieces share their notes');
      noOverflow(out, time);
      near(total(out), total(list), 'total duration');
      assert.deepEqual(normalizeStaff(out, time).items, out, 'a second time changes something');
      list.forEach((it, i) => {
        const pieces = out.slice(startOf[i], startOf[i + 1]);
        near(total(pieces), qlen(it), `note ${i}`);
        const last = pieces[pieces.length - 1];
        pieces.forEach((p, k) => {
          assert.deepEqual([p.s, p.x, p.r, p.tup], [it.s, it.x, it.r, it.tup]);
          if (p !== last) assert.ok(p.auto && (it.r || p.tie), 'pieces are tied');
          if (k) assert.deepEqual([p.a, p.c, p.rs, p.end], [undefined, undefined, undefined, undefined]);
        });
        assert.deepEqual(
          [pieces[0].a, pieces[0].c, pieces[0].rs, pieces[0].end],
          [it.a, it.c, it.rs, it.end],
        );
        assert.deepEqual([last.bar, last.tie, last.auto], [it.bar, it.tie, undefined]);
      });
    },
    { valid: (v) => okItems(v.items, v.time) },
  );
});

test('A7: a new meter refits the staff without changing its total duration', () => {
  forAll(
    'A7 meter',
    (r) => ({ ...typed(r), to: r.pick(STAFF_TIMES) }),
    ({ time, to, items: list }) => {
      const out = normalizeStaff(normalizeStaff(list, time).items, to).items;
      noOverflow(out, to);
      near(total(out), total(list), 'total duration');
      assert.deepEqual(normalizeStaff(out, to).items, out);
    },
    { valid: (v) => STAFF_TIMES.includes(v.to) && okItems(v.items, v.time) },
  );
});

test('A7: changing a duration leaves full measures full, and shortening moves nothing', () => {
  forAll(
    'A7 resize',
    (r) => ({ ...typed(r), at: r.int(0, 30), d: r.pick(Object.keys(DUR)), dot: r.chance(0.3) }),
    ({ time, items: list, at, d, dot }) => {
      const { items: out } = normalizeStaff(list, time);
      const i = at % out.length;
      if (!out.length || out[i].tup) return; // a triplet is only ever changed as a whole
      const value = { d, dot: dot && d !== '16' };
      const res = resizeEvent(out, time, i, value);
      noOverflow(res.items, time);
      assert.deepEqual(normalizeStaff(res.items, time).items, res.items);
      assert.ok(res.items[res.index], 'the note changed is still there');
      assert.ok(total(res.items) >= total(out) - 1e-6, 'the staff got shorter');
    },
    { valid: (v) => Object.hasOwn(DUR, v.d) && v.at >= 0 && okItems(v.items, v.time) },
  );
});

// ---------- A8: play order ----------

/** A structure of repeats and endings, on a chart and on a staff. */
const structure = (r) =>
  r.list(1, 14, () => ({
    ...(r.chance(0.2) ? { rs: true } : {}),
    ...(r.chance(0.3) ? { rep: true } : {}),
    ...(r.chance(0.35) ? { end: r.int(1, 3) } : {}),
  }));

const asScore = (ms) =>
  ms.map((m) => ({ parts: [], len: 4, full: true, rs: !!m.rs, type: m.rep ? 'rep' : 'single', end: m.end }));
const asChart = (ms) =>
  ms.map((m) => ({ ch: [], ...(m.rs ? { rs: true } : {}), ...(m.rep ? { re: true } : {}), ending: m.end }));

test('A8: every measure is played, in order, and the playback ends', () => {
  forAll('A8', structure, (ms) => {
    const order = scorePlayOrder(asScore(ms));
    assert.deepEqual(gridPlayOrder(asChart(ms)), order, 'a chart plays like a staff');
    assert.deepEqual(
      [...new Set(order)].sort((a, b) => a - b),
      range(0, ms.length - 1),
      'a measure is missing',
    );
    assert.equal(order[0], 0);
    assert.equal(order[order.length - 1], ms.length - 1);
    const seen = new Set();
    order.forEach((i, k) => {
      const next = order[k + 1];
      seen.add(i);
      if (next === undefined || next === i + 1) return;
      if (next <= i) assert.ok(ms[i].rep, `${i + 1} → ${next + 1}: back without a repeat sign`);
      else
        assert.ok(
          ms[i + 1].end && ms[next].end > ms[i + 1].end && range(i + 1, next - 1).every((j) => seen.has(j)),
          `${i + 1} → ${next + 1}: jumps over something else than an ending already played`,
        );
    });
  });
});

test('A8: usual forms', () => {
  /** `|:` `:|` `1.` `2.` `3.` in front of (or after) letters. */
  const play = (txt) => {
    const names = [];
    const ms = txt.split(' ').map((w) => {
      names.push(w.replace(/[^A-Z]/g, ''));
      const n = /(\d)\./.exec(w);
      return { rs: w.startsWith('|:'), rep: w.endsWith(':|'), ...(n ? { end: Number(n[1]) } : {}) };
    });
    assert.deepEqual(gridPlayOrder(asChart(ms)), scorePlayOrder(asScore(ms)));
    return scorePlayOrder(asScore(ms))
      .map((i) => names[i])
      .join('');
  };
  assert.equal(play('A B'), 'AB');
  assert.equal(play('A B:| C'), 'ABABC');
  assert.equal(play('A |:B C:| D'), 'ABCBCD');
  assert.equal(play('A:| B:|'), 'AABB');
  assert.equal(play('|:A 1.B:| 2.C D'), 'ABACD');
  assert.equal(play('|:A 1.B:| 2.C:| 3.D E'), 'ABACADE');
  assert.equal(play('|:A 1.B C:| 2.D E |:F 1.G:| 2.H'), 'ABCADEFGFH');
  assert.equal(play('|:A 1.B:| C'), 'ABABC'); // a lone 1st ending is played again
  assert.equal(play('|:A 1.B:| C 2.D'), 'ABABCD'); // C comes before the 2nd ending: not skipped
  assert.equal(play('|:A 1.B:| |:C 2.D:|'), 'ABABCDCD'); // not the 2nd ending of another repeat
});

// ---------- A9, A10, A23: sounds ----------

test('A10: one sound event per note and per pass, as long as it is written', () => {
  forAll(
    'A10',
    staff,
    (b) => {
      const { events, total: end, passes } = scoreEvents(b);
      const ms = scoreMeasures(b);
      const order = scorePlayOrder(ms);
      assert.deepEqual(
        passes.map((p) => p.m),
        order,
      );
      const count = order.reduce(
        (t, m) => t + ms[m].parts.reduce((n, p) => n + (p ? p.idx.length : 0), 0),
        0,
      );
      assert.equal(events.length, count);
      events.forEach((e, k) => {
        assert.ok(
          e.end > e.start && e.start >= 0 && e.end <= end + 1e-6,
          `event ${k}: ${e.start} to ${e.end}`,
        );
        assert.ok(!k || e.start >= events[k - 1].start, 'sorted');
        const p = partsOf(b)[e.k];
        assert.equal(e.rest, !!p.items[e.i].r);
        assert.equal(e.midis.length > 0, !e.rest && p.clef !== 'rhythm');
      });
      near(
        scoreEvents({ ...b, swing: false }).total,
        order.reduce((t, m) => t + ms[m].len, 0),
        'total',
      );
    },
    { valid: okStaff },
  );
});

test('A10: without swing, durations are those of the notes, tied ones added up', () => {
  forAll(
    'A10 durations',
    (r) => ({ ...staff(r, { parts: 1 }), swing: false }),
    (b) => {
      const { events } = scoreEvents(b);
      events.forEach((e, k) => {
        if (e.held) return;
        let len = qlen(b.items[e.i]);
        if (!e.rest) for (let j = k + 1; events[j] && events[j].held; j++) len += qlen(b.items[events[j].i]);
        near(e.end - e.start, len, `event ${k}`);
      });
      const pitches = resolvePitches(partView(b, 0));
      events.forEach((e) => assert.deepEqual(e.midis, pitches[e.i]));
    },
    { valid: okStaff },
  );
});

test('A10: with swing, a full measure keeps its length and its beats, a pickup eighth is an offbeat', () => {
  forAll(
    'A10 swing',
    (r) => ({ ...staff(r, { parts: 1, triplets: false }), time: '4/4', swing: true }),
    (b) => {
      const { events, passes, total: end } = scoreEvents(b);
      const ms = scoreMeasures(b);
      passes.forEach((p, k) => {
        const next = k + 1 < passes.length ? passes[k + 1].start : end;
        const { len, parts } = ms[p.m];
        if (len !== 4) return;
        near(next - p.start, 4, `measure ${p.m + 1}`);
        events
          .filter((e) => e.pass === k)
          .forEach((e) => {
            const on = parts[0].on[parts[0].idx.indexOf(e.i)];
            if (Number.isInteger(on)) near(e.start - p.start, on, `note ${e.i}`);
          });
      });
    },
    { valid: okStaff },
  );
  const eighth = { d: '8', s: 4 };
  const pickup = { type: 'staff', clef: 'treble', time: '4/4', swing: true };
  const tune = [{ ...eighth, bar: 'single' }, eighth, eighth, { d: 'h', dot: true, s: 4 }];
  const starts = scoreEvents({ ...pickup, items: tune }).events.map((e) => e.start);
  [0, 1 / 3, 1, 4 / 3].forEach((t, k) => near(starts[k], t, `note ${k}`));
});

test('A9: the chords played follow one another, without a gap or an overlap', () => {
  forAll(
    'A9',
    staff,
    (b) => {
      const { events, total: end } = scoreEvents(b);
      const spans = chordTimeline(b, events, end);
      spans.forEach((s, k) => {
        assert.ok(s.start >= 0 && s.end > s.start, `chord ${k}: ${s.start} to ${s.end}`);
        assert.equal(s.end, k + 1 < spans.length ? spans[k + 1].start : end);
      });
      // Every symbol is heard at its place, unless it repeats the chord a tied note already holds.
      const parts = partsOf(b);
      events.forEach((e) => {
        const it = parts[e.k].items[e.i];
        if (!it.c) return;
        const now = spans.filter((s) => s.start <= e.start + 1e-6).pop();
        if (parts.length === 1) assert.equal(now && now.name, it.c, `symbol of note ${e.i}`);
        if (e.held && now && now.name === it.c) return;
        assert.ok(now && Math.abs(now.start - e.start) < 1e-6, `symbol of note ${e.i} not heard`);
      });
    },
    { valid: okStaff },
  );
});

test('A23: a part of a staff played alone starts at 0 and stays in its own duration', () => {
  forAll(
    'A23',
    (r) => ({ b: staff(r), from: r.int(0, 12), len: r.int(0, 6) }),
    ({ b, from, len }) => {
      const n = scoreMeasures(b).length;
      if (!n) return;
      const a = from % n;
      const seg = scoreSegment(b, a, Math.min(n - 1, a + len));
      assert.ok(seg, 'every measure can be played alone');
      seg.events.forEach((e) => {
        assert.ok(e.start >= -1e-6 && e.end > e.start && e.end <= seg.total + 1e-6, `${e.start} to ${e.end}`);
      });
      const first = seg.events.filter((e) => Math.abs(e.start) < 1e-6);
      assert.ok(first.length && first.every((e) => !e.held), 'the first notes are attacked');
    },
    { valid: (v) => v.from >= 0 && v.len >= 0 && okStaff(v.b) },
  );
});

test('A24: the click falls on the beats of the measures as written, and a loop keeps the count', () => {
  forAll(
    'A24',
    (r) => ({ b: staff(r), from: r.int(0, 12), len: r.int(0, 6), part: r.chance(0.5) }),
    ({ b, from, len, part }) => {
      const measures = scoreMeasures(b);
      if (!measures.length) return;
      const ML = mlen(b.time);
      const starts = groupStarts(b);
      const a = from % measures.length;
      const { passes, total } = part ? scoreSegment(b, a, a + len) : scoreEvents(b);
      const { clicks, loopEnd, countIn, countLen } = clickTimeline(b, passes, total);
      const at = (t) => clicks.find((c) => Math.abs(c.start - t) < 1e-6);

      clicks.forEach((c, i) => {
        assert.ok(c.start >= 0 && c.start < loopEnd, `click at ${c.start}`);
        assert.ok(!i || c.start > clicks[i - 1].start + 1e-6, 'two clicks at once');
      });
      const pickup = (m) => m === 0 && measures.length > 1 && measures[0].len < ML - 1e-6;
      passes.forEach(({ m, start }, j) => {
        const next = passes[j + 1];
        if (Math.abs(measures[m].len - ML) < 1e-6)
          starts.forEach((q, beat) =>
            assert.equal(at(start + q)?.beat, beat, `beat ${beat} of measure ${m}`),
          );
        // Counted back from the next measure, a pickup has the last beats.
        else if (pickup(m) && next)
          starts.forEach((q, beat) => {
            const t = next.start - ML + q;
            if (t > start - 1e-6) assert.equal(at(t)?.beat, beat, `pickup, beat ${beat}`);
          });
      });

      // From the count-in to the first pass, and from one pass to the next: no beat missed or added.
      const follow = (list, end) => {
        const before = list.at(-1);
        const first = clicks[0];
        if (!before || !first) return;
        const steps = (first.beat - before.beat + starts.length) % starts.length || starts.length;
        assert.equal(steps, 1, 'the count goes on');
        const gap = end + first.start - before.start;
        const want = first.beat ? starts[first.beat] - starts[before.beat] : ML - starts[before.beat];
        near(gap, want, 'time between two beats');
      };
      assert.ok(countLen >= ML / 2 - 1e-6 && countLen < 1.5 * ML);
      // (Not for a pickup repeated alone: it is counted back twice.)
      if (measures[passes[0].m].len >= ML - 1e-6 || (pickup(passes[0].m) && passes[1]?.m !== 0)) {
        if (!b.swing) follow(countIn, countLen);
        const last = measures[passes.at(-1).m];
        if (!b.swing && last.len <= ML + 1e-6) follow(clicks, loopEnd);
      }
      assert.ok(loopEnd >= total && loopEnd < total + ML);
    },
    { valid: (v) => v.from >= 0 && v.len >= 0 && okStaff(v.b) },
  );
});

test('A24: pickups, repeats and loops, the usual forms', () => {
  const q = (more = {}) => ({ d: 'q', s: 4, ...more });
  const click = (items, more = {}) => {
    const b = { type: 'staff', clef: 'treble', time: '4/4', items, ...more };
    const { passes, total } = scoreEvents(b);
    const c = clickTimeline(b, passes, total);
    return { ...c, total, accents: c.clicks.filter((x) => x.beat === 0).map((x) => x.start) };
  };
  const bar = [q(), q(), q(), q()];
  const up = q({ bar: 'single' });
  // 1 + 4 + 3: the loop starts again at once, the count-in leaves the 4th beat to the pickup.
  let c = click([up, ...bar, q(), q(), q({ bar: 'final' })]);
  assert.deepEqual([c.accents, c.loopEnd, c.countLen], [[1, 5], 8, 3]);
  // 1 + 4 + 4: three beats are counted before the pickup comes back.
  c = click([up, ...bar, ...bar]);
  assert.deepEqual([c.accents, c.total, c.loopEnd], [[1, 5, 9], 9, 12]);
  // Three beats of pickup: one beat is not enough to count in.
  c = click([q(), q(), up, ...bar]);
  assert.deepEqual([c.accents, c.countLen], [[3, 7], 5]);
  // A measure cut in two by a repeat sign: 3 beats, then 1.
  c = click([...bar, q(), q(), q({ bar: 'rep' }), q({ bar: 'single' }), ...bar]);
  assert.deepEqual(c.accents, [0, 4, 7, 11, 15]);
  // An incomplete measure closed by a barline is as short as its notes.
  c = click([q(), q({ bar: 'single' }), ...bar, q(), q({ bar: 'single' }), ...bar]);
  assert.deepEqual([c.accents, c.total], [[2, 6, 8, 12], 12]);
  // Swing: the pickup eighth is an offbeat, the beat comes right after it.
  c = click([{ d: '8', s: 4, bar: 'single' }, ...bar], { swing: true });
  near(c.clicks[0].start, 1 / 3, 'first beat');
  assert.equal(c.clicks[0].beat, 0);
});

test('A6 A7 A9: reduced cases found by the axioms (2.40.3)', () => {
  const base = { type: 'staff', clef: 'treble', time: '4/4', tempo: 100, swing: false };
  // An ending opens a measure: the F sharp before it does not hold after it.
  const ending = {
    ...base,
    items: [
      { d: 'q', s: 8, a: 1 },
      { d: 'q', s: 8, end: 1 },
    ],
  };
  assert.deepEqual(resolvePitches(ending), [[78], [77]]);
  // A chord split at a barline, then transposed: its notes moved twice, the pieces shared them.
  const { items: split } = normalizeStaff(
    [
      { d: 'h', dot: true, r: true },
      { d: 'h', s: 0, x: [{ s: 2 }] },
    ],
    '4/4',
  );
  const chord = { ...base, items: split };
  changeInstrument(chord, 'Bb');
  assert.deepEqual(resolvePitches(chord), [[], [64, 67], [64, 67]]);
  // B sharp and C sharp for an alto sax: A and B flat, not twice A.
  const close = { ...base, items: [{ d: 'q', s: 4, a: 1, x: [{ s: 5, a: 1 }] }] };
  changeInstrument(close, 'Eb');
  assert.deepEqual(resolvePitches(close), [[72, 73]]);
  // The harmony changes under a held note.
  const held = {
    ...base,
    items: [
      { d: 'h', s: 4, c: 'Dm7', tie: true },
      { d: 'h', s: 4, c: 'G7' },
    ],
  };
  const { events, total: end } = scoreEvents(held);
  assert.deepEqual(
    chordTimeline(held, events, end).map((s) => [s.name, s.start, s.end]),
    [
      ['Dm7', 0, 2],
      ['G7', 2, 4],
    ],
  );
});
