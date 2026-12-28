/**
 * @module abc
 * @description
 * **Reading ABC notation** (2.37): a text tunebook becomes tunes made of abstract musical events.
 * Pure functions. {@link module:abc-staff|abc-staff} turns the events into staff blocks.
 *
 * ABC is the plain-text score format of folk musicians, RealSheet and many tunebooks
 * (standard: abcnotation.com/wiki/abc:standard:v2.1). A file holds one or more tunes, each one
 * starting with an `X:` line, then header fields (`T:` title, `C:` composer, `M:` meter, `L:` unit
 * note length, `Q:` tempo, `K:` key, last), then the music:
 *
 * ```
 * X:1
 * T:Autumn Leaves
 * M:4/4
 * L:1/8
 * K:Gm
 * |: "Cm7"z2 cde "F7"f4 | ...
 * ```
 *
 * ## What is read
 *
 * | ABC                       | Meaning                                                   |
 * |---------------------------|-----------------------------------------------------------|
 * | `C D E … c d e`, `,` `'`  | notes, octave down / up (`C` = middle C)                  |
 * | `^ ^^ _ __ =`             | sharp, double sharp, flat, double flat, natural           |
 * | `A2 A/2 A/ A3/2`          | lengths, in units of `L:`                                 |
 * | `A>B A<B`                 | broken rhythm (dotted, then short)                        |
 * | `(3abc`                   | triplet                                                   |
 * | `[CEG]`                   | chord                                                     |
 * | `A-A`                     | tie                                                       |
 * | `z x Z4`                  | rest, invisible rest, whole-measure rests                 |
 * | `"Cm7"`                   | chord symbol (on the next note)                           |
 * | `\| \|\| \|] \|: :\| ::`  | barlines and repeats                                      |
 * | `[1 \|1 :\|2`             | 1st and 2nd endings                                       |
 * | `V:` `[V:]`               | voices (at most four, one staff each)                     |
 * | `[K:] [M:] [L:] [Q:]`     | changes inside the tune                                   |
 *
 * Ignored, and counted in {@link AbcIgnored} so the interface can say so: lyrics (`w:`),
 * decorations (`!trill!`, `~`, `.`…), grace notes (`{g}`), other tuplets than triplets, voice
 * overlays (`&`), 3rd endings, extra voices.
 *
 * ## Accidentals
 *
 * As in ABC, an accidental holds for the same note until the end of the measure, and the key
 * signature applies to every octave. Each note event carries its **sounding** alteration
 * (`alt`, from -2 to 2) and whether it was written: the conversion to staff positions then writes
 * the accidentals Inkline needs.
 */

/** Diatonic index (C = 0) of each note letter. */
const LETTERS = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

/** Position in the circle of fifths of each major key's tonic (C = 0, G = 1, F = -1…). */
const TONIC_FIFTHS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1 };

/** Shift of each mode from its major key, in fifths (D dorian = C major: -2). */
const MODE_FIFTHS = { maj: 0, ion: 0, mix: -1, dor: -2, min: -3, aeo: -3, m: -3, phr: -4, loc: -5, lyd: 1 };

/** Sharps then flats added by key signatures, as diatonic degrees (F C G D A E B). */
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];

/** Most voices kept: one staff each. */
const MAX_VOICES = 4;

/**
 * What a tune had that Inkline cannot show: number of times each thing was met.
 * @typedef {Object} AbcIgnored
 * @property {number} [lyrics] Lines of lyrics (`w:`).
 * @property {number} [deco] Decorations and ornaments.
 * @property {number} [grace] Grace notes.
 * @property {number} [tuplets] Tuplets other than triplets (read as plain notes).
 * @property {number} [overlay] Voice overlays (`&`).
 * @property {number} [endings] Endings other than 1st and 2nd.
 * @property {number} [voices] Voices beyond the fourth.
 */

/**
 * A note of a note event.
 * @typedef {Object} AbcHead
 * @property {number} dia Diatonic index, middle C = 0 (D4 = 1, C5 = 7, B3 = -1).
 * @property {number} alt Sounding alteration in semitones, from -2 to 2.
 * @property {boolean} written An accidental was written on it.
 */

/**
 * A musical event of a voice.
 * @typedef {Object} AbcEvent
 * @property {'note'|'rest'|'bar'} kind
 * @property {Array.<AbcHead>} [heads] Notes of a note event (one, or a chord).
 * @property {number} [len] Duration in quarter notes (what is heard).
 * @property {boolean} [tup] Belongs to a triplet (`len` is then the heard duration).
 * @property {boolean} [tie] Tied to the next note.
 * @property {string} [chord] Chord symbol above.
 * @property {boolean} [rs] A start repeat comes before it.
 * @property {1|2} [end] A 1st or 2nd ending starts with it.
 * @property {boolean} [whole] A whole-measure rest (`Z`).
 * @property {'single'|'double'|'final'|'rep'} [type] Barline of a bar event.
 */

/**
 * A stretch of a voice with one key, meter and clef. A key or meter change starts a new one.
 * @typedef {Object} AbcSegment
 * @property {number} ks Key signature: sharps (> 0) or flats (< 0).
 * @property {?{num: number, den: number}} meter `null`: free meter (`M:none`).
 * @property {?('treble'|'bass')} clef `null`: not written (chosen from the notes).
 * @property {Array.<AbcEvent>} events
 */

/**
 * A voice of a tune.
 * @typedef {Object} AbcVoice
 * @property {string} id Its `V:` name (`'1'` for a tune without voices).
 * @property {Array.<AbcSegment>} segments
 * @property {string} [tr] Instrument of a transposing staff (MusicXML, 2.40).
 */

/**
 * A tune read from ABC.
 * @typedef {Object} AbcTune
 * @property {string} title First `T:` (empty if none).
 * @property {string} composer First `C:` (empty if none).
 * @property {string} key Key as written in `K:` (`'Gm'`, `'Bb'`, `'D dor'`), empty for none.
 * @property {number} tempo Quarter notes per minute (`Q:`), 0 if not given.
 * @property {boolean} swing The tune asks for swing (`R:` or `Q:` text).
 * @property {Array.<AbcVoice>} voices At most four.
 * @property {AbcIgnored} ignored
 */

/**
 * Reading state of a voice.
 * @typedef {Object} VoiceState
 * @property {AbcVoice} voice
 * @property {AbcSegment} seg Current segment.
 * @property {number} unit Unit note length, in quarter notes.
 * @property {Object.<number, number>} keyAlts Alteration of each degree from the key.
 * @property {Object.<number, number>} carry Accidentals written in the current measure, by note.
 * @property {?string} chord Chord symbol waiting for its note.
 * @property {boolean} rs Start repeat waiting for its note.
 * @property {number} end Ending waiting for its note (0: none).
 * @property {number} tupLeft Notes left in the current triplet.
 * @property {number} tupScale Duration factor of the current tuplet.
 * @property {boolean} tupMark The current tuplet is a triplet Inkline can write.
 * @property {number} broken Factor for the next note's length (broken rhythm), 1 if none.
 */

/**
 * Removes comments: everything after a `%` that is not escaped (`\%`). `%%` directives go too.
 * @param {string} line
 * @returns {string}
 */
function stripComment(line) {
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '%' && line[i - 1] !== '\\') return line.slice(0, i);
  }
  return line;
}

/**
 * Splits a text into tunes: each one starts with an `X:` line. A text with no `X:` but a `K:` is
 * read as a single tune. Lines before the first `X:` are the file header (default fields).
 * @param {string} text
 * @returns {{header: string[], tunes: string[][]}}
 */
function splitTunes(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const header = [];
  const tunes = [];
  let cur = null;
  lines.forEach((line) => {
    if (/^X:/.test(line)) {
      cur = [];
      tunes.push(cur);
    } else if (cur) cur.push(line);
    else header.push(line);
  });
  if (!tunes.length && header.some((l) => /^K:/.test(l))) return { header: [], tunes: [header] };
  return { header, tunes };
}

/**
 * Reads a key field (`K:Gm`, `K:Bb`, `K:D dor`, `K:C clef=bass`, `K:none`).
 * @param {string} v Field value.
 * @returns {{ks: number, name: string, clef: ?('treble'|'bass')}}
 */
export function readKey(v) {
  const s = v.trim();
  const clef = readClef(s);
  const m = /^([A-G])([#b]?)\s*([A-Za-z]*)/.exec(s);
  if (!m || /^none\b/i.test(s)) return { ks: 0, name: '', clef };
  const mode = m[3].toLowerCase();
  const word = mode.startsWith('clef') ? '' : mode;
  const shift = word === '' ? 0 : word === 'm' ? -3 : MODE_FIFTHS[word.slice(0, 3)];
  const ks = TONIC_FIFTHS[m[1]] + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) + (shift ?? 0);
  const modeName =
    word === '' || word.startsWith('maj') || word.startsWith('ion')
      ? ''
      : word === 'm' || word.startsWith('min') || word.startsWith('aeo')
        ? 'm'
        : ' ' + word.slice(0, 3);
  return { ks: Math.max(-7, Math.min(7, ks)), name: m[1] + m[2] + modeName, clef };
}

/**
 * Clef asked by a `K:` or `V:` field (`clef=bass`, `bass`, `treble`). Other clefs (alto, tenor,
 * percussion) are read as treble.
 * @param {string} v
 * @returns {?('treble'|'bass')} `null` if none is written.
 */
function readClef(v) {
  const m = /(?:^|\s)(?:clef=)?(treble|bass|alto|tenor|perc|none)\d?\b/i.exec(v);
  if (!m) return null;
  return m[1].toLowerCase() === 'bass' ? 'bass' : 'treble';
}

/**
 * Reads a meter field (`M:4/4`, `M:C`, `M:C|`, `M:none`).
 * @param {string} v
 * @returns {?{num: number, den: number}} `null` for a free meter.
 */
export function readMeter(v) {
  const s = v.trim();
  if (s === 'C') return { num: 4, den: 4 };
  if (s === 'C|') return { num: 2, den: 2 };
  const m = /^\(?(\d+)(?:\+(\d+))*\)?\/(\d+)/.exec(s.replace(/\s/g, ''));
  if (!m || !Number(m[3])) return null;
  // "2+2+3/8": the numerator is the sum.
  const num = s
    .replace(/\s/g, '')
    .split('/')[0]
    .replace(/[()]/g, '')
    .split('+')
    .reduce((a, x) => a + Number(x), 0);
  return num > 0 ? { num, den: Number(m[3]) } : null;
}

/**
 * Reads a fraction (`1/8`).
 * @param {string} v
 * @returns {number} Its value in whole notes, 0 if unreadable.
 */
function fraction(v) {
  const m = /^\s*(\d+)\s*\/\s*(\d+)/.exec(v);
  return m && Number(m[2]) ? Number(m[1]) / Number(m[2]) : 0;
}

/**
 * Reads a tempo field (`Q:1/4=120`, `Q:120`, `Q:"Allegro" 3/8=80`).
 * @param {string} v
 * @param {number} unit Unit note length in quarter notes (for a bare `Q:120`).
 * @returns {number} Quarter notes per minute, 0 if unreadable.
 */
export function readTempo(v, unit) {
  const s = v.slice(0, 200).replace(/"[^"]*"/g, ' '); // a real one is short; a huge one took minutes
  const m = /((?:\d+\/\d+\s*)+)=\s*(\d+)/.exec(s);
  if (m) {
    const beat = m[1]
      .trim()
      .split(/\s+/)
      .reduce((a, f) => a + fraction(f), 0);
    return Math.round(beat * 4 * Number(m[2]));
  }
  const n = /(?:^|\s)(\d+)\s*$/.exec(s.trim());
  return n ? Math.round(unit * Number(n[1])) : 0;
}

/**
 * Default unit note length (ABC rule): a sixteenth below a 3/4 meter, an eighth otherwise.
 * @param {?{num: number, den: number}} meter
 * @returns {number} In quarter notes.
 */
function defaultUnit(meter) {
  return meter && meter.num / meter.den < 0.75 ? 0.25 : 0.5;
}

/**
 * Alteration given by a key signature to each degree.
 * @param {number} ks
 * @returns {Object.<number, number>}
 */
function keyAltsOf(ks) {
  const out = {};
  if (ks > 0) SHARP_ORDER.slice(0, ks).forEach((d) => (out[d] = 1));
  if (ks < 0)
    SHARP_ORDER.slice()
      .reverse()
      .slice(0, -ks)
      .forEach((d) => (out[d] = -1));
  return out;
}

/**
 * Header of a tune, read before the music.
 * @typedef {Object} TuneHeader
 * @property {string} title
 * @property {string} composer
 * @property {{ks: number, name: string, clef: ?string}} key
 * @property {?{num: number, den: number}} meter
 * @property {number} unit
 * @property {string} tempoField
 * @property {boolean} swing
 * @property {Object.<string, ?string>} voiceClefs Clef of each voice declared in the header.
 * @property {string[]} voiceOrder Voices in the order they were declared.
 * @property {number} body Index of the first line of music.
 */

/**
 * Reads the header fields of a tune, up to the `K:` line.
 * @param {string[]} lines Tune lines (after `X:`).
 * @param {{meter: ?Object, unit: number}} defaults From the file header.
 * @returns {TuneHeader}
 */
function readHeader(lines, defaults) {
  /** @type {TuneHeader} */
  const h = {
    title: '',
    composer: '',
    key: { ks: 0, name: '', clef: null },
    meter: defaults.meter,
    unit: defaults.unit,
    tempoField: '',
    swing: false,
    voiceClefs: Object.create(null), // a voice may be named "constructor"
    voiceOrder: [],
    body: lines.length,
  };
  let unitSet = !!defaults.unit;
  for (let i = 0; i < lines.length; i++) {
    const m = /^([A-Za-z]):(.*)$/.exec(stripComment(lines[i]).trimEnd());
    if (!m) continue;
    const [, f, v] = m;
    if (f === 'T' && !h.title) h.title = v.trim();
    else if (f === 'C' && !h.composer) h.composer = v.trim();
    else if (f === 'M') h.meter = readMeter(v);
    else if (f === 'L') {
      const u = fraction(v);
      if (u) {
        h.unit = u * 4;
        unitSet = true;
      }
    } else if (f === 'Q') h.tempoField = v;
    else if (f === 'R' && /swing/i.test(v)) h.swing = true;
    else if (f === 'V') declareVoice(h, v);
    else if (f === 'K') {
      h.key = readKey(v);
      h.body = i + 1;
      break;
    }
  }
  if (!unitSet) h.unit = defaultUnit(h.meter);
  if (/swing/i.test(h.tempoField)) h.swing = true;
  return h;
}

/**
 * Notes a voice declared by a `V:` field and its clef.
 * @param {TuneHeader} h
 * @param {string} v Field value (`1 clef=bass name="Piano"`).
 * @returns {string} Voice id.
 */
function declareVoice(h, v) {
  const id = v.trim().split(/\s+/)[0] || '1';
  if (!h.voiceOrder.includes(id)) h.voiceOrder.push(id);
  const clef = readClef(v.replace(/"[^"]*"/g, ''));
  if (clef || !(id in h.voiceClefs)) h.voiceClefs[id] = clef;
  return id;
}

/**
 * Reads a whole tune.
 * @param {string[]} lines Tune lines (after `X:`).
 * @param {{meter: ?Object, unit: number}} defaults From the file header.
 * @returns {?AbcTune} `null` if it has no `K:` line.
 */
function readTune(lines, defaults) {
  const h = readHeader(lines, defaults);
  if (h.body > lines.length || !lines.slice(0, h.body).some((l) => /^K:/.test(l))) return null;
  /** @type {AbcIgnored} */
  const ignored = {};
  const reader = new TuneReader(h, ignored);
  for (let i = h.body; i < lines.length; i++) {
    const raw = stripComment(lines[i]).trimEnd();
    const field = /^([A-Za-z]):(.*)$/.exec(raw);
    if (field) reader.field(field[1], field[2]);
    else if (raw.trim()) reader.music(raw);
  }
  return {
    title: h.title,
    composer: h.composer,
    key: h.key.name,
    tempo: readTempo(h.tempoField, h.unit),
    swing: h.swing,
    voices: reader.voices(),
    ignored,
  };
}

/**
 * Reads the music of a tune, voice by voice.
 */
class TuneReader {
  /**
   * @param {TuneHeader} h
   * @param {AbcIgnored} ignored Filled while reading.
   */
  constructor(h, ignored) {
    this.h = h;
    this.ignored = ignored;
    /** @type {Object.<string, VoiceState>} */
    this.states = Object.create(null);
    /** @type {string[]} */
    this.order = [];
    this.meter = h.meter;
    this.ks = h.key.ks;
    this.cur = this.stateOf(h.voiceOrder[0] || '1');
  }

  /**
   * Counts something that cannot be shown.
   * @param {string} what A key of {@link AbcIgnored}.
   */
  skip(what) {
    this.ignored[what] = (this.ignored[what] || 0) + 1;
  }

  /**
   * Reading state of a voice, created on first use.
   * @param {string} id
   * @returns {?VoiceState} `null` for a voice beyond the fourth (its music is skipped).
   */
  stateOf(id) {
    if (this.states[id]) return this.states[id];
    if (this.order.length >= MAX_VOICES) {
      if (!this.order.includes(id)) this.skip('voices');
      return null;
    }
    const clef = this.h.voiceClefs[id] ?? this.h.key.clef;
    /** @type {AbcSegment} */
    const seg = { ks: this.ks, meter: this.meter, clef, events: [] };
    /** @type {VoiceState} */
    const st = {
      voice: { id, segments: [seg] },
      seg,
      unit: this.h.unit,
      keyAlts: keyAltsOf(this.ks),
      carry: {},
      chord: null,
      rs: false,
      end: 0,
      tupLeft: 0,
      tupScale: 1,
      tupMark: false,
      broken: 1,
    };
    this.states[id] = st;
    this.order.push(id);
    return st;
  }

  /**
   * The voices read, in order. A voice with no note or rest is dropped.
   * @returns {Array.<AbcVoice>}
   */
  voices() {
    return this.order
      .map((id) => this.states[id].voice)
      .filter((v) => v.segments.some((s) => s.events.some((e) => e.kind !== 'bar')));
  }

  /**
   * A field met in the music (on its own line, or inline as `[K:…]`).
   * @param {string} f Field letter.
   * @param {string} v Value.
   */
  field(f, v) {
    if (f === 'V') {
      const id = declareVoice(this.h, v);
      this.cur = this.stateOf(id);
      const clef = this.h.voiceClefs[id];
      if (this.cur && clef && clef !== this.cur.seg.clef) this.newSegment(this.cur, { clef });
      return;
    }
    if (f === 'w') return this.skip('lyrics');
    const st = this.cur;
    if (!st) return;
    if (f === 'K') {
      const k = readKey(v);
      this.newSegment(st, { ks: k.ks, clef: k.clef || st.seg.clef });
      st.keyAlts = keyAltsOf(k.ks);
    } else if (f === 'M') this.newSegment(st, { meter: readMeter(v) });
    else if (f === 'L') {
      const u = fraction(v);
      if (u) st.unit = u * 4;
    }
  }

  /**
   * Starts a new segment for a voice if something changed (key, meter or clef).
   * @param {VoiceState} st
   * @param {Object} change Fields of {@link AbcSegment} that change.
   */
  newSegment(st, change) {
    const next = { ...st.seg, ...change, events: [] };
    const same =
      next.ks === st.seg.ks &&
      next.clef === st.seg.clef &&
      JSON.stringify(next.meter) === JSON.stringify(st.seg.meter);
    if (same) return;
    if (!st.seg.events.some((e) => e.kind !== 'bar')) Object.assign(st.seg, change);
    else {
      st.voice.segments.push(next);
      st.seg = next;
    }
  }

  /**
   * Reads a line of music.
   * @param {string} line
   */
  music(line) {
    let i = 0;
    while (i < line.length) {
      const st = this.cur;
      const c = line[i];
      if (!st) {
        // Music of a dropped voice: skip until an inline voice change.
        const v = /^\[V:([^\]]*)\]/.exec(line.slice(i));
        if (v) {
          this.field('V', v[1]);
          i += v[0].length;
        } else i++;
        continue;
      }
      const rest = line.slice(i);
      const inline = /^\[([A-Za-z]):([^\]]*)\]/.exec(rest);
      if (inline) {
        this.field(inline[1], inline[2]);
        i += inline[0].length;
      } else if (c === '"') i = this.chordSymbol(st, line, i);
      else if (c === '!' || c === '+') i = this.decoration(line, i);
      else if (c === '{') i = this.grace(line, i);
      else if (c === '(' && /\d/.test(line[i + 1] || '')) i = this.tuplet(st, line, i);
      else if (c === '&') i = this.overlay(line, i);
      else if (/^\[\d/.test(rest)) i = this.ending(st, line, i + 1);
      else if (c === '|' || c === ':' || rest.startsWith('[|')) i = this.bar(st, line, i);
      else if (c === '[' || /[=_^A-Ga-g]/.test(c)) i = this.note(st, line, i);
      else if (c === 'z' || c === 'x') i = this.rest(st, line, i);
      else if (c === 'Z') i = this.wholeRests(st, line, i);
      else if (c === '>' || c === '<') i = this.brokenRhythm(st, line, i);
      else if (c === '-') {
        const last = lastNote(st.seg);
        if (last) last.tie = true;
        i++;
      } else if (/[H-Wh-w~.]/.test(c)) {
        this.skip('deco');
        i++;
      } else i++; // spaces, slurs, `y` spacers, backquotes, line continuations
    }
  }

  /**
   * A quoted string: chord symbol for the next note, or a text annotation (ignored).
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i Position of the opening quote.
   * @returns {number} Position after the closing quote.
   */
  chordSymbol(st, line, i) {
    const close = line.indexOf('"', i + 1);
    const end = close < 0 ? line.length : close;
    const text = line.slice(i + 1, end).trim();
    if (text && !/^[\^_<>@]/.test(text) && !st.chord) {
      // Alternatives ("C7;G7", "C7\nG7"): the first one.
      const first = text.split(/[;\n]|\\n/)[0].trim();
      if (/^[A-G][b#♭♯]?/.test(first)) st.chord = first;
    }
    return end + 1;
  }

  /**
   * A decoration `!trill!` or `+trill+`: skipped.
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  decoration(line, i) {
    const close = line.indexOf(line[i], i + 1);
    this.skip('deco');
    return close < 0 ? i + 1 : close + 1;
  }

  /**
   * Grace notes `{gab}`: skipped.
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  grace(line, i) {
    const close = line.indexOf('}', i);
    this.skip('grace');
    return close < 0 ? line.length : close + 1;
  }

  /**
   * A voice overlay `&`: the rest of the measure is skipped.
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  overlay(line, i) {
    this.skip('overlay');
    const j = line.indexOf('|', i);
    return j < 0 ? line.length : j;
  }

  /**
   * A tuplet `(3`, `(3:2:3`. Only the triplet `(3` (3 notes in the time of 2) is written as such;
   * other tuplets keep their timing but are written as plain notes. A tuplet of no notes, or in no
   * time (`(0`, `(3:0`), is ignored.
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  tuplet(st, line, i) {
    const m = /^\((\d+)(?::(\d*))?(?::(\d*))?/.exec(line.slice(i));
    const p = Number(m[1]);
    const q = m[2] ? Number(m[2]) : p === 3 || p === 6 ? 2 : p === 2 || p === 4 || p === 8 ? 3 : 2;
    const r = m[3] ? Number(m[3]) : p;
    if (!p || !q) {
      this.skip('tuplets');
      return i + m[0].length;
    }
    st.tupLeft = r;
    st.tupScale = q / p;
    st.tupMark = p === 3 && q === 2;
    if (!st.tupMark) this.skip('tuplets');
    return i + m[0].length;
  }

  /**
   * Broken rhythm between two notes: `>` dots the first one and halves the second, `<` the
   * opposite; doubled (`>>`), 7/4 and 1/4.
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  brokenRhythm(st, line, i) {
    const m = /^(>+|<+)/.exec(line.slice(i));
    const n = Math.min(3, m[0].length);
    const short = 1 / 2 ** n;
    const long = 2 - short;
    const prev = lastSounding(st.seg);
    const first = m[0][0] === '>' ? long : short;
    if (prev) prev.len *= first;
    st.broken = 2 - first;
    return i + m[0].length;
  }

  /**
   * An ending number after a barline or a `[`: `1`, `2`, `1,3`, `1-2`.
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i Position of the first digit.
   * @returns {number}
   */
  ending(st, line, i) {
    const m = /^(\d+)(?:[,-]\d+)*/.exec(line.slice(i));
    const n = Number(m[1]);
    if (n === 1 || n === 2) st.end = n;
    else this.skip('endings');
    return i + m[0].length;
  }

  /**
   * A barline: `|`, `||`, `|]`, `[|`, `|:`, `:|`, `::`, `:|:`, possibly followed by an ending
   * number (`|1`, `:|2`).
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  bar(st, line, i) {
    const m = /^(\[\||[|:\]]+)/.exec(line.slice(i));
    const tok = m[0];
    let j = i + tok.length;
    const pipe = tok.indexOf('|');
    const before = pipe < 0 ? tok : tok.slice(0, pipe);
    const after = pipe < 0 ? tok : tok.slice(pipe);
    const endRepeat = before.includes(':') || tok === '::';
    const startRepeat = after.includes(':') || tok === '::';
    let type = 'single';
    if (endRepeat) type = 'rep';
    else if (tok.includes('|]')) type = 'final';
    else if (tok.includes('||') || tok.startsWith('[|')) type = 'double';
    st.seg.events.push({ kind: 'bar', type: /** @type {any} */ (type) });
    st.carry = {};
    if (startRepeat) st.rs = true;
    if (/\d/.test(line[j] || '')) j = this.ending(st, line, j);
    return j;
  }

  /**
   * Length written after a note or rest (`2`, `/2`, `/`, `3/2`, `//`).
   * @param {string} line
   * @param {number} i
   * @returns {{mul: number, next: number}} Multiplier of the unit length (1 if it makes no sense),
   *   position after it.
   */
  static length(line, i) {
    const m = /^(\d*)(\/*)(\d*)/.exec(line.slice(i));
    const num = m[1] ? Number(m[1]) : 1;
    let den = 1;
    if (m[2]) den = m[3] ? Number(m[3]) * 2 ** (m[2].length - 1) : 2 ** m[2].length;
    const mul = num / den;
    return { mul: Number.isFinite(mul) ? mul : 1, next: i + m[0].length };
  }

  /**
   * Heard duration of the next note or rest, with tuplet and broken rhythm applied.
   * @param {VoiceState} st
   * @param {number} mul Written multiplier of the unit.
   * @returns {{len: number, tup: boolean}}
   */
  duration(st, mul) {
    let len = st.unit * mul * st.broken;
    st.broken = 1;
    let tup = false;
    if (st.tupLeft > 0) {
      len *= st.tupScale;
      tup = st.tupMark;
      st.tupLeft--;
    }
    return { len, tup };
  }

  /**
   * Gives a new note or rest what was waiting for it: chord symbol, start repeat, ending.
   * @param {VoiceState} st
   * @param {AbcEvent} ev
   */
  attach(st, ev) {
    if (st.chord) ev.chord = st.chord;
    if (st.rs) ev.rs = true;
    if (st.end) ev.end = /** @type {1|2} */ (st.end);
    st.chord = null;
    st.rs = false;
    st.end = 0;
  }

  /**
   * One pitch: accidentals, letter, octave marks.
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {?{head: AbcHead, next: number}}
   */
  pitch(st, line, i) {
    const m = /^(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)/.exec(line.slice(i));
    if (!m) return null;
    const letter = m[2].toUpperCase();
    const deg = LETTERS[letter];
    let dia = deg + (m[2] === letter ? 0 : 7);
    for (const o of m[3]) dia += o === "'" ? 7 : -7;
    const acc = m[1];
    let alt;
    if (acc) {
      alt = { '^^': 2, '^': 1, __: -2, _: -1, '=': 0 }[acc];
      st.carry[dia] = alt;
    } else alt = st.carry[dia] ?? st.keyAlts[deg] ?? 0;
    return { head: { dia, alt, written: !!acc }, next: i + m[0].length };
  }

  /**
   * A note or a chord `[CEG]`, with its length and tie.
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  note(st, line, i) {
    /** @type {Array.<AbcHead>} */
    const heads = [];
    let mul = 1;
    let tie = false;
    let j = i;
    if (line[i] === '[') {
      j = i + 1;
      let first = true;
      while (j < line.length && line[j] !== ']') {
        const p = this.pitch(st, line, j);
        if (!p) {
          j++;
          continue;
        }
        heads.push(p.head);
        const l = TuneReader.length(line, p.next);
        if (first) mul = l.mul;
        first = false;
        j = l.next;
        if (line[j] === '-') {
          tie = true;
          j++;
        }
      }
      const outer = TuneReader.length(line, j + 1);
      mul *= outer.mul;
      j = outer.next;
    } else {
      const p = this.pitch(st, line, i);
      if (!p) return i + 1;
      heads.push(p.head);
      const l = TuneReader.length(line, p.next);
      mul = l.mul;
      j = l.next;
    }
    if (line[j] === '-') {
      tie = true;
      j++;
    }
    if (!heads.length) return j;
    const { len, tup } = this.duration(st, mul);
    if (!(len > 0)) return j; // `A0`: what waits for a note goes to the next one
    /** @type {AbcEvent} */
    const ev = { kind: 'note', heads, len };
    if (tup) ev.tup = true;
    if (tie) ev.tie = true;
    this.attach(st, ev);
    st.seg.events.push(ev);
    return j;
  }

  /**
   * A rest `z` or invisible rest `x`.
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  rest(st, line, i) {
    const l = TuneReader.length(line, i + 1);
    const { len, tup } = this.duration(st, l.mul);
    if (!(len > 0)) return l.next;
    /** @type {AbcEvent} */
    const ev = { kind: 'rest', len };
    if (tup) ev.tup = true;
    this.attach(st, ev);
    st.seg.events.push(ev);
    return l.next;
  }

  /**
   * Whole-measure rests `Z` or `Z4` (four measures).
   * @param {VoiceState} st
   * @param {string} line
   * @param {number} i
   * @returns {number}
   */
  wholeRests(st, line, i) {
    const m = /^Z(\d*)/.exec(line.slice(i));
    const count = Math.max(1, Math.min(64, Number(m[1] || 1)));
    const meter = st.seg.meter || { num: 4, den: 4 };
    const len = (4 * meter.num) / meter.den;
    for (let k = 0; k < count; k++) {
      if (k) st.seg.events.push({ kind: 'bar', type: 'single' });
      /** @type {AbcEvent} */
      const ev = { kind: 'rest', len, whole: true };
      this.attach(st, ev);
      st.seg.events.push(ev);
    }
    return i + m[0].length;
  }
}

/**
 * Last note event of a segment, to tie it.
 * @param {AbcSegment} seg
 * @returns {?AbcEvent}
 */
function lastNote(seg) {
  const ev = seg.events[seg.events.length - 1];
  return ev && ev.kind === 'note' ? ev : null;
}

/**
 * Last note or rest of a segment, for a broken rhythm.
 * @param {AbcSegment} seg
 * @returns {?AbcEvent}
 */
function lastSounding(seg) {
  const ev = seg.events[seg.events.length - 1];
  return ev && ev.kind !== 'bar' ? ev : null;
}

/**
 * Reads every tune of an ABC text.
 * @example
 * parseAbc('X:1\nT:Scale\nK:C\nCDEF GABc|]')[0].title // 'Scale'
 * @param {string} text
 * @returns {Array.<AbcTune>} Tunes with music, in file order.
 */
export function parseAbc(text) {
  const { header, tunes } = splitTunes(text);
  const defaults = { meter: null, unit: 0 };
  header.forEach((line) => {
    const m = /^([ML]):(.*)$/.exec(stripComment(line).trimEnd());
    if (m && m[1] === 'M') defaults.meter = readMeter(m[2]);
    if (m && m[1] === 'L') defaults.unit = fraction(m[2]) * 4;
  });
  return tunes.map((lines) => readTune(lines, defaults)).filter((t) => t && t.voices.length);
}

/**
 * Tells whether a text looks like ABC (a `K:` field line).
 * @param {string} text
 * @returns {boolean}
 */
export function looksLikeAbc(text) {
  return /^K:/m.test(String(text));
}
