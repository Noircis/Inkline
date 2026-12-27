/**
 * @module abc-staff
 * @description
 * **From ABC events to staff blocks** (2.37). Pure functions. The events come from
 * {@link module:abc.parseAbc|parseAbc}.
 *
 * - Each voice becomes a staff; a tune whose key or meter changes gives one block per stretch
 *   (block `k` gathers stretch `k` of every voice).
 * - A voice with no clef written gets the bass clef when most of its notes are below middle C.
 * - Pitches become staff positions. Accidentals are written the way Inkline reads them (they hold
 *   until the end of the measure, the key signature applies to every octave), so the sound is
 *   the one of the ABC. A double sharp or flat is spelled on the next letter (F𝄪 → G).
 * - The staves of a block hold the same measures: when the key, the meter or the clef changes in one
 *   voice only, the others are cut at the same barline ({@link alignVoices}).
 * - Durations are split into values Inkline can write, joined by ties (5 eighths = a half note
 *   tied to an eighth). Values shorter than a sixteenth become sixteenths.
 * - The barlines of the ABC are kept: a measure that is not exactly full (pickup, free meter) is
 *   closed by an explicit barline, so the measures stay the ones of the file. A note longer than
 *   its measure is split at the barline, as everywhere in Inkline.
 *
 * What cannot be kept exactly is counted in the tune's {@link module:abc~AbcIgnored|ignored}
 * list: `meter` (meter Inkline cannot write, shown as 4/4), `range` (notes moved by an octave to
 * stay on the staff), `short` (values shorter than a sixteenth).
 */

import { EPS, snap } from './util.js';
import { STAFF_TIMES, STEP_MIN, STEP_MAX, mlen } from './model.js';
import { keyAcc } from './pitch.js';
import { normalizeStaff } from './measure-fit.js';
import { sanitizeBlock } from './sanitize.js';

/** Diatonic index (middle C = 0) of the 1st line of each clef: E4 and G2. */
const LINE1 = { treble: 2, bass: -10 };

/** Semitones of each degree above C. */
const SEMI = [0, 2, 4, 5, 7, 9, 11];

/** Values Inkline can write, longest first: duration in quarters, code and dot. */
const VALUES = [
  { q: 4, d: 'w' },
  { q: 3, d: 'h', dot: true },
  { q: 2, d: 'h' },
  { q: 1.5, d: 'q', dot: true },
  { q: 1, d: 'q' },
  { q: 0.75, d: '8', dot: true },
  { q: 0.5, d: '8' },
  { q: 0.375, d: '16', dot: true },
  { q: 0.25, d: '16' },
];

/** Barline strength, to keep the strongest one when two follow each other. */
const BAR_RANK = { single: 0, double: 1, rep: 2, final: 3 };

/** Longest note or rest, in quarters (64 whole notes): a damaged file may ask for billions. */
const LONGEST = 256;

/** Default tempo when the ABC gives none. */
const DEFAULT_TEMPO = 120;

/**
 * A value Inkline can write.
 * @typedef {Object} WrittenValue
 * @property {string} d Duration code.
 * @property {boolean} [dot] Dotted.
 */

/**
 * A notehead as written: staff position and written accidental.
 * @typedef {Object} WrittenHead
 * @property {number} s
 * @property {number} [a]
 */

/**
 * The noteheads of an item: its own (`s`, `a`) and the stacked ones.
 * @typedef {Object} WrittenPitch
 * @property {number} s
 * @property {number} [a]
 * @property {Array.<WrittenHead>} [x]
 */

/**
 * Natural semitone of a diatonic index (middle C = 0).
 * @param {number} dia
 * @returns {number}
 */
function semiOf(dia) {
  return SEMI[((dia % 7) + 7) % 7] + 12 * Math.floor(dia / 7);
}

/**
 * Spells a double sharp or flat on the neighbouring letter: same sound, single accidental.
 * @param {number} dia
 * @param {number} alt From -2 to 2.
 * @returns {{dia: number, alt: number}}
 */
export function respell(dia, alt) {
  if (alt === 2) return { dia: dia + 1, alt: semiOf(dia) + 2 - semiOf(dia + 1) };
  if (alt === -2) return { dia: dia - 1, alt: semiOf(dia) - 2 - semiOf(dia - 1) };
  return { dia, alt };
}

/**
 * Splits a duration into values Inkline can write, longest first.
 * @param {number} len In quarter notes, cut at {@link LONGEST}.
 * @returns {{values: Array.<WrittenValue>, short: boolean}} `short`: something
 *   shorter than a sixteenth was rounded.
 */
export function splitDuration(len) {
  const values = [];
  let rest = snap(Math.min(len, LONGEST));
  let short = false;
  while (rest >= 0.25 - EPS) {
    const v = VALUES.find((x) => x.q <= rest + EPS);
    values.push(v.dot ? { d: v.d, dot: true } : { d: v.d });
    rest = snap(rest - v.q);
  }
  if (rest > EPS) {
    short = true;
    if (!values.length) values.push({ d: '16' });
  }
  return { values, short };
}

/**
 * The single written value of a triplet note (heard duration × 3/2), if there is one.
 * @param {number} len Heard duration in quarters.
 * @returns {?WrittenValue}
 */
function tripletValue(len) {
  const w = snap(len * 1.5);
  const v = VALUES.find((x) => Math.abs(x.q - w) < EPS && !x.dot);
  return v ? { d: v.d } : null;
}

/**
 * Meter of a stretch written without one (`M:none`, a MusicXML score with no time signature):
 * the most common measure length, if Inkline has a meter for it (3 quarters: 3/4).
 * @param {Array.<module:abc~AbcEvent>} events
 * @returns {?{num: number, den: number}}
 */
function guessMeter(events) {
  const counts = {};
  let len = 0;
  events.forEach((e) => {
    if (e.kind !== 'bar') len += e.len;
    else if (len > 0) {
      const q = snap(len);
      counts[q] = (counts[q] || 0) + 1;
      len = 0;
    }
  });
  const best = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const n = Number(best);
  if (Number.isInteger(n) && STAFF_TIMES.includes(`${n}/4`)) return { num: n, den: 4 };
  if (Number.isInteger(n * 2) && STAFF_TIMES.includes(`${n * 2}/8`)) return { num: n * 2, den: 8 };
  return null;
}

/**
 * Inkline meter of an ABC meter.
 * @param {?{num: number, den: number}} meter
 * @returns {{time: string, exact: boolean}} `exact: false` when it is shown as 4/4 instead.
 */
function timeOf(meter) {
  if (!meter) return { time: '4/4', exact: true };
  const t = `${meter.num}/${meter.den}`;
  if (STAFF_TIMES.includes(t)) return { time: t, exact: true };
  if (t === '2/2') return { time: '4/4', exact: true };
  return { time: '4/4', exact: false };
}

/**
 * Clef of a voice: the written one, otherwise bass when most notes are below middle C.
 * @param {module:abc~AbcVoice} voice
 * @param {?string} written
 * @returns {'treble'|'bass'}
 */
function clefOf(voice, written) {
  if (written === 'bass' || written === 'treble') return written;
  const dias = voice.segments
    .flatMap((s) => s.events)
    .filter((e) => e.kind === 'note')
    .map((e) => e.heads[0].dia)
    .sort((a, b) => a - b);
  if (!dias.length) return 'treble';
  return dias[Math.floor(dias.length / 2)] < 0 ? 'bass' : 'treble';
}

/**
 * Builds the items of one staff from a stretch of a voice.
 */
class StaffBuilder {
  /**
   * @param {'treble'|'bass'} clef
   * @param {number} ks
   * @param {string} time Inkline meter.
   * @param {Object} counts Ignored things, filled while building.
   */
  constructor(clef, ks, time, counts) {
    this.clef = clef;
    this.ks = ks;
    this.time = time;
    this.cap = mlen(time);
    this.counts = counts;
    /** @type {Array.<Object>} */
    this.items = [];
    this.measureLen = 0;
    this.measureStart = 0;
    /** Accidentals written in the current measure, by staff position. */
    this.carry = {};
    /** Heads of the previous note when it is tied: the next one keeps their sound. */
    this.tiedFrom = null;
  }

  /**
   * Counts something that could not be kept exactly.
   * @param {string} what
   */
  count(what) {
    this.counts[what] = (this.counts[what] || 0) + 1;
  }

  /**
   * Staff position and written accidental of a note.
   * @param {module:abc~AbcHead} h
   * @param {boolean} tied Continues a tied note: its accidental is not written again.
   * @returns {WrittenHead}
   */
  head(h, tied) {
    const sp = respell(h.dia, h.alt);
    let s = sp.dia - LINE1[this.clef];
    let moved = false;
    while (s > STEP_MAX) {
      s -= 7;
      moved = true;
    }
    while (s < STEP_MIN) {
      s += 7;
      moved = true;
    }
    if (moved) this.count('range');
    const out = { s };
    if (tied) return out;
    const current = this.carry[s] ?? keyAcc(this.clef, s, this.ks);
    if (h.written || sp.alt !== current) {
      out.a = sp.alt;
      this.carry[s] = sp.alt;
    }
    return out;
  }

  /**
   * Heads of a note event, sorted from the lowest, without duplicates: the item's own note and
   * the stacked ones.
   * @param {module:abc~AbcEvent} ev
   * @returns {WrittenPitch}
   */
  pitches(ev) {
    const tied = !!this.tiedFrom && ev.heads.every((h) => this.tiedFrom.includes(h.dia));
    const heads = ev.heads.map((h) => this.head(h, tied)).sort((p, q) => p.s - q.s);
    const uniq = heads.filter((h, i) => !i || h.s !== heads[i - 1].s);
    const out = { ...uniq[0] };
    if (uniq.length > 1) out.x = uniq.slice(1);
    return out;
  }

  /**
   * Adds a note or a rest, split into writable values joined by ties.
   * @param {module:abc~AbcEvent} ev
   */
  sound(ev) {
    const trip = ev.tup ? tripletValue(ev.len) : null;
    let values;
    if (trip) values = [trip];
    else {
      const sp = splitDuration(ev.len);
      if (sp.short) this.count('short');
      values = sp.values;
    }
    const rest = ev.kind === 'rest';
    const pitch = rest ? null : this.pitches(ev);
    values.forEach((v, k) => {
      const it = { ...v };
      if (rest) it.r = true;
      else {
        it.s = pitch.s;
        if (k === 0 && pitch.a != null) it.a = pitch.a;
        if (pitch.x) it.x = pitch.x.map((h) => (k === 0 && h.a != null ? { s: h.s, a: h.a } : { s: h.s }));
        if (k < values.length - 1 || ev.tie) it.tie = true;
      }
      if (trip) it.tup = 3;
      if (k === 0) {
        if (ev.chord) it.c = ev.chord;
        if (ev.rs) it.rs = true;
        if (ev.end) it.end = ev.end;
      }
      this.items.push(it);
    });
    this.measureLen = snap(this.measureLen + (trip ? ev.len : values.reduce((a, v) => a + valueLen(v), 0)));
    this.tiedFrom = !rest && ev.tie ? ev.heads.map((h) => h.dia) : null;
  }

  /**
   * Closes the measure at an ABC barline. A single barline is written only when the measure is
   * not exactly full; two barlines in a row (end of line `|`, next line `|:`) keep the strongest.
   * @param {'single'|'double'|'final'|'rep'} type
   */
  bar(type) {
    this.carry = {};
    const last = this.items[this.items.length - 1];
    if (this.items.length === this.measureStart) {
      if (last && type !== 'single' && (!last.bar || BAR_RANK[type] > BAR_RANK[last.bar])) last.bar = type;
      return;
    }
    if (type !== 'single' || Math.abs(this.measureLen - this.cap) > EPS) last.bar = type;
    this.measureLen = 0;
    this.measureStart = this.items.length;
  }

  /**
   * Builds the items of a stretch.
   * @param {Array.<module:abc~AbcEvent>} events
   * @returns {Array.<Object>}
   */
  build(events) {
    events.forEach((ev) => {
      if (ev.kind === 'bar') this.bar(ev.type);
      else this.sound(ev);
    });
    return normalizeStaff(this.items, this.time).items;
  }
}

/**
 * Duration of a written value, in quarters.
 * @param {WrittenValue} v
 * @returns {number}
 */
function valueLen(v) {
  const q = VALUES.find((x) => x.d === v.d && !x.dot).q;
  return v.dot ? q * 1.5 : q;
}

/**
 * A measure of a voice, with the key, meter and clef it starts with.
 * @typedef {Object} VoiceMeasure
 * @property {module:abc~AbcSegment} seg Segment its first note or rest belongs to.
 * @property {Array.<module:abc~AbcEvent>} events Its notes and rests, then its barlines.
 */

/**
 * Measures of a voice. Barlines that follow each other close the same measure.
 * @param {module:abc~AbcVoice} voice
 * @returns {Array.<VoiceMeasure>}
 */
function voiceMeasures(voice) {
  const out = [];
  let open = false;
  voice.segments.forEach((seg) =>
    seg.events.forEach((ev) => {
      if (ev.kind !== 'bar' && !open) {
        out.push({ seg, events: [] });
        open = true;
      }
      if (ev.kind === 'bar') open = false;
      out.at(-1)?.events.push(ev);
    }),
  );
  return out;
}

/**
 * Cuts the voices of a tune at the same measures. Each voice has its own segments (a clef may
 * change on the left hand of a piano only), but stretch `k` of every voice goes to block `k`: when
 * the voices are not cut alike, each one is cut again wherever any of them changes.
 * @param {Array.<module:abc~AbcVoice>} voices
 * @returns {Array.<module:abc~AbcVoice>} The same voices if they are already cut alike.
 */
function alignVoices(voices) {
  const measures = voices.map(voiceMeasures);
  const cutsOf = (list) => list.flatMap((m, i) => (i && m.seg !== list[i - 1].seg ? [i] : []));
  const cuts = measures.map(cutsOf);
  if (cuts.every((c) => c.join() === cuts[0].join())) return voices;
  const all = [...new Set(cuts.flat())].sort((a, b) => a - b);
  return voices.map((v, k) => ({
    ...v,
    segments: [0, ...all].map((from, i) => {
      const part = measures[k].slice(from, all[i]);
      return { ...(part[0] || measures[k].at(-1)).seg, events: part.flatMap((m) => m.events) };
    }),
  }));
}

/**
 * Staff blocks of a tune.
 * @param {module:abc~AbcTune} tune
 * @returns {{blocks: Array.<module:model~StaffBlock>, ignored: module:abc~AbcIgnored}} Blocks
 *   ready to be stored, and the tune's ignored list completed.
 */
export function tuneToBlocks(tune) {
  const ignored = { ...tune.ignored };
  const clefs = tune.voices.map((v) => clefOf(v, v.segments.find((s) => s.clef)?.clef ?? null));
  const voices = alignVoices(tune.voices);
  const count = Math.max(...voices.map((v) => v.segments.length));
  const blocks = [];
  for (let k = 0; k < count; k++) {
    const parts = [];
    let time = '4/4';
    voices.forEach((v, vi) => {
      const seg = v.segments[k];
      if (!seg || !seg.events.some((e) => e.kind !== 'bar')) return;
      const t = timeOf(seg.meter || guessMeter(seg.events));
      if (!parts.length) {
        time = t.time;
        if (!t.exact) ignored.meter = (ignored.meter || 0) + 1;
      }
      const clef = seg.clef === 'bass' || seg.clef === 'treble' ? seg.clef : clefs[vi];
      const items = new StaffBuilder(clef, seg.ks, time, ignored).build(seg.events);
      const part = { clef, items };
      if (seg.ks) part.ks = seg.ks;
      if (v.tr) part.tr = v.tr;
      parts.push(part);
    });
    if (!parts.length) continue;
    const [first, ...more] = parts;
    const raw = {
      type: 'staff',
      clef: first.clef,
      time,
      tempo: tune.tempo || DEFAULT_TEMPO,
      swing: tune.swing,
      items: first.items,
    };
    if (first.ks) raw.ks = first.ks;
    if (first.tr) raw.tr = first.tr;
    if (more.length) raw.more = more;
    blocks.push(/** @type {module:model~StaffBlock} */ (sanitizeBlock(raw)));
  }
  return { blocks, ignored };
}
