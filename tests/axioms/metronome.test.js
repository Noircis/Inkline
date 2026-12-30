// Axiom A39: a series of time signatures is played in time. See AXIOMS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forAll } from './gen.js';
import {
  DENS,
  EQ_VALUES,
  GROUP_SIZES,
  GROUP_VALUES,
  SUBDIVS,
  barSeconds,
  chunkEvents,
  groupChoices,
  lineView,
  nextPlace,
  planBar,
  sanitizeMetro,
  seriesLines,
} from '../../js/metronome.js';

const near = (a, b, msg) =>
  assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, b), `${msg}: ${a} instead of ${b}`);

/** Any time signature the metronome takes, with its groups. */
const line = (r) => {
  const num = r.int(1, 32);
  const den = r.pick(DENS);
  const l = { bars: r.int(1, 5), num, den, groups: r.pick(groupChoices(num, den)), subdiv: r.pick(SUBDIVS) };
  return r.chance(0.4) ? { ...l, eq: [r.pick(EQ_VALUES), r.pick(EQ_VALUES)] } : l;
};
const series = (r) => {
  const { bars, eq, ...first } = line(r);
  const more = r.list(1, 5, () => line(r));
  return sanitizeMetro({
    ...first,
    tempo: r.int(20, 400),
    swing: r.int(50, 75),
    poly: { on: r.chance(0.3), n: r.int(2, 16), bars: r.int(1, 4) },
    grouping: { on: r.chance(0.3), value: r.pick(GROUP_VALUES), n: r.pick(GROUP_SIZES) },
    seq: { on: true, unit: r.pick(EQ_VALUES), bars, eq, more },
  });
};
const sane = { valid: (s) => !!(s && s.seq && s.seq.on) };

test('A39: every bar of a series starts where the one before ends, with its own beats, round after round', () => {
  forAll(
    'A39 series',
    series,
    (s) => {
      const lines = seriesLines(s);
      const round = lines.flatMap((l, k) => Array.from({ length: l.bars }, (_, bar) => ({ line: k, bar })));
      const plans = [];
      let place = { line: 0, bar: 0 };
      for (let i = 0; i < 2 * round.length; i++) {
        assert.deepEqual(place, round[i % round.length]);
        plans.push(planBar(s, i, 0, 1, place));
        place = nextPlace(s, place);
      }
      const whole = chunkEvents(s, plans);
      let at = 0;
      let k = 0;
      const pulse = [];
      for (const p of plans) {
        const l = lines[p.place.line];
        const [a, b] = l.eq || [1, 1];
        // The note counted by the tempo lasts 60 / tempo; the equivalence says how long it is here.
        const beat = Math.max(0.015, (60 / s.tempo) * (16 / s.seq.unit) * (a / b) * (1 / l.den));
        for (let i = 0; i < l.num; i++) {
          const m = whole.marks[k++];
          assert.deepEqual([m.line, m.lineBar, m.beat], [p.place.line, p.place.bar, i]);
          near(m.t, at + i * beat, `beat ${i + 1} of bar ${plans.indexOf(p) + 1}`);
          pulse.push(m.t);
        }
        near(barSeconds(s, p), l.num * beat, 'length of the bar');
        at += l.num * beat;
      }
      assert.equal(k, whole.marks.length);
      near(whole.duration, at, 'length of two rounds');
      assert.ok(whole.events.every((e) => e.t > -1e-9 && e.t < at));
      // Cut anywhere into chunks, as the engine does, it is the same sound.
      const cut = Math.floor(plans.length / 2);
      const [x, y] = [chunkEvents(s, plans.slice(0, cut)), chunkEvents(s, plans.slice(cut), cut)];
      const joined = [...x.events, ...y.events.map((e) => ({ ...e, t: e.t + x.duration }))];
      assert.equal(joined.length, whole.events.length);
      joined.map((e) => e.t).sort((p, q) => p - q);
      joined.forEach((e, i) => near(e.t, whole.events[i].t, 'sound across two chunks'));
      // Alone, a line plays the same clicks.
      round.forEach((p, i) => assert.equal(planBar(s, i, 0, 1).place.line, p.line));
      assert.ok(lineView(s, 0).pace);
    },
    sane,
  );
});
