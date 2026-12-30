/**
 * @module metronome/plan
 * @description
 * What the metronome plays: the clicks of a bar (pulses, subdivisions,
 * polyrhythm), silences and tempo ramp, the loop cycle and the chunks of the
 * stream mode. Part of {@link module:metronome|metronome}, which re-exports
 * everything.
 */

import { groupingBars, groupingNotes, heardLevels } from './grouping.js';
import { SUB_CLICKS, audible, pulseSeconds } from './meter.js';
import { barsBefore, hasSeries, lineView, placeOf, seriesBars, seriesLines } from './series.js';

/**
 * Offsets (fraction of the pulse) of the subdivision clicks. A grouping has
 * its own value: the subdivision is silent meanwhile.
 * @param {module:metronome~MetroSettings} s
 * @returns {Array.<number>}
 */
export function subOffsets(s) {
  if (s.grouping.on) return [];
  if (s.subdiv === '8') return [s.swing / 100];
  const n = SUB_CLICKS[s.subdiv] || 1;
  return Array.from({ length: n - 1 }, (_, k) => (k + 1) / n);
}

/**
 * A sound.
 * @typedef {Object} MetroEvent
 * @property {number} t Time (s) from the start of the cycle (or chunk).
 * @property {'pulse'|'sub'|'poly'|'group'} kind
 * @property {number} level 1 to 4.
 */

/**
 * Start of a pulse, for the lights.
 * @typedef {Object} MetroMark
 * @property {number} t Time (s) from the start of the cycle (or chunk).
 * @property {number} beat Pulse in the bar (from 0).
 * @property {number} bar Bar index (in the cycle, or since the start).
 * @property {number} phrase Bar since the start of the grouping (2.45).
 * @property {number} level Effective level (0 = silent by setting).
 * @property {boolean} silent Silenced by the silence modes (2.14).
 * @property {Array.<boolean>} [cut] Clicks silenced one by one (2.53), the pulse itself first.
 * @property {number} tempo Tempo of the bar (changes during a tempo ramp).
 * @property {number} [line] Line of the series (2.54).
 * @property {number} [lineBar] Bar of that line.
 */

/**
 * A polyrhythm hit, for its lights.
 * @typedef {Object} PolyMark
 * @property {number} t Time (s) from the start of the cycle (or chunk).
 * @property {number} hit Hit index (from 0 to `n - 1`).
 * @property {boolean} silent Falls on a silenced pulse, or a silenced click (2.53).
 */

/**
 * What one bar plays: its tempo and which pulses, or which clicks, are silenced.
 * @typedef {Object} BarPlan
 * @property {number} tempo
 * @property {?Array.<boolean>} mute Silenced pulses (`null`: none).
 * @property {Array.<boolean>} [cut] Silenced clicks (2.53), pulse after pulse, the pulse itself first in each.
 * @property {module:metronome/series~SeriesPlace} [place] Place in the series (2.54).
 */

/**
 * Is what sounds at position `x` of a bar silenced? It goes with its pulse,
 * or with the click it starts on or after.
 * @param {BarPlan} plan
 * @param {Array.<number>} offs Offsets of the subdivision clicks.
 * @param {number} x Position in pulses, from the start of the bar.
 * @returns {boolean}
 */
function silentAt(plan, offs, x) {
  const i = Math.floor(x + 1e-9);
  if (!plan.cut) return !!(plan.mute && plan.mute[i]);
  return plan.cut[i * (offs.length + 1) + offs.filter((f) => f <= x - i + 1e-9).length];
}

/**
 * Sounds and pulse starts of one bar. On a line of a series, the polyrhythm
 * counts the bars of the line, and the grouping those of the round.
 * @param {module:metronome~MetroSettings} settings
 * @param {BarPlan} plan
 * @param {number} t0 Start time (s) of the bar.
 * @param {number} bar Bar index stored in the marks.
 * @param {number} phrase Bar since the start of the grouping.
 * @param {Array.<MetroEvent>} events Filled.
 * @param {Array.<MetroMark>} marks Filled.
 * @param {Array.<PolyMark>} polys Filled.
 * @returns {number} Duration of the bar (s).
 */
function barEvents(settings, plan, t0, bar, phrase, events, marks, polys) {
  const { place } = plan;
  const s = lineView(settings, place ? place.line : 0);
  const at0 = place ? { line: place.line, lineBar: place.bar } : {};
  if (place) phrase = barsBefore(settings, place.line) + place.bar;
  const p = pulseSeconds(s, plan.tempo);
  const offs = subOffsets(s);
  const levels = heardLevels(s);
  for (let i = 0; i < s.num; i++) {
    const at = t0 + i * p;
    const n = offs.length + 1;
    const cut = plan.cut && plan.cut.slice(i * n, (i + 1) * n);
    const silent = cut ? cut[0] : !!(plan.mute && plan.mute[i]);
    const mark = { t: at, beat: i, bar, phrase, level: levels[i], silent, tempo: plan.tempo, ...at0 };
    marks.push(cut ? { ...mark, cut } : mark);
    if (silent && !cut) continue; // a silenced pulse takes its subdivisions with it
    if (levels[i] && !silent) events.push({ t: at, kind: 'pulse', level: levels[i] });
    offs.forEach((f, k) => {
      const lv = audible(s.subLevels[i * offs.length + k]);
      if (lv && !(cut && cut[k + 1])) events.push({ t: at + f * p, kind: 'sub', level: lv });
    });
  }
  for (const h of polyHits(s, place ? place.bar : bar)) {
    const at = t0 + h.f * s.num * p;
    const silent = silentAt(plan, offs, h.f * s.num);
    polys.push({ t: at, hit: h.hit, silent });
    const lv = audible(s.poly.levels[h.hit]);
    if (lv && !silent) events.push({ t: at, kind: 'poly', level: lv });
  }
  if (s.grouping.on)
    for (const n of groupingNotes(s, phrase)) {
      const silent = silentAt(plan, offs, n.a * s.num);
      if (n.level && !n.held && !silent)
        events.push({ t: t0 + n.a * s.num * p, kind: 'group', level: n.level });
    }
  return s.num * p;
}

// ---------- Polyrhythm (2.15) ----------

/** Polyrhythm bounds: hits, and bars they spread over. */
export const POLY_N_MIN = 2;
export const POLY_N_MAX = 16;
export const POLY_BARS_MAX = 4;

/**
 * Polyrhythm settings.
 * @typedef {Object} PolySettings
 * @property {boolean} on
 * @property {number} n Hits ({@link POLY_N_MIN} to {@link POLY_N_MAX}).
 * @property {number} bars Bars they spread over (1 to {@link POLY_BARS_MAX}).
 * @property {string} sound One of {@link SOUNDS}.
 * @property {Array.<number>} levels Level of each hit, -4 to 4 (≤ 0: silent).
 */

/**
 * Default levels of the hits: the first one strong.
 * @param {number} n
 * @returns {Array.<number>}
 */
export function defaultPolyLevels(n) {
  return Array.from({ length: n }, (_, k) => (k ? 3 : 4));
}

/**
 * Polyrhythm hits that fall in bar `bar` (from the start of the session):
 * hit `k` sits at `k × bars / n` bars, so bar `bar` holds the hits whose
 * position falls in `[g, g + 1)`, `g = bar mod bars`.
 *
 * @example
 * // 3 over 2 bars: bar 0 → hits 0 (at 0) and 1 (at 2/3); bar 1 → hit 2 (at 1/3)
 * @param {module:metronome~MetroSettings} s
 * @param {number} bar
 * @returns {Array.<{hit: number, f: number}>} `f`: position in the bar (0 to 1).
 */
export function polyHits(s, bar) {
  const p = s.poly;
  if (!p || !p.on) return [];
  const g = bar % p.bars;
  const out = [];
  // k × bars / n in [g, g + 1)  ⇔  k × bars in [g × n, (g + 1) × n): integers only.
  for (let k = Math.ceil((g * p.n) / p.bars); k * p.bars < (g + 1) * p.n; k++)
    out.push({ hit: k, f: (k * p.bars - g * p.n) / p.n });
  return out;
}

/**
 * Ratio shown for a polyrhythm: hits against pulses (3:4, 5:8).
 * @param {module:metronome~MetroSettings} s
 * @returns {string}
 */
export function polyRatio(s) {
  return `${s.poly.n}:${s.num * s.poly.bars}`;
}

// ---------- Silences and tempo ramp (2.14) ----------

/**
 * Silence modes: none; bars with and without click; pulses silenced at
 * random; random silences growing over the session.
 */
export const GAP_MODES = Object.freeze(['off', 'bars', 'random', 'grow']);
/** What random silences cut (2.53): whole pulses, or each click of the subdivision on its own. */
export const GAP_PER = Object.freeze(['pulse', 'click']);
/** Ends of a tempo ramp: stay at the target, start again, stop. */
export const RAMP_ENDS = Object.freeze(['stay', 'loop', 'stop']);
/** Durations offered for growing silences (minutes). */
export const GROW_MINUTES = Object.freeze([1, 2, 3, 5, 10, 15, 20, 30]);

/**
 * Silence settings.
 * @typedef {Object} GapSettings
 * @property {string} mode One of {@link GAP_MODES}.
 * @property {number} on Bars with click (1 to 8), `bars` mode.
 * @property {number} off Bars without click (1 to 8), `bars` mode.
 * @property {'click'} [per] The random silences cut click by click (2.53); absent: whole pulses.
 * @property {number} pct Silenced pulses (%), 10 to 90, `random` mode.
 * @property {number} from Silenced pulses at the start (%), 0 to 80, `grow` mode.
 * @property {number} to Silenced pulses at the end (%), 10 to 90, `grow` mode.
 * @property {number} minutes Time to go from `from` to `to`, `grow` mode.
 */

/**
 * Tempo ramp settings. The ramp starts from the tempo of the main page.
 * @typedef {Object} RampSettings
 * @property {boolean} on
 * @property {number} to Target tempo.
 * @property {number} step BPM per step (1 to 20).
 * @property {number} every Bars per step (1 to 16).
 * @property {string} end One of {@link RAMP_ENDS}.
 */

/** Longest cycle of a grouping played as a loop (quarter notes): ten bars of 4/4. */
const LOOP_QUARTERS = 40;

/**
 * Does the engine have to stream bars one by one (ramp, random silences, series
 * of time signatures, long phrase of a grouping), rather than loop one pre-rendered cycle? The tempo
 * does not count: changing it never goes from one to the other.
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function streams(s) {
  return (
    hasSeries(s) ||
    s.ramp.on ||
    s.gap.mode === 'random' ||
    s.gap.mode === 'grow' ||
    (s.grouping.on && (cycleBars(s) * s.num * 4) / s.den > LOOP_QUARTERS)
  );
}

/**
 * Number of tempo steps of the ramp (0 if it is off or already at the target).
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function rampSteps(s) {
  if (!s.ramp.on) return 0;
  return Math.ceil(Math.abs(s.ramp.to - s.tempo) / s.ramp.step);
}

/**
 * Length of the ramp in bars, the last step (at the target) included.
 * @example
 * // 80 → 140, +4 every 4 bars: 15 steps, 64 bars
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function rampBars(s) {
  return (rampSteps(s) + 1) * s.ramp.every;
}

/**
 * Tempo of bar `i` (from 0) of a ramp; it goes down if the target is slower.
 * @param {module:metronome~MetroSettings} s
 * @param {number} i
 * @returns {?number} `null` once the ramp has ended with "stop".
 */
export function rampTempo(s, i) {
  if (!s.ramp.on) return s.tempo;
  const total = rampBars(s);
  if (i >= total) {
    if (s.ramp.end === 'stop') return null;
    if (s.ramp.end === 'loop') i %= total;
    else return s.ramp.to;
  }
  const k = Math.min(rampSteps(s), Math.floor(i / s.ramp.every));
  const dir = Math.sign(s.ramp.to - s.tempo);
  const v = s.tempo + dir * k * s.ramp.step;
  return dir > 0 ? Math.min(v, s.ramp.to) : Math.max(v, s.ramp.to);
}

/**
 * Do the random silences cut click by click now (2.53)? Without a subdivision
 * (none chosen, /8 and /16, grouping), a pulse has one click: whole pulses are cut.
 * @param {module:metronome~MetroSettings} s
 * @returns {boolean}
 */
export function gapByClick(s) {
  const drawn = s.gap.mode === 'random' || s.gap.mode === 'grow';
  if (!drawn || s.gap.per !== 'click') return false;
  if (hasSeries(s)) return seriesLines(s).some((_, k) => subOffsets(lineView(s, k)).length > 0);
  return subOffsets(s).length > 0;
}

/**
 * Silenced share of the pulses, or of the clicks (0 to 1), after `elapsed` seconds.
 * @param {module:metronome~MetroSettings} s
 * @param {number} elapsed
 * @returns {number}
 */
export function gapShare(s, elapsed) {
  const g = s.gap;
  if (g.mode === 'random') return g.pct / 100;
  if (g.mode !== 'grow') return 0;
  const f = Math.min(1, elapsed / (g.minutes * 60));
  return (g.from + (g.to - g.from) * f) / 100;
}

/**
 * Small deterministic generator (mulberry32): the same seed gives the same
 * silences, so a bar can be planned again identically.
 * @param {number} seed
 * @returns {function(): number}
 */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Plan of bar `i` of a session: tempo (ramp) and silenced pulses.
 *
 * - `bars`: the whole bar is silent when `i mod (on + off) >= on`;
 * - `random` and `grow`: each pulse is silenced with the probability given
 *   by {@link gapShare}, drawn from `seed` and `i` (reproducible); click by
 *   click ({@link gapByClick}), each click is drawn, the one of the pulse too.
 *
 * @param {module:metronome~MetroSettings} s
 * @param {number} i Bar index since the start.
 * @param {number} elapsed Seconds since the start, at the start of the bar.
 * @param {number} seed
 * @param {module:metronome/series~SeriesPlace} [place] Place in the series; by default, the one bar `i`
 *   has when the session starts on the first line.
 * @returns {?BarPlan} `null` when the session is over (ramp ending with "stop").
 */
export function planBar(s, i, elapsed, seed, place) {
  if (hasSeries(s)) {
    const at = place || placeOf(s, i);
    const plan = planBar(lineView(s, at.line), i, elapsed, seed);
    return plan && { ...plan, place: at };
  }
  const tempo = rampTempo(s, i);
  if (tempo === null) return null;
  const g = s.gap;
  if (g.mode === 'bars') {
    const silent = i % (g.on + g.off) >= g.on;
    return { tempo, mute: silent ? Array(s.num).fill(true) : null };
  }
  const share = gapShare(s, elapsed);
  if (!share) return { tempo, mute: null };
  const next = rng(seed ^ Math.imul(i + 1, 0x9e3779b1));
  const draw = (length) => Array.from({ length }, () => next() < share);
  if (gapByClick(s)) return { tempo, mute: null, cut: draw(s.num * (subOffsets(s).length + 1)) };
  return { tempo, mute: draw(s.num) };
}

/**
 * Number of bars in a looping cycle: on + off in `bars` silence mode, 1
 * otherwise; with a polyrhythm or a grouping, a common multiple with its bars;
 * with a series, with its round.
 * @param {module:metronome~MetroSettings} s
 * @returns {number}
 */
export function cycleBars(s) {
  const gap = s.gap.mode === 'bars' ? s.gap.on + s.gap.off : 1;
  if (hasSeries(s)) return lcm(gap, seriesBars(s));
  if (s.grouping.on) return lcm(gap, groupingBars(s));
  return s.poly && s.poly.on ? lcm(gap, s.poly.bars) : gap;
}

/**
 * Duration of a planned bar (s).
 * @param {module:metronome~MetroSettings} s
 * @param {BarPlan} plan
 * @returns {number}
 */
export function barSeconds(s, plan) {
  const l = lineView(s, plan.place ? plan.place.line : 0);
  return l.num * pulseSeconds(l, plan.tempo);
}

/**
 * Least common multiple of two positive integers.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function lcm(a, b) {
  let x = a;
  let y = b;
  while (y) [x, y] = [y, x % y];
  return (a / x) * b;
}

/**
 * Sounds and pulse starts of one looping cycle (no ramp, no random silences).
 *
 * @example
 * cycleEvents(sanitizeMetro({ tempo: 120 }))
 * // 4/4: duration 2 s; pulses at 0 (level 4), 0.5, 1, 1.5 (level 3)
 * @param {module:metronome~MetroSettings} s
 * @returns {{duration: number, events: Array.<MetroEvent>, marks: Array.<MetroMark>, polys: Array.<PolyMark>}}
 */
export function cycleEvents(s) {
  return chunkEvents(
    s,
    Array.from({ length: cycleBars(s) }, (_, i) => planBar(s, i, 0, 0)),
  );
}

/**
 * Sounds and pulse starts of a series of planned bars, one after another.
 * @param {module:metronome~MetroSettings} s
 * @param {Array.<BarPlan>} plans
 * @param {number} [firstBar=0] Index of the first bar (stored in the marks).
 * @param {number} [firstPhrase=firstBar] The same since the start of the grouping.
 * @returns {{duration: number, events: Array.<MetroEvent>, marks: Array.<MetroMark>, polys: Array.<PolyMark>}}
 */
export function chunkEvents(s, plans, firstBar = 0, firstPhrase = firstBar) {
  const events = [];
  const marks = [];
  const polys = [];
  let t0 = 0;
  plans.forEach(
    (plan, k) => (t0 += barEvents(s, plan, t0, firstBar + k, firstPhrase + k, events, marks, polys)),
  );
  events.sort((a, b) => a.t - b.t);
  return { duration: t0, events, marks, polys };
}

/** Longest sound rendered in one piece (s), and silence that ends a piece in a longer one. */
const PIECE = 10;
const PIECE_GAP = 1;
/** Chunks up to this length are rendered whole (s). */
const WHOLE = 30;

/**
 * Cuts a very long chunk into pieces, so that no memory is spent on silence:
 * a slow bar of 32 half notes may last minutes. The times of a piece count
 * from its start.
 * @param {{duration: number, events: Array.<MetroEvent>}} ch
 * @returns {Array.<{t: number, duration: number, events: Array.<MetroEvent>}>} `t`: start in the chunk.
 */
export function soundPieces(ch) {
  if (ch.duration <= WHOLE) return [{ t: 0, duration: ch.duration, events: ch.events }];
  const out = [];
  let last = -Infinity;
  for (const e of ch.events) {
    let p = out[out.length - 1];
    if (!p || e.t - last > PIECE_GAP || e.t - p.t > PIECE)
      out.push((p = { t: e.t, duration: 0, events: [] }));
    p.events.push({ ...e, t: e.t - p.t });
    p.duration = e.t - p.t;
    last = e.t;
  }
  return out;
}
