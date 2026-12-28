/**
 * @module sanitize
 * @description
 * **Validation of data coming from outside**: received `.inkline` files,
 * imported backups, contents of local storage.
 *
 * ## Why
 *
 * Imported data may have been crafted by anyone. If it were inserted as is
 * into the HTML, a booby-trapped field (`id: '"><img src=x onerror=…>'`)
 * would run code in the app: an injection (XSS). The C++ equivalent: a file
 * parser that trusts the sizes announced in the header.
 *
 * ## Principle: allowlist
 *
 * The received object is not "cleaned": a **new one is rebuilt** by copying
 * only the known fields, after checking their type and value (enumerations,
 * bounds, lengths). Everything else is ignored. Invalid ids are regenerated.
 *
 * This is the first line of defense. The second is systematic escaping at
 * render time ({@link module:util.esc|esc}), the third the Content Security
 * Policy of `index.html`, which forbids any script not coming from the app's
 * files.
 */

import { FIELD_MAX, uid, clamp, isId, cut, oneLine } from './util.js';
import {
  DUR,
  TIME_SIGNATURES,
  STAFF_TIMES,
  STEP_MIN,
  STEP_MAX,
  SLOTS_MAX,
  INSTRUMENTS,
  meterGroups,
} from './model.js';
import { COLOR_KEYS, cleanFolderName, CAT_NAME_MAX, MAX_CATS } from './folders.js';
import { sanitizeMetro, presetPart } from './metronome.js';
import { HEADS_MAX } from './noteheads.js';
import { PARTS_MAX } from './parts.js';
import { sanitizeMeasureAnalysis, sanitizeAreaKey } from './analysis.js';
import { sanitizeClick } from './block-click.js';
import { sanitizeTranscription } from './transcription.js';

/** iReal key: letter, optional accidental, `-` for minor. */
const KEY_RE = /^[A-G][b#]?-?$/;

/** Chart section: a few letters (A, B, Intro, Verse…). */
const SECTION_RE = /^[A-Za-z]{1,6}$/;

/**
 * Size limits.
 * @typedef {Object} Limits
 * @property {number} folders
 * @property {number} notes
 * @property {number} blocks Blocks of a note.
 * @property {number} title Characters of a title.
 * @property {number} text Characters of a text block.
 * @property {number} items Items of a staff.
 * @property {number} measures Measures of a chart.
 * @property {number} slot Characters of a chord of a chart.
 * @property {number} regions Passages of a transcription.
 */

/**
 * Limits of what comes from someone else: protect against huge files that would freeze the app.
 * @type {Limits}
 */
const LIMITS = {
  folders: 200,
  notes: 5000,
  blocks: 1000,
  title: FIELD_MAX.title,
  text: FIELD_MAX.text,
  items: 5000,
  measures: 1000,
  slot: 64,
  regions: 1000,
};

/**
 * Limits of the user's **own** notebook (storage, backups): none. The notebook is written back
 * right after it is loaded, so anything cut here would be lost for good (2.40.1).
 * @type {Limits}
 */
const NO_LIMITS = {
  folders: Infinity,
  notes: Infinity,
  blocks: Infinity,
  title: Infinity,
  text: Infinity,
  items: Infinity,
  measures: Infinity,
  slot: Infinity,
  regions: Infinity,
};

/** Longest chord symbol of a staff (its input stops there too). */
const CHORD_MAX = 16;
/** Longest iReal style name. */
const STYLE_MAX = 40;
/** Longest field of a sheet (its inputs stop there too). */
const SHEET_FIELD_MAX = 200;

/**
 * Where the data comes from.
 * @typedef {Object} SanitizeOptions
 * @property {boolean} [own] The user's own notebook: nothing is cut ({@link NO_LIMITS}).
 */

/**
 * Limits that apply to some data.
 * @param {SanitizeOptions} [opt]
 * @returns {Limits}
 */
const limitsOf = (opt) => (opt && opt.own ? NO_LIMITS : LIMITS);

/** Possible values of a block's `fold` field. */
const FOLDS = ['open', 'closed'];

const isStr = (v) => typeof v === 'string';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const str = (v, max) => (isStr(v) ? v.slice(0, max) : '');
/** Staff position in range (`+ 0`: never -0). */
const step = (v) => clamp(Math.round(v), STEP_MIN, STEP_MAX) + 0;
const id = (v) => (isId(v) ? v : uid());

/**
 * Validates a staff item.
 * @param {*} r Raw value.
 * @param {boolean} rhythm Rhythm line (no pitch).
 * @returns {module:model~StaffItem|null} `null` if the item is unusable.
 */
function item(r, rhythm) {
  if (!r || !isStr(r.d) || !Object.hasOwn(DUR, r.d)) return null;
  /** @type {module:model~StaffItem} */
  const it = { d: r.d };
  if (r.dot === true) it.dot = true;
  if (r.r === true) it.r = true;
  else if (!rhythm) it.s = isNum(r.s) ? step(r.s) : 4;
  if (!it.r && (r.a === -1 || r.a === 0 || r.a === 1)) it.a = r.a;
  if (!it.r && !rhythm && Array.isArray(r.x)) {
    const x = extraHeads(r.x, it.s);
    if (x.length) it.x = x;
  }
  const c = isStr(r.c) ? cut(r.c, CHORD_MAX) : '';
  if (c) it.c = c;
  if (['single', 'double', 'final', 'rep'].includes(r.bar)) it.bar = r.bar;
  if (r.rs === true) it.rs = true;
  if (r.end === 1 || r.end === 2) it.end = r.end;
  if (r.tie === true && !it.r) it.tie = true;
  if (r.tup === 3) it.tup = 3;
  if (r.auto === true && !it.tup) it.auto = true; // piece of a note split at the barline (2.6)
  return it;
}

/**
 * Validates the notes stacked on an item (2.17): positions in range, no duplicate, not at the
 * item's own position, sorted, at most {@link module:noteheads.HEADS_MAX|HEADS_MAX} notes in all.
 * @param {Array.<*>} r
 * @param {number} own Position of the item's own note.
 * @returns {Array.<module:model~ExtraHead>}
 */
function extraHeads(r, own) {
  const seen = new Set([own]);
  const out = [];
  r.slice(0, HEADS_MAX * 2).forEach((h) => {
    if (!h || !isNum(h.s) || out.length >= HEADS_MAX - 1) return;
    const s = step(h.s);
    if (seen.has(s)) return;
    seen.add(s);
    /** @type {module:model~ExtraHead} */
    const head = { s };
    if (h.a === -1 || h.a === 0 || h.a === 1) head.a = h.a;
    out.push(head);
  });
  return out.sort((p, q) => p.s - q.s);
}

/**
 * Validates the fields of one staff (2.17): clef, items, instrument, key signature.
 * @param {*} r Raw block or raw extra staff.
 * @param {Limits} lim
 * @returns {module:model~StaffPart}
 */
function staffPart(r, lim) {
  const clef = ['treble', 'bass', 'rhythm'].includes(r.clef) ? r.clef : 'treble';
  const items = Array.isArray(r.items)
    ? r.items
        .slice(0, lim.items)
        .map((x) => item(x, clef === 'rhythm'))
        .filter(Boolean)
    : [];
  /** @type {module:model~StaffPart} */
  const p = { clef, items };
  if (clef !== 'rhythm' && r.tr !== 'C' && INSTRUMENTS.some((x) => x.key === r.tr)) p.tr = r.tr;
  if (clef !== 'rhythm' && Number.isInteger(r.ks) && r.ks !== 0 && Math.abs(r.ks) <= 7) p.ks = r.ks;
  return p;
}

/**
 * Validates a chart measure.
 * @param {*} r
 * @param {Limits} lim
 * @returns {module:model~GridMeasure|null}
 */
function measure(r, lim) {
  if (!r || !Array.isArray(r.ch)) return null;
  /** @type {module:model~GridMeasure} */
  const m = {
    ch: r.ch
      .slice(0, SLOTS_MAX)
      .filter(isStr)
      .map((c) => c.slice(0, lim.slot)),
  };
  if (isStr(r.sec) && SECTION_RE.test(r.sec)) m.sec = r.sec;
  if (r.rs === true) m.rs = true;
  if (r.re === true) m.re = true;
  if (r.dbl === true) m.dbl = true;
  if (r.fin === true) m.fin = true;
  if (r.ending === 1 || r.ending === 2 || r.ending === 3) m.ending = r.ending;
  const an = sanitizeMeasureAnalysis(r.an, m.ch.length);
  if (an) m.an = an;
  const ak = sanitizeAreaKey(r.ak);
  if (ak) m.ak = ak;
  return m;
}

/**
 * Validates a block.
 * @param {*} r
 * @param {SanitizeOptions} [opt]
 * @returns {module:model~Block|null}
 */
export function sanitizeBlock(r, opt) {
  if (!r) return null;
  const lim = limitsOf(opt);
  const time = TIME_SIGNATURES.includes(r.time) ? r.time : '4/4';
  const tempo = isNum(r.tempo) ? clamp(Math.round(r.tempo), 30, 300) : 100;
  if (r.type === 'text') return { id: id(r.id), type: 'text', text: str(r.text, lim.text) };
  if (r.type === 'staff') {
    const time = STAFF_TIMES.includes(r.time) ? r.time : '4/4';
    const first = staffPart(r, lim);
    const st = {
      id: id(r.id),
      type: 'staff',
      clef: first.clef,
      time,
      tempo,
      swing: r.swing === true,
      items: first.items,
    };
    if (first.ks) st.ks = first.ks;
    if (first.tr) st.tr = first.tr;
    // Other staves (2.17).
    if (Array.isArray(r.more)) {
      const more = r.more
        .filter((p) => p && typeof p === 'object')
        .slice(0, PARTS_MAX - 1)
        .map((p) => staffPart(p, lim));
      if (more.length) st.more = more;
    }
    if (FOLDS.includes(r.fold)) st.fold = r.fold;
    if (r.noComp === true) st.noComp = true;
    // Grouping of an odd meter (2.16): kept only if it fills the measure.
    if (Array.isArray(r.groups) && meterGroups({ time, groups: r.groups }) === r.groups)
      st.groups = r.groups.slice();
    const click = sanitizeClick(r.click, st);
    if (click) st.click = click;
    return st;
  }
  if (r.type === 'grid') {
    const measures = Array.isArray(r.measures)
      ? r.measures
          .slice(0, lim.measures)
          .map((m) => measure(m, lim))
          .filter(Boolean)
      : [];
    const grid = {
      id: id(r.id),
      type: 'grid',
      time,
      tempo,
      key: isStr(r.key) && KEY_RE.test(r.key) ? r.key : 'C',
      style: oneLine(r.style, STYLE_MAX) || 'Medium Swing',
      measures: measures.length ? measures : [{ ch: [] }],
    };
    if (FOLDS.includes(r.fold)) grid.fold = r.fold;
    const click = sanitizeClick(r.click, grid);
    if (click) grid.click = click;
    return grid;
  }
  if (r.type === 'transcription') return sanitizeTranscription(r, lim);
  return null;
}

/**
 * Validates a full note.
 *
 * @param {*} r Raw value (from `JSON.parse`).
 * @param {{freshIds: (boolean|undefined), own: (boolean|undefined)}} [opt] `freshIds: true`
 *   regenerates **every** id: use it for a received note, which becomes a new note in the notebook
 *   instead of overwriting an existing note with the same id. `own`: see {@link SanitizeOptions}.
 * @returns {module:model~Note|null} `null` if it is not a note.
 */
export function sanitizeNote(r, opt = {}) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.blocks)) return null;
  const lim = limitsOf(opt);
  const blocks = r.blocks
    .slice(0, lim.blocks)
    .map((b) => sanitizeBlock(b, opt))
    .filter(Boolean);
  // A block is found by its id: two blocks of a note never share one.
  const seen = new Set();
  blocks.forEach((b) => {
    if (opt.freshIds || seen.has(b.id)) b.id = uid();
    seen.add(b.id);
    if (opt.freshIds) delete b.fold; // the collapsed display belongs to whoever receives the note
  });
  /** @type {module:model~Note} */
  const note = {
    id: opt.freshIds ? uid() : id(r.id),
    title: str(r.title, lim.title).replace(/\n/g, ' '),
    // Notes from before 1.7.0: no creation date, so the modification date is
    // used (best approximation available). main.js saves the result right
    // away, so that this date no longer moves afterwards.
    created: isNum(r.created) ? r.created : isNum(r.updated) ? r.updated : Date.now(),
    updated: isNum(r.updated) ? r.updated : Date.now(),
    blocks: blocks.length ? blocks : [{ id: uid(), type: 'text', text: '' }],
  };
  // Metronome of the note (2.15): musical settings, shared with the note.
  if (r.metro && typeof r.metro === 'object') note.metro = presetPart(sanitizeMetro(r.metro));
  // Sheet of the library (2.37): kept apart from the notebook, never filed nor pinned.
  if (r.sheet && typeof r.sheet === 'object') {
    note.sheet = {};
    ['composer', 'book', 'key'].forEach((k) => {
      const v = oneLine(r.sheet[k], SHEET_FIELD_MAX);
      if (v) note.sheet[k] = v;
    });
  }
  // Filing (2.0). A received note (freshIds) arrives unfiled and not
  // pinned: its filing belongs to whoever receives it.
  if (!opt.freshIds && !note.sheet) {
    if (isId(r.folder)) {
      note.folder = r.folder;
      // Categories (2.8.6): ids, no duplicates, bounded.
      if (Array.isArray(r.cats)) {
        const cats = [...new Set(r.cats.filter((c) => isId(c)))].slice(0, MAX_CATS);
        if (cats.length) note.cats = cats;
      }
    }
    if (r.pinned === true) note.pinned = true;
  }
  return note;
}

/**
 * Validates a whole notebook (local storage or backup).
 * The dictionary keys are realigned on each note's id.
 *
 * @param {*} r
 * @param {SanitizeOptions} [opt]
 * @returns {Object.<string, module:model~Note>}
 */
export function sanitizeNotes(r, opt) {
  /** @type {Object.<string, module:model~Note>} */
  const out = {};
  if (!r || typeof r !== 'object') return out;
  Object.values(r)
    .slice(0, limitsOf(opt).notes)
    .forEach((x) => {
      const n = sanitizeNote(x, opt);
      if (n) out[n.id] = n;
    });
  return out;
}

/**
 * Validates a folder.
 * @param {*} r
 * @returns {module:folders~Folder|null}
 */
function sanitizeFolder(r) {
  if (!r || typeof r !== 'object') return null;
  const name = cleanFolderName(isStr(r.name) ? r.name : '');
  if (!name) return null;
  const f = {
    id: id(r.id),
    name,
    color: COLOR_KEYS.includes(r.color) ? r.color : 'blue',
    created: isNum(r.created) ? r.created : Date.now(),
  };
  // Categories (2.8.6): non-empty names, unique ids.
  if (Array.isArray(r.cats)) {
    const seen = new Set();
    const cats = [];
    r.cats.slice(0, MAX_CATS).forEach((c) => {
      const cn = c && isStr(c.name) ? cleanFolderName(c.name, CAT_NAME_MAX) : '';
      if (!cn || !c || !isId(c.id) || seen.has(c.id)) return;
      seen.add(c.id);
      cats.push({ id: c.id, name: cn });
    });
    if (cats.length) f.cats = cats;
  }
  return f;
}

/**
 * Validates the folder list (local storage or backup).
 * @param {*} r
 * @param {SanitizeOptions} [opt]
 * @returns {Object.<string, module:folders~Folder>}
 */
export function sanitizeFolders(r, opt) {
  /** @type {Object.<string, module:folders~Folder>} */
  const out = {};
  if (!r || typeof r !== 'object') return out;
  Object.values(r)
    .slice(0, limitsOf(opt).folders)
    .forEach((x) => {
      const f = sanitizeFolder(x);
      if (f) out[f.id] = f;
    });
  return out;
}
