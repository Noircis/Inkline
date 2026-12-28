// Random data for the axiom tests (see AXIOMS.md), from a seeded generator.
//
// Every draw is reproducible: a failure prints its seed, and
//   AXIOM_SEED=123 node --test tests/axioms/data.test.js
// replays that draw alone. AXIOM_RUNS=5000 makes more draws than the default.
import { DUR, STAFF_TIMES, TIME_SIGNATURES, INSTRUMENTS, STEP_MIN, STEP_MAX } from '../../js/model.js';
import { HEADS_MAX } from '../../js/noteheads.js';
import { normalizeStaff } from '../../js/measure-fit.js';
import { FOLDER_COLORS } from '../../js/folders.js';
import { cut } from '../../js/util.js';
import { groupingPart } from '../../js/practice.js';
import { addRegion, labelRegion, setLoop, setRate } from '../../js/transcription.js';

/**
 * Seeded generator of numbers in [0, 1) (mulberry32).
 * @param {number} seed
 * @returns {function(): number}
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random draws from one seed. */
export class Rng {
  constructor(seed) {
    this.next = mulberry32(seed);
  }
  /** Integer from `lo` to `hi`, both included. */
  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }
  /** `true` with probability `p`. */
  chance(p) {
    return this.next() < p;
  }
  /** One element of a list. */
  pick(list) {
    return list[this.int(0, list.length - 1)];
  }
  /** A list of `lo` to `hi` draws. */
  list(lo, hi, draw) {
    return Array.from({ length: this.int(lo, hi) }, (_, i) => draw(i));
  }
}

/** Default number of draws of an axiom. */
const RUNS = Number(process.env.AXIOM_RUNS) || 300;

/** A number from a text, so that every axiom has its own seeds. */
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/**
 * Smaller versions of a JSON value: an element or a field removed, at any depth; halves first for
 * long lists.
 * @param {*} v
 * @returns {Generator<*>}
 */
function* smaller(v) {
  if (Array.isArray(v)) {
    if (v.length > 3) {
      yield v.slice(v.length >> 1);
      yield v.slice(0, v.length >> 1);
    }
    for (let i = 0; i < v.length; i++) yield v.filter((_, j) => j !== i);
    for (let i = 0; i < v.length; i++)
      for (const x of smaller(v[i])) yield v.map((y, j) => (j === i ? x : y));
  } else if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) yield omit(v, k);
    for (const k of Object.keys(v)) for (const x of smaller(v[k])) yield { ...v, [k]: x };
  } else if (typeof v === 'string' && v.length > 1) {
    yield v.slice(v.length >> 1);
    yield v.slice(0, v.length >> 1);
    if (v.length < 60) for (let i = 0; i < v.length; i++) yield v.slice(0, i) + v.slice(i + 1);
  }
}

/**
 * A copy of an object without some of its fields.
 * @param {Object} o
 * @param {...string} keys
 */
export const omit = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

/** Runs a property; the error it throws, or `null`. */
function failure(prop, value) {
  try {
    prop(value);
    return null;
  } catch (e) {
    return e;
  }
}

/**
 * Checks a property on random values. On a failure, the value is reduced (as long as the property
 * still fails the same way), and the error shows the seed and the reduced value.
 * @param {string} name
 * @param {function(Rng): *} draw A JSON value (or a string).
 * @param {function(*): void} prop Throws when the property does not hold.
 * @param {{runs?: number, valid?: function(*): boolean}} [opt] `valid`: which reduced values are
 *   still acceptable inputs.
 */
export function forAll(name, draw, prop, { runs = RUNS, valid = () => true } = {}) {
  const only = process.env.AXIOM_SEED;
  const seeds = only ? [Number(only)] : Array.from({ length: runs }, (_, i) => (hash(name) + i) >>> 0);
  for (const seed of seeds) {
    let value = draw(new Rng(seed));
    let error = failure(prop, value);
    if (!error) continue;
    const kind = error.name;
    for (let steps = 0, found = true; found && steps < 400; steps++) {
      found = false;
      for (const x of smaller(value)) {
        const e = acceptable(valid, x) ? failure(prop, x) : null;
        if (e && e.name === kind) {
          value = x;
          error = e;
          found = true;
          break;
        }
      }
    }
    const reduced = JSON.stringify(value).slice(0, 1500);
    throw new Error(`${name}: seed ${seed}\nreduced to ${reduced}\n${error.message}`);
  }
}

/** Is a reduced value still an input of the property? (The check itself may trip on it.) */
function acceptable(valid, x) {
  try {
    return !!valid(x);
  } catch {
    return false;
  }
}

// ---------- Texts and hostile JSON ----------

/** Texts that break naive code: markup, quotes, prototype names, control characters, long runs. */
export const NASTY = [
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  "' onload='x",
  '&amp;&lt;&#0;',
  ']]>',
  '\u0000\u0001\u001b',
  '\ud800',
  '\ufffe',
  '𝄞𝄢♭♯',
  'constructor',
  '__proto__',
  'toString',
  'hasOwnProperty',
  '                    x',
  'a                                        b',
  '\n\t\r',
  '${1}{n}',
  'é'.repeat(300),
  '',
];

/** A text: ordinary, or nasty. */
export const text = (r, max = 24) =>
  r.chance(0.4) ? r.pick(NASTY) : r.list(0, max, () => r.pick([...'abc ABC 019-_/#b"<>&\'éß'])).join('');

/** A valid id. */
export const id = (r) => r.list(6, 12, () => r.pick([...'abcdefghijklmnopqrstuvwxyz0123456789'])).join('');

/** Field names worth trying on any object. */
const KEYS = [
  ...'id type blocks items measures title text created updated clef time tempo swing groups more ks tr'.split(
    ' ',
  ),
  ...'fold click d dot r s a x c bar rs end tie tup auto ch sec re dbl fin ending an ak key style'.split(' '),
  ...'sheet composer book metro folder cats pinned name color program start item label seconds'.split(' '),
  ...'kind note block staff grid minutes levels num den gap ramp poly grouping set steps preset dur'.split(
    ' ',
  ),
  'toString',
  'valueOf',
  'length',
  'constructor',
];

/** Any JSON value: wrong types, odd numbers, unknown fields. */
export function anyJson(r, depth = 3) {
  const k = r.int(0, depth > 0 ? 9 : 6);
  if (k === 0) return null;
  if (k === 1) return r.chance(0.5);
  if (k === 2) return r.pick([0, 1, -1, 2, 3, 4, 7, 1.5, -0.3, 0.4, 1e9, -1e9, 1e308, 5e-324, 100, 128]);
  if (k === 3) return r.int(-40, 400);
  if (k <= 5) return text(r);
  if (k === 6)
    return r.pick(['staff', 'grid', 'text', 'treble', 'rhythm', '4/4', 'q', 'C', 'note', 'exercise']);
  if (k <= 7) return r.list(0, 5, () => anyJson(r, depth - 1));
  const o = {};
  r.list(0, 8, () => (o[r.pick(KEYS)] = anyJson(r, depth - 1)));
  return o;
}

/**
 * A damaged copy of a JSON value: some of its nodes are replaced by anything, some fields added.
 * @param {Rng} r
 * @param {*} v
 * @param {number} [p] Probability for each node.
 */
export function damage(r, v, p = 0.06) {
  if (r.chance(p)) return anyJson(r, 2);
  if (Array.isArray(v)) return v.map((x) => damage(r, x, p));
  if (v && typeof v === 'object') {
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, damage(r, x, p)]));
    if (r.chance(p)) o[r.pick(KEYS)] = anyJson(r, 1);
    return o;
  }
  return v;
}

/** What JSON storage gives back (no `undefined`, no shared object). */
export const json = (v) => JSON.parse(JSON.stringify(v));

// ---------- Valid music ----------

/** Chord symbols as typed. */
export const CHORDS = [
  'C',
  'Bb7',
  'F#m7b5',
  'Ebmaj7',
  'Am7/G',
  'G7alt',
  'Dm7',
  'Bdim7',
  'C6/9',
  'N.C.',
  '<b>&"',
];

/** A chord symbol as stored (no outer spaces, 16 characters at most). */
export const chord = (r) => (r.chance(0.85) ? r.pick(CHORDS) : cut(text(r), 16) || 'C');

/** Pitch fields of a note: position, accidental, stacked notes. */
function pitch(r) {
  const o = { s: r.int(STEP_MIN, STEP_MAX) };
  if (r.chance(0.3)) o.a = r.int(-1, 1);
  if (r.chance(0.15)) {
    const taken = new Set([o.s]);
    const x = r
      .list(1, HEADS_MAX - 1, () => r.int(STEP_MIN, STEP_MAX))
      .filter((s) => !taken.has(s) && taken.add(s))
      .sort((p, q) => p - q)
      .map((s) => (r.chance(0.3) ? { s, a: r.int(-1, 1) } : { s }));
    if (x.length) o.x = x;
  }
  return o;
}

/**
 * Items as the app makes them: triplets come as whole groups inside a beat, notes that overflow a
 * measure are split by `normalizeStaff`.
 * @param {Rng} r
 * @param {string} clef
 * @param {string} time
 * @param {Object} [opt]
 * @param {number} [opt.max] Most notes before splitting.
 * @param {boolean} [opt.repeats] Repeats and endings.
 * @param {boolean} [opt.raw] Not fitted into measures.
 * @param {boolean} [opt.triplets]
 */
export function items(r, clef, time, { max = 24, repeats = true, raw = false, triplets = true } = {}) {
  const rh = clef === 'rhythm';
  const out = [];
  r.list(0, max, () => {
    if (triplets && r.chance(0.08)) {
      // A whole measure of its own, so that the group never crosses a barline.
      if (out.length) out[out.length - 1].bar = out[out.length - 1].bar || 'single';
      for (let k = 0; k < 3; k++) out.push({ d: '8', ...(rh ? {} : pitch(r)), tup: 3 });
      return;
    }
    const it = { d: r.pick(Object.keys(DUR)) };
    if (r.chance(0.15) && it.d !== '16') it.dot = true;
    if (r.chance(0.2)) it.r = true;
    else {
      if (!rh) Object.assign(it, pitch(r));
      if (r.chance(0.12)) it.tie = true;
    }
    if (r.chance(0.15)) it.c = chord(r);
    if (r.chance(0.08)) it.bar = r.pick(repeats ? ['single', 'double', 'rep'] : ['single', 'double']);
    if (repeats && r.chance(0.05)) it.rs = true;
    if (repeats && r.chance(0.05)) it.end = r.int(1, 2);
    out.push(it);
  });
  if (out.length && r.chance(0.3)) out[out.length - 1].bar = 'final';
  return raw ? out : normalizeStaff(out, time).items;
}

/** One staff: clef, items, key, instrument. */
function part(r, time, opt) {
  const clef = r.pick(['treble', 'treble', 'bass', 'rhythm']);
  const p = { clef, items: items(r, clef, time, opt) };
  if (clef !== 'rhythm' && r.chance(0.5)) p.ks = r.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7]);
  if (clef !== 'rhythm' && r.chance(0.2)) p.tr = r.pick(INSTRUMENTS.slice(1)).key;
  return p;
}

/** A valid staff block. `opt` as for {@link items}, and `parts`: most staves. */
export function staff(r, { parts = 4, ...opt } = {}) {
  const time = r.pick(STAFF_TIMES);
  const b = {
    id: id(r),
    type: 'staff',
    ...part(r, time, opt),
    time,
    tempo: r.int(30, 300),
    swing: r.chance(0.4),
  };
  if (parts > 1 && r.chance(0.3))
    b.more = r.list(1, parts - 1, () => part(r, time, { ...opt, repeats: false }));
  if (r.chance(0.1)) b.fold = r.pick(['open', 'closed']);
  if (r.chance(0.1)) b.noComp = true;
  if (r.chance(0.1)) b.click = { on: true, countIn: false };
  return b;
}

/** A valid chart measure. */
function measure(r) {
  const m = { ch: r.list(0, 4, () => (r.chance(0.2) ? r.pick(['', 'n']) : chord(r))) };
  if (r.chance(0.05)) m.ch = ['%'];
  if (r.chance(0.1)) m.sec = r.pick(['A', 'B', 'Intro']);
  if (r.chance(0.08)) m.rs = true;
  if (r.chance(0.12)) m.re = true;
  if (r.chance(0.05)) m.dbl = true;
  if (r.chance(0.1)) m.ending = r.int(1, 3);
  if (m.ch.length && r.chance(0.2)) m.an = [{ d: r.int(1, 7) }];
  if (r.chance(0.05)) m.ak = r.pick(['Bb', 'C-']);
  return m;
}

/** A valid chart. */
export function grid(r) {
  const b = {
    id: id(r),
    type: 'grid',
    time: r.pick(TIME_SIGNATURES),
    tempo: r.int(30, 300),
    key: r.pick(['C', 'Bb', 'F#-', 'A-']),
    style: r.pick(['Medium Swing', 'Bossa Nova', 'Ballad']),
    measures: r.list(1, 20, () => measure(r)),
  };
  if (r.chance(0.5)) b.measures[b.measures.length - 1].fin = true;
  return b;
}

/** Is a reduced staff (or list of items) still one the app could hold? */
export const okItems = (list, time) =>
  STAFF_TIMES.includes(time) &&
  Array.isArray(list) &&
  list.every((it) => Object.hasOwn(DUR, it.d) && (!it.x || it.x.every((h) => Number.isInteger(h.s))));

/** Is a reduced staff block still valid? */
export const okStaff = (b) =>
  [b, ...(b.more || [])].every(
    (p) =>
      okItems(p.items, b.time) &&
      ['treble', 'bass', 'rhythm'].includes(p.clef) &&
      INSTRUMENTS.some((x) => x.key === (p.tr ?? 'C')) &&
      p.items.every((it) => it.r || p.clef === 'rhythm' || Number.isInteger(it.s)),
  );

/** A valid text block. */
export const textBlock = (r) => ({ id: id(r), type: 'text', text: text(r, 80) });

const VID_CHARS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'];
/** The id of a YouTube video. */
export const vid = (r) => r.list(11, 11, () => r.pick(VID_CHARS)).join('');

/** A valid transcription block, as the app makes it. */
export function transcription(r) {
  const b = { id: id(r), type: 'transcription', regions: [] };
  if (r.chance(0.5)) b.src = { kind: 'youtube', vid: vid(r) };
  else if (r.chance(0.8)) {
    b.src = { kind: 'audio', file: id(r), name: 'solo.mp3', size: r.int(1, 1e8) };
    if (r.chance(0.8)) b.src.dur = r.int(1, 6e5);
  }
  if (r.chance(0.5)) b.title = 'Solo';
  r.list(0, 6, () => {
    const g = addRegion(b, r.int(0, 300000), r.int(0, 300000));
    g.id = `r${b.regions.length}${id(r)}`;
    labelRegion(b, g.id, { name: r.chance(0.5) ? text(r) : '', text: r.chance(0.5) ? text(r, 80) : '' });
  });
  if (b.regions.length && r.chance(0.5)) setLoop(b, r.pick(b.regions).id);
  setRate(b, r.int(5, 40) / 20);
  if (r.chance(0.2)) b.fold = 'closed';
  return b;
}

/** A valid block of any type. */
export const block = (r) => r.pick([staff, grid, textBlock, transcription])(r);

/** A valid note, maybe filed, or a sheet. */
export function note(r) {
  const created = r.int(1, 2e9);
  const n = {
    id: id(r),
    title: text(r).replace(/\n/g, ' '),
    created,
    updated: created + r.int(0, 1e6),
    blocks: r.list(1, 4, () => block(r)),
  };
  if (r.chance(0.2)) n.sheet = { composer: 'Monk', book: r.pick(['Real', 'constructor']), key: 'Bb' };
  else {
    if (r.chance(0.4)) {
      n.folder = id(r);
      if (r.chance(0.5)) n.cats = [id(r)];
    }
    if (r.chance(0.2)) n.pinned = true;
  }
  return n;
}

/** Things by id. */
export const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));

/** A valid folder. */
export function folder(r) {
  const f = { id: id(r), name: 'F' + r.int(0, 99), color: r.pick(FOLDER_COLORS).key, created: r.int(1, 2e9) };
  if (r.chance(0.5)) f.cats = r.list(1, 3, () => ({ id: id(r), name: 'C' + r.int(0, 99) }));
  return f;
}

/** A valid practice program. */
export function program(r) {
  const created = r.int(1, 2e9);
  const item = () => {
    const kind = r.pick(['text', 'note', 'block', 'exercise', 'grouping']);
    const it = { id: id(r), kind };
    if (kind === 'text') it.text = 'Long notes';
    if (kind === 'note' || kind === 'block') it.note = id(r);
    if (kind === 'block') it.block = id(r);
    if (kind === 'exercise') {
      if (r.chance(0.5)) it.staff = staff(r, { parts: 1 });
      else it.grid = grid(r);
      it.title = 'Exercise';
    }
    if (kind === 'grouping') it.metro = groupingPart({ tempo: r.int(40, 200) });
    if (r.chance(0.5)) it.minutes = r.int(1, 30);
    return it;
  };
  return { id: id(r), name: 'P', created, updated: created + r.int(0, 1e6), items: r.list(0, 5, item) };
}

/** A valid practice session. */
export function session(r) {
  const start = r.int(1, 2e9);
  const entry = () => {
    const e = { item: id(r), label: 'x', seconds: r.int(0, 4000) };
    if (r.chance(0.5)) e.tempo = r.int(40, 200);
    return e;
  };
  return {
    id: id(r),
    program: id(r),
    name: 'P',
    start,
    end: start + r.int(0, 1e6),
    items: r.list(0, 5, entry),
  };
}

/** Minimal imitation of localStorage. */
export class MemoryStorage {
  m = new Map();
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}

/**
 * Checks that a drawing is well-formed XML, as an image or a PDF export requires: tags closed in
 * order, attributes quoted and unique, `&` and `<` escaped, no forbidden character, no number gone
 * wrong. Stricter than `js/xml.js`, which reads damaged files on purpose.
 * @param {string} xml
 * @returns {string[]} The texts between the tags.
 */
export function wellFormed(xml) {
  const fail = (why, at) => {
    throw new Error(`${why}: …${xml.slice(Math.max(0, at - 60), at + 60)}…`);
  };
  // eslint-disable-next-line no-control-regex
  const bad = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.exec(xml);
  if (bad || !xml.isWellFormed()) fail('forbidden character', bad ? bad.index : 0);
  const wrong = /\b(NaN|undefined|Infinity|null)\b|\[object/.exec(xml);
  if (wrong) fail('value gone wrong', wrong.index);
  const text = /^(?:[^<&]|&(?:amp|lt|gt|quot|#39);)*$/;
  const tag = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/y;
  const open = [];
  const texts = [];
  let at = 0;
  while (at < xml.length) {
    const next = xml.indexOf('<', at);
    const piece = xml.slice(at, next < 0 ? xml.length : next);
    if (!text.test(piece)) fail('text not escaped', at);
    if (piece) texts.push(piece);
    if (next < 0) break;
    tag.lastIndex = next;
    const m = tag.exec(xml);
    if (!m) fail('broken tag', next);
    const names = [...m[3].matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => {
      if (!text.test(a[2])) fail('attribute not escaped', next);
      return a[1];
    });
    if (new Set(names).size !== names.length) fail('attribute given twice', next);
    if (m[1] && open.pop() !== m[2]) fail('tag closed out of order', next);
    if (!m[1] && !m[4]) open.push(m[2]);
    at = tag.lastIndex;
  }
  if (open.length) fail(`tags left open (${open})`, xml.length);
  return texts;
}
