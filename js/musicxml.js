/**
 * @module musicxml
 * @description
 * **Reading MusicXML** (2.40), the score format of MuseScore, Sibelius, Finale and Dorico.
 * Pure functions. The score is read into the same tune structure as ABC
 * ({@link module:abc~AbcTune|AbcTune}), so {@link module:abc-staff.tuneToBlocks|tuneToBlocks}
 * makes the staff blocks (one staff per MusicXML staff, at most four).
 *
 * A `score-partwise` document lists parts; each part lists measures; a measure holds, in time
 * order, attributes (divisions, key, time, clefs), chord symbols (`harmony`), notes, `backup`
 * and `forward` (moving back in time to write another voice), barlines and directions.
 *
 * - Each **staff** of each part becomes a staff. On a staff, only the first voice met is kept
 *   (a second voice, as in piano music, is counted as an overlay).
 * - **Pitches**: `step`, `alter`, `octave` give the sound; an `accidental` element says it is
 *   written. Chords (`<chord/>`) stack on the previous note.
 * - **Time**: `duration / divisions` quarter notes. The place reached in the measure is followed
 *   through every voice, `backup` and `forward`; a hole in the voice kept (a skipped rest, a measure
 *   where the staff has nothing) becomes a rest, so the staves stay together. A triplet (`time-modification` 3 in the
 *   time of 2) is written as one.
 * - **Chord symbols**: root, kind and bass; several before one note split it (their places are
 *   lost by many exporters), as for the public-domain tunebook.
 * - **Barlines**: repeats, 1st and 2nd endings, double and final barlines.
 * - A **transposing part** (`transpose`) gets its instrument (B♭, E♭, F, G).
 * - Key, meter or clef changes start a new block, as in ABC.
 *
 * Lyrics, grace notes, ornaments, other tuplets, extra voices and staves past the fourth are
 * left out and counted.
 */

import { EPS, snap } from './util.js';
import { child, children, childText } from './xml.js';

/** Diatonic index (C = 0) of each step (no prototype: the file gives the name, as for `KINDS`). */
const STEPS = { __proto__: null, C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

/** Chord symbol suffix of each MusicXML chord kind. */
const KINDS = {
  __proto__: null,
  major: '',
  minor: 'm',
  augmented: '+',
  diminished: 'dim',
  dominant: '7',
  'major-seventh': 'maj7',
  'minor-seventh': 'm7',
  'diminished-seventh': 'dim7',
  'augmented-seventh': '7#5',
  'half-diminished': 'm7b5',
  'major-minor': 'm(maj7)',
  'major-sixth': '6',
  'minor-sixth': 'm6',
  'dominant-ninth': '9',
  'major-ninth': 'maj9',
  'minor-ninth': 'm9',
  'dominant-11th': '11',
  'major-11th': 'maj11',
  'minor-11th': 'm11',
  'dominant-13th': '13',
  'major-13th': 'maj13',
  'minor-13th': 'm13',
  'suspended-fourth': 'sus4',
  'suspended-second': 'sus2',
  power: '5',
};

/** Major and minor key names by number of sharps (flats negative). */
const MAJOR = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR = [
  'Abm',
  'Ebm',
  'Bbm',
  'Fm',
  'Cm',
  'Gm',
  'Dm',
  'Am',
  'Em',
  'Bm',
  'F#m',
  'C#m',
  'G#m',
  'D#m',
  'A#m',
];

/** Inkline instrument of a written-to-concert interval in semitones (`transpose`). */
const INSTRUMENT_OF = { '-2': 'Bb', '-14': 'Bb8', '-9': 'Eb', '-21': 'Eb8', '-7': 'F', '-5': 'G' };

/** Most staves kept. */
const MAX_STAVES = 4;

/** Most staves a part may announce (the others are created by their notes). */
const MAX_ANNOUNCED = 16;

/** Shortest hole written as a rest: a sixteenth, in quarters. */
const SHORTEST_GAP = 0.25;

/**
 * A number of the file, rounded, within bounds.
 * @param {string} text
 * @param {number} lo
 * @param {number} hi
 * @param {number} [missing] When there is no number.
 * @returns {number}
 */
function integer(text, lo, hi, missing = 0) {
  const v = text === '' ? NaN : Math.round(Number(text));
  return Number.isNaN(v) ? missing : Math.max(lo, Math.min(hi, v)) + 0; // + 0: never -0
}

/**
 * Alteration sign of a chord symbol: two sharps or flats at most.
 * @param {string} alter MusicXML `alter` text.
 * @returns {string}
 */
function sign(alter) {
  const a = integer(alter, -2, 2);
  return a > 0 ? '#'.repeat(a) : a < 0 ? 'b'.repeat(-a) : '';
}

/**
 * Chord symbol of a `harmony` element: `Cm7`, `Bb7#11`, `F/A`.
 * @param {module:xml~XmlNode} h
 * @returns {?string} `null` for "no chord" or a chord with no root.
 */
export function harmonySymbol(h) {
  const root = child(h, 'root');
  if (!(childText(root, 'root-step') in STEPS)) return null;
  const kind = child(h, 'kind');
  const kv = kind ? kind.text || 'major' : 'major';
  if (kv === 'none') return null;
  let suffix = KINDS[kv] ?? kind?.attrs.text ?? '';
  children(h, 'degree').forEach((d) => {
    const val = childText(d, 'degree-value');
    const alt = sign(childText(d, 'degree-alter'));
    const type = childText(d, 'degree-type');
    if (!val || type === 'subtract') return;
    suffix += type === 'alter' || alt ? alt + val : 'add' + val;
  });
  suffix = suffix.replace('sus4add7', '7sus4');
  let sym = childText(root, 'root-step') + sign(childText(root, 'root-alter')) + suffix;
  const bass = child(h, 'bass');
  if (childText(bass, 'bass-step') in STEPS)
    sym += '/' + childText(bass, 'bass-step') + sign(childText(bass, 'bass-alter'));
  return sym;
}

/**
 * Reading state of one staff of a part.
 * @typedef {Object} StaffState
 * @property {module:abc~AbcVoice} voice What is read, as an ABC voice.
 * @property {module:abc~AbcSegment} seg Current segment.
 * @property {?string} keep The MusicXML voice kept on this staff.
 * @property {Array.<{sym: string, at: number}>} chords Chord symbols waiting for their note, and
 *   their place in the measure.
 * @property {number} pos Place reached in the measure, in quarters.
 * @property {boolean} music Something was written on it, not only filled holes.
 * @property {?module:abc~AbcEvent} last Last note event (for `<chord/>` notes).
 * @property {number} opened Last measure whose first note took the start repeat and ending.
 */

/**
 * Reads a part: one ABC voice per staff.
 */
class PartReader {
  /**
   * @param {module:xml~XmlNode} part
   * @param {string} id
   * @param {Object} tune Header being filled: tempo, swing, key, ignored.
   */
  constructor(part, id, tune) {
    this.part = part;
    this.id = id;
    this.tune = tune;
    this.divisions = 1;
    this.ks = 0;
    // No time signature: free meter, the measures are kept.
    /** @type {?{num: number, den: number}} */
    this.meter = null;
    this.tr = '';
    /** @type {Object.<number, ?string>} */
    this.clefs = {};
    /** @type {Object.<number, StaffState>} */
    this.staves = {};
    /** Index of the measure being read. */
    this.m = -1;
    /** Place reached in the measure, in quarters, and the furthest one. */
    this.pos = 0;
    this.end = 0;
    /** Measures already closed: a staff met late starts with as many rests. */
    /** @type {Array.<{len: number, type: string}>} */
    this.closed = [];
    /** Measure that opens with a start repeat. */
    this.rsAt = -1;
    /** Measure that opens a 1st or 2nd ending, and its number. */
    this.endAt = -1;
    this.endN = 0;
    this.lyrics = new Set();
  }

  /**
   * Counts something left out.
   * @param {string} what
   */
  skip(what) {
    this.tune.ignored[what] = (this.tune.ignored[what] || 0) + 1;
  }

  /**
   * State of a staff, created on first use (with rests for the measures it missed).
   * @param {number} n Staff number, from 1.
   * @returns {StaffState}
   */
  staff(n) {
    if (!this.staves[n]) {
      const seg = { ks: this.ks, meter: this.meter, clef: this.clefs[n] ?? null, events: [] };
      const st = {
        voice: { id: `${this.id}.${n}`, segments: [seg] },
        seg,
        keep: null,
        chords: [],
        last: null,
        opened: -1,
        pos: 0,
        music: false,
      };
      this.closed.forEach(({ len, type }) => {
        if (len >= SHORTEST_GAP) seg.events.push({ kind: 'rest', len });
        seg.events.push({ kind: 'bar', type });
      });
      this.staves[n] = st;
    }
    return this.staves[n];
  }

  /**
   * Duration of an element, in quarters.
   * @param {module:xml~XmlNode} el
   * @returns {number} 0 if it is missing or makes no sense.
   */
  length(el) {
    const len = Number(childText(el, 'duration')) / this.divisions;
    return len > 0 && len < Infinity ? len : 0;
  }

  /**
   * Moves in the measure (a note, `backup`, `forward`).
   * @param {number} len In quarters.
   */
  move(len) {
    this.pos = Math.max(0, snap(this.pos + len));
    this.end = Math.max(this.end, this.pos);
  }

  /**
   * Fills a staff with a rest up to a place of the measure. The rest takes the chord symbols
   * written before that place.
   * @param {StaffState} st
   * @param {number} at In quarters.
   */
  fill(st, at) {
    if (at - st.pos >= SHORTEST_GAP - EPS) {
      const later = st.chords.filter((c) => c.at >= at - EPS);
      st.chords = st.chords.filter((c) => c.at < at - EPS);
      if (st.chords.length) st.music = true;
      this.push(st, { kind: 'rest', len: snap(at - st.pos) });
      st.chords = later;
    }
    st.pos = Math.max(st.pos, at);
  }

  /**
   * Starts a new segment on a staff when its key, meter or clef changes (unless nothing was
   * played yet in the current one).
   * @param {StaffState} st
   * @param {Object} change
   */
  change(st, change) {
    const next = { ...st.seg, ...change, events: [] };
    if (
      next.ks === st.seg.ks &&
      next.clef === st.seg.clef &&
      JSON.stringify(next.meter) === JSON.stringify(st.seg.meter)
    )
      return;
    if (!st.seg.events.some((e) => e.kind !== 'bar')) Object.assign(st.seg, change);
    else {
      st.voice.segments.push(next);
      st.seg = next;
    }
  }

  /**
   * An `attributes` element: divisions, key, time, clefs, transposition.
   * @param {module:xml~XmlNode} a
   */
  attributes(a) {
    const div = Number(childText(a, 'divisions'));
    if (div > 0 && div < Infinity) this.divisions = div;
    const key = child(a, 'key');
    const time = child(a, 'time');
    const change = {};
    if (key && childText(key, 'fifths') !== '') {
      this.ks = integer(childText(key, 'fifths'), -7, 7);
      change.ks = this.ks;
      if (!this.tune.key) {
        const names = childText(key, 'mode') === 'minor' ? MINOR : MAJOR;
        this.tune.key = names[this.ks + 7];
      }
    }
    if (time) {
      const num = String(childText(time, 'beats'))
        .split('+')
        .reduce((s, x) => s + (Number(x) || 0), 0);
      const den = Number(childText(time, 'beat-type'));
      this.meter = child(time, 'senza-misura') || !num || !den ? null : { num, den };
      change.meter = this.meter;
    }
    const tp = child(a, 'transpose');
    if (tp) {
      const semis = Number(childText(tp, 'chromatic')) + 12 * (Number(childText(tp, 'octave-change')) || 0);
      this.tr = INSTRUMENT_OF[semis] || '';
    }
    const staffCount = integer(childText(a, 'staves'), 1, MAX_ANNOUNCED, 1);
    for (let n = 1; n <= staffCount; n++) this.staff(n);
    children(a, 'clef').forEach((c) => {
      const n = Number(c.attrs.number) || 1;
      const sign = childText(c, 'sign');
      this.clefs[n] = sign === 'F' ? 'bass' : 'treble';
    });
    Object.entries(this.staves).forEach(([n, st]) => {
      const clef = this.clefs[n] ?? null;
      this.change(st, { ...change, clef: clef ?? st.seg.clef });
    });
  }

  /**
   * A `barline` element.
   * @param {module:xml~XmlNode} b
   * @returns {?string} Barline type at the end of the measure, if it sets one.
   */
  barline(b) {
    const rep = child(b, 'repeat');
    const ending = child(b, 'ending');
    if ((b.attrs.location || 'right') === 'left') {
      if (rep && rep.attrs.direction === 'forward') this.rsAt = this.m;
      if (ending && ending.attrs.type === 'start') {
        const n = Number(String(ending.attrs.number || '').split(/[,\s]/)[0]);
        if (n === 1 || n === 2) {
          this.endAt = this.m;
          this.endN = n;
        } else this.skip('endings');
      }
      return null;
    }
    if (rep && rep.attrs.direction === 'backward') return 'rep';
    const style = childText(b, 'bar-style');
    if (style === 'light-heavy') return 'final';
    if (style === 'light-light' || style === 'heavy-light') return 'double';
    return null;
  }

  /**
   * A `direction` or `sound`: tempo, swing.
   * @param {module:xml~XmlNode} d
   */
  direction(d) {
    const sound = d.name === 'sound' ? d : child(d, 'sound');
    if (sound && sound.attrs.tempo && !this.tune.tempo)
      this.tune.tempo = Math.round(Number(sound.attrs.tempo)) || 0;
    if (sound && child(sound, 'swing')) this.tune.swing = true;
    const words = children(d, 'direction-type')
      .map((t) => childText(t, 'words'))
      .join(' ');
    if (/swing/i.test(words)) this.tune.swing = true;
  }

  /**
   * A `note` element: moves in the measure, then adds the note to its staff if its voice is kept.
   * @param {module:xml~XmlNode} el
   */
  note(el) {
    const st = this.staff(Number(childText(el, 'staff')) || 1);
    const voice = childText(el, 'voice') || '1';
    if (child(el, 'grace')) return this.skip('grace');
    const stacked = !!child(el, 'chord');
    const start = this.pos;
    const len = this.length(el);
    if (!stacked) this.move(len);
    if (child(el, 'cue')) return;
    if (st.keep == null) st.keep = voice;
    if (voice !== st.keep) {
      if (!stacked) this.skip('overlay');
      return;
    }
    children(el, 'lyric').forEach((l) => this.lyrics.add(l.attrs.number || '1'));
    const notations = child(el, 'notations');
    if (notations && (child(notations, 'ornaments') || child(notations, 'fermata'))) this.skip('deco');
    const pitch = child(el, 'pitch');
    const head = pitch && {
      dia: (STEPS[childText(pitch, 'step')] ?? 0) + 7 * (integer(childText(pitch, 'octave'), 0, 9, 4) - 4),
      alt: integer(childText(pitch, 'alter'), -2, 2),
      written: !!child(el, 'accidental'),
    };
    const tie = children(el, 'tie').some((t) => t.attrs.type === 'start');
    if (stacked) {
      if (head && st.last) st.last.heads.push(head);
      return;
    }
    if (!len) return;
    const tm = child(el, 'time-modification');
    let tup = false;
    if (tm) {
      if (childText(tm, 'actual-notes') === '3' && childText(tm, 'normal-notes') === '2') tup = true;
      else this.skip('tuplets');
    }
    /** @type {module:abc~AbcEvent} */
    const ev = head ? { kind: 'note', heads: [head], len } : { kind: 'rest', len };
    if (tup) ev.tup = true;
    if (tie && head) ev.tie = true;
    this.fill(st, start);
    this.push(st, ev);
    st.pos = snap(st.pos + len);
    st.music = true;
  }

  /**
   * Adds a note or rest to a staff, with what waits for it (start repeat, ending, chord
   * symbols). Several different chord symbols split it into tied parts, a sixteenth at
   * least.
   * @param {StaffState} st
   * @param {module:abc~AbcEvent} ev
   */
  push(st, ev) {
    // The first note of the measure on each staff takes its start repeat and ending.
    if (st.opened !== this.m) {
      st.opened = this.m;
      if (this.rsAt === this.m) ev.rs = true;
      if (this.endAt === this.m) ev.end = /** @type {1|2} */ (this.endN);
    }
    const most = Math.max(1, Math.floor(ev.len / SHORTEST_GAP + EPS));
    const chords = st.chords
      .map((c) => c.sym)
      .filter((sym, k, all) => sym !== all[k - 1])
      .slice(0, most);
    st.chords = [];
    if (chords.length <= 1 || ev.tup) {
      if (chords[0]) ev.chord = chords[0];
      st.seg.events.push(ev);
    } else {
      const lens = splitForChords(ev.len, chords.length);
      lens.forEach((len, k) => {
        const part = { ...ev, len, chord: chords[k] };
        if (k > 0) {
          delete part.rs;
          delete part.end;
        }
        if (ev.kind === 'note') {
          part.heads = ev.heads;
          if (k < lens.length - 1) part.tie = true;
        }
        st.seg.events.push(part);
      });
    }
    st.last = ev.kind === 'note' ? st.seg.events[st.seg.events.length - 1] : null;
  }

  /**
   * Reads every measure of the part.
   * @returns {Array.<module:abc~AbcVoice>} One voice per staff with music.
   */
  read() {
    children(this.part, 'measure').forEach((m, index) => {
      this.m = index;
      this.pos = 0;
      this.end = 0;
      Object.values(this.staves).forEach((st) => {
        st.pos = 0;
        st.last = null;
        st.chords.forEach((c) => (c.at = 0));
      });
      let type = 'single';
      m.children.forEach((el) => {
        if (el.name === 'attributes') this.attributes(el);
        else if (el.name === 'harmony') {
          const sym = harmonySymbol(el);
          if (sym) this.staff(Number(childText(el, 'staff')) || 1).chords.push({ sym, at: this.pos });
        } else if (el.name === 'note') this.note(el);
        else if (el.name === 'backup') this.move(-this.length(el));
        else if (el.name === 'forward') this.move(this.length(el));
        else if (el.name === 'barline') type = this.barline(el) || type;
        else if (el.name === 'direction' || el.name === 'sound') this.direction(el);
      });
      Object.values(this.staves).forEach((st) => {
        this.fill(st, this.end);
        st.seg.events.push({ kind: 'bar', type: /** @type {any} */ (type) });
      });
      this.closed.push({ len: this.end, type });
    });
    if (this.lyrics.size) this.tune.ignored.lyrics = (this.tune.ignored.lyrics || 0) + this.lyrics.size;
    return Object.keys(this.staves)
      .sort((a, b) => Number(a) - Number(b))
      .map((n) => this.staves[n])
      .filter((st) => st.music)
      .map((st) => st.voice)
      .map((v) => (this.tr ? { ...v, tr: this.tr } : v));
  }
}

/**
 * Splits a duration for several chord symbols: in equal parts when they fall on beats or
 * sixteenths, otherwise on the beat grid, the first chord taking what is left (three chords on a
 * whole note: 2 beats, 1, 1).
 * @param {number} len In quarter notes.
 * @param {number} count
 * @returns {number[]}
 */
export function splitForChords(len, count) {
  const part = len / count;
  const beats = Math.floor(len);
  if (Number.isInteger(part) || (Number.isInteger(part * 4) && beats < count)) return Array(count).fill(part);
  if (beats >= count) {
    const out = Array(count).fill(1);
    out[0] += beats - count;
    out[count - 1] += len - beats;
    return out;
  }
  const unit = Math.floor((len * 4) / count) / 4;
  const out = Array(count).fill(unit);
  out[count - 1] += len - unit * count;
  return out;
}

/**
 * Reads a MusicXML score.
 * @param {?module:xml~XmlNode} root Root element (from {@link module:xml.parseXml|parseXml}).
 * @returns {?module:abc~AbcTune} `null` if it is not a `score-partwise` score with music.
 */
export function musicXmlTune(root) {
  if (!root || root.name !== 'score-partwise') return null;
  const composer = children(child(root, 'identification'), 'creator').find(
    (c) => c.attrs.type === 'composer',
  );
  const tune = {
    title: (childText(root, 'work/work-title') || childText(root, 'movement-title'))
      .replace(/\s+/g, ' ')
      .trim(),
    composer: composer ? composer.text.replace(/\s+/g, ' ').trim() : '',
    key: '',
    tempo: 0,
    swing: false,
    voices: [],
    ignored: {},
  };
  const voices = children(root, 'part').flatMap((p, k) => new PartReader(p, String(k + 1), tune).read());
  if (voices.length > MAX_STAVES) tune.ignored.voices = voices.length - MAX_STAVES;
  tune.voices = voices.slice(0, MAX_STAVES);
  return tune.voices.length ? tune : null;
}
