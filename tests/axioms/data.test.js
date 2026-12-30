// Axioms A1 to A3 and A5: what enters the notebook is valid, stays the same, and comes back
// unchanged from storage and from files. See AXIOMS.md.
/* global localStorage */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import {
  forAll,
  Rng,
  json,
  omit,
  anyJson,
  damage,
  byId,
  note,
  block,
  staff,
  grid,
  textBlock,
  transcription,
  folder,
  program,
  session,
  NASTY,
  MemoryStorage,
} from './gen.js';
import { sanitizeBlock, sanitizeNote, sanitizeNotes, sanitizeFolders } from '../../js/sanitize.js';
import { sanitizeProgram, sanitizePrograms, sanitizeSession, sanitizeSessions } from '../../js/practice.js';
import { sanitizeMetro, sanitizePresets } from '../../js/metronome.js';
import { sanitizeLists } from '../../js/metro-lists.js';
import { sanitizeRandomGrid } from '../../js/random-grid.js';
import { sanitizeScale } from '../../js/scales.js';
import { sanitizeEar, sanitizeEarStats } from '../../js/ear.js';
import { sanitizeChordEar } from '../../js/ear-chords.js';
import { sanitizeDictation, sanitizeBest } from '../../js/ear-grid.js';
import { sanitizeCadenceSettings, sanitizeCadenceQuiz } from '../../js/cadences.js';
import { sanitizeBass, sanitizeBassBest } from '../../js/ear-bass.js';
import { backupJson, noteFileJson, importFile } from '../../js/storage.js';
import { notebookNotes, sheetsOf, groupByBook } from '../../js/sheets.js';

/** Every validator, with a drawing of valid data for it (then damaged). */
const VALIDATORS = {
  'staff block': [sanitizeBlock, staff],
  'chart block': [sanitizeBlock, grid],
  'text block': [sanitizeBlock, textBlock],
  'transcription block': [sanitizeBlock, transcription],
  note: [sanitizeNote, note],
  notes: [sanitizeNotes, (r) => byId(r.list(0, 4, () => note(r)))],
  folders: [sanitizeFolders, (r) => byId(r.list(0, 4, () => folder(r)))],
  program: [sanitizeProgram, program],
  programs: [sanitizePrograms, (r) => byId(r.list(0, 3, () => program(r)))],
  session: [sanitizeSession, session],
  sessions: [sanitizeSessions, (r) => byId(r.list(0, 3, () => session(r)))],
  metronome: [sanitizeMetro, (r) => sanitizeMetro({ num: r.int(1, 16), den: r.pick([2, 4, 8, 16]) })],
  'metronome series': [
    sanitizeMetro,
    (r) =>
      sanitizeMetro({
        num: r.int(1, 32),
        seq: {
          on: true,
          bars: r.int(1, 64),
          more: r.list(1, 4, () => ({ bars: 2, eq: [4, r.pick([2, 6])], num: r.int(1, 32), den: 8 })),
        },
      }),
  ],
  presets: [sanitizePresets, (r) => r.list(0, 3, () => ({ id: 'p' + r.int(0, 9), name: 'x', s: {} }))],
  lists: [
    sanitizeLists,
    (r) =>
      r.list(0, 3, () => ({
        id: 'l' + r.int(0, 9),
        name: 'x',
        steps: [{ preset: 'p1', name: 'y', s: {}, dur: { kind: 'bars', n: 8 } }],
        pause: 5,
        end: 'loop',
      })),
  ],
  'random chart': [sanitizeRandomGrid, (r) => ({ time: '4/4', measures: r.int(0, 20), seed: r.int(0, 9) })],
  scale: [sanitizeScale, (r) => ({ family: 'major', mode: r.int(-2, 8), tonic: r.int(-2, 12) })],
  ear: [sanitizeEar, (r) => ({ set: r.list(0, 5, () => r.int(0, 14)), play: 'up' })],
  'ear stats': [sanitizeEarStats, (r) => ({ 3: { asked: r.int(-1, 9), right: r.int(-1, 9) } })],
  'chord ear': [sanitizeChordEar, () => ({ set: ['maj7', 'min7'], series: 20 })],
  dictation: [sanitizeDictation, (r) => ({ level: r.int(0, 7), tempo: r.int(0, 400) })],
  'dictation best': [sanitizeBest, (r) => ({ 1: r.int(-1, 12) })],
  'cadence cards': [sanitizeCadenceSettings, () => ({ key: 'Bb', chain: 'fourths', tempo: 100 })],
  'cadence quiz': [sanitizeCadenceQuiz, () => ({ set: ['major', 'minor'], series: 0 })],
  bass: [sanitizeBass, (r) => ({ level: r.int(-1, 9), pos: [0, 2] })],
  'bass best': [sanitizeBassBest, (r) => ({ sing: { 1: r.int(-5, 110) } })],
};

/** Mostly damaged valid data, sometimes anything at all. */
const hostile = (draw) => (r) => (r.chance(0.2) ? json(anyJson(r, 4)) : json(damage(r, draw(r))));

/** Ids and dates are made up when they are missing: only then may two runs differ. */
for (const [name, [clean, draw]] of Object.entries(VALIDATORS)) {
  test(`A1 A2: ${name}: never throws, validating twice changes nothing, plain JSON`, () => {
    forAll(`A1 ${name}`, hostile(draw), (raw) => {
      const once = clean(raw);
      assert.deepEqual(clean(once), once);
      if (once !== undefined) assert.deepEqual(json(once), once); // no undefined, NaN or -0
    });
  });
}

test('A1: valid data goes through validation unchanged', () => {
  const same = (name, draw, clean) =>
    forAll(name, draw, (x) => assert.deepEqual(clean(x), x), { valid: () => false });
  same('A1 block', block, sanitizeBlock);
  same('A1 note', note, sanitizeNote);
  same('A1 program', program, sanitizeProgram);
  same('A1 session', session, sanitizeSession);
});

/** Fields each kind of object may carry. */
const FIELDS = {
  note: 'id title created updated blocks folder cats pinned sheet metro',
  sheet: 'composer book key',
  text: 'id type text',
  staff: 'id type clef time tempo swing items ks tr more fold groups click noComp',
  part: 'clef items ks tr',
  item: 'd dot r s a x c bar rs end tie tup auto',
  head: 's a',
  grid: 'id type time tempo key style measures fold click',
  transcription: 'id type src title rate regions loopId fold',
  source: 'kind vid file name size dur',
  region: 'id a b name text',
  measure: 'ch sec rs re dbl fin ending an ak',
  analysis: 'd a of sub ln',
  click: 'on beats accent countIn',
  folder: 'id name color created cats',
  category: 'id name',
};

/**
 * Checks that an object only has the fields of its kind, and that no optional one is `false`.
 * @param {string} kind
 * @param {Object} o
 * @param {string[]} [mayBeFalse]
 */
function onlyFields(kind, o, mayBeFalse = []) {
  const known = FIELDS[kind].split(' ');
  Object.entries(o).forEach(([k, v]) => {
    assert.ok(known.includes(k), `${kind}.${k} is not a known field`);
    assert.ok(v !== undefined && v !== null, `${kind}.${k} is empty`);
    assert.ok(v !== false || mayBeFalse.includes(k), `${kind}.${k} is false instead of absent`);
  });
}

/** {@link onlyFields} over a whole block. */
function checkBlock(b) {
  onlyFields(b.type, b, ['swing']);
  if (b.click) onlyFields('click', b.click, ['accent', 'countIn']);
  if (b.type === 'staff')
    [b, ...(b.more || [])].forEach((p, k) => {
      if (k) onlyFields('part', p);
      p.items.forEach((it) => {
        onlyFields('item', it);
        (it.x || []).forEach((h) => onlyFields('head', h));
      });
    });
  if (b.type === 'transcription') {
    if (b.src) onlyFields('source', b.src);
    b.regions.forEach((g) => onlyFields('region', g));
  }
  if (b.type === 'grid')
    b.measures.forEach((m) => {
      onlyFields('measure', m);
      (m.an || []).forEach((a) => a && onlyFields('analysis', a));
    });
}

test('A2: only known fields come out, optional ones absent rather than false', () => {
  forAll('A2 fields', hostile(note), (raw) => {
    const n = sanitizeNote(raw);
    if (!n) return;
    onlyFields('note', n);
    if (n.sheet) onlyFields('sheet', n.sheet);
    n.blocks.forEach(checkBlock);
  });
  forAll('A2 folders', hostile(VALIDATORS.folders[1]), (raw) => {
    Object.values(sanitizeFolders(raw)).forEach((f) => {
      onlyFields('folder', f);
      (f.cats || []).forEach((c) => onlyFields('category', c));
    });
  });
});

test('A2: huge arrays and deep nesting are bounded, not fatal', () => {
  const many = (n, x) => Array.from({ length: n }, () => x);
  const n = sanitizeNote({
    blocks: many(3000, { type: 'staff', items: [] }).concat([{ type: 'staff' }]),
  });
  assert.ok(n.blocks.length <= 3000);
  const b = sanitizeBlock({
    type: 'staff',
    items: many(200000, { d: 'q' }),
    more: many(5000, { items: [] }),
  });
  assert.ok(b.items.length < 200000 && b.more.length <= 3);
  let deep = {};
  for (let i = 0; i < 3000; i++) deep = { blocks: [deep], items: [deep] };
  assert.ok(sanitizeNote(deep));
});

test('A2: settings: any stored value is read without a crash, twice the same', async () => {
  const { getMeta, setMeta } = await launch();
  const keys = Object.keys(getMeta());
  const meta = (r) =>
    r.chance(0.1) ? json(anyJson(r)) : Object.fromEntries(keys.map((k) => [k, json(anyJson(r, 3))]));
  forAll('A2 meta', meta, (m) => {
    localStorage.setItem('inkline-meta', JSON.stringify(m));
    const read = json(getMeta());
    setMeta({});
    assert.deepEqual(json(getMeta()), read);
  });
  localStorage.setItem('inkline-meta', '{"cut');
  assert.deepEqual(json(getMeta()), {});
});

test('A1 A2: reduced cases found by the axioms (2.40.2)', () => {
  // An object where a text was expected (`toString` is not a function).
  const trap = { toString: 'x' };
  assert.deepEqual(sanitizeBlock({ type: 'staff', items: [{ d: trap }] }).items, []);
  assert.deepEqual(sanitizePresets([{ id: 'a', name: trap }]), []);
  assert.deepEqual(sanitizeLists([{ id: 'a', name: trap }]), []);
  // Cut in the middle of the spaces: no outer space is left.
  const spaced = 'a' + ' '.repeat(60) + 'b';
  assert.equal(sanitizeBlock({ type: 'staff', items: [{ d: 'q', c: spaced }] }).items[0].c, 'a');
  assert.equal(sanitizeBlock({ type: 'staff', items: [{ d: 'q', s: -0.3 }] }).items[0].s, 0);
  // `constructor` is a field of every object: it cannot be the id of a note.
  const notes = sanitizeNotes([{ id: 'constructor', blocks: [] }]);
  assert.equal(Object.keys(notes).length, 1);
  assert.ok(!Object.hasOwn(notes, 'constructor'));
  // A file refused for having no note adds no folder either.
  const folders = {};
  const file = JSON.stringify({ notes: {}, folders: { f: { id: 'f', name: 'Jazz' } } });
  assert.throws(() => importFile({}, file, folders), /no note/);
  assert.deepEqual(folders, {});
});

test('A22: the blocks of a note have distinct ids', () => {
  forAll(
    'A22',
    (r) => {
      const n = note(r);
      n.blocks.forEach((b) => (b.id = r.pick(['a', 'b', b.id])));
      return n;
    },
    (n) => {
      const ids = sanitizeNote(n).blocks.map((b) => b.id);
      assert.equal(new Set(ids).size, ids.length);
    },
  );
});

// ---------- Storage and files ----------

let launches = 0;
/** A fresh storage module, as when the app starts. */
const launch = () => import(`../../js/storage.js?axiom=${++launches}`);

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.localStorage = new MemoryStorage();
});

/** A whole notebook. */
const notebook = (r) => ({
  notes: byId(r.list(0, 5, () => note(r))),
  folders: byId(r.list(0, 3, () => folder(r))),
  programs: byId(r.list(0, 2, () => program(r))),
  sessions: byId(r.list(0, 3, () => session(r))),
});

/** Saves a notebook, starts the app again, and compares. */
async function saveAndReload(data, backend) {
  const s = await launch();
  await s.loadAll();
  await s.flushSave(data.notes);
  await s.saveFolders(data.folders);
  await s.savePrograms(data.programs);
  await s.saveSessions(data.sessions);
  const back = await (await launch()).loadAll();
  assert.equal(back.backend, backend);
  assert.deepEqual(omit(back, 'migrated', 'backend'), data);
}

test('A3: saved then loaded, IndexedDB and localStorage: the same notebook', async () => {
  for (let seed = 0; seed < 200; seed++) {
    const data = notebook(new Rng(seed));
    globalThis.indexedDB = seed % 2 ? undefined : new IDBFactory();
    globalThis.localStorage = new MemoryStorage();
    await saveAndReload(data, seed % 2 ? 'local' : 'idb').catch((e) => {
      e.message = `A3 storage: seed ${seed}\n${e.message}`;
      throw e;
    });
  }
  assert.ok(localStorage.getItem('carnet-portees-v1'));
});

test('A3: what the interface lets you write survives a reload, however long', async () => {
  const q = { d: 'q', s: 4 };
  const base = { created: 1, updated: 1 };
  const big = {
    a: {
      id: 'a',
      title: 'T'.repeat(500),
      ...base,
      blocks: [{ id: 't', type: 'text', text: 'x'.repeat(60000) }],
    },
    b: {
      id: 'b',
      title: '',
      ...base,
      blocks: Array.from({ length: 300 }, (_, k) => ({ id: 'b' + k, type: 'text', text: '' })),
    },
    c: {
      id: 'c',
      title: '',
      ...base,
      blocks: [
        {
          id: 's',
          type: 'staff',
          clef: 'treble',
          time: '4/4',
          tempo: 100,
          swing: false,
          items: Array(8000).fill(q),
        },
        {
          id: 'g',
          type: 'grid',
          time: '4/4',
          tempo: 100,
          key: 'C',
          style: 'Ballad',
          measures: Array.from({ length: 1500 }, () => ({ ch: ['Ebmaj7#11(add13)/Bb', 'C', 'D', 'E'] })),
        },
      ],
    },
  };
  await saveAndReload({ notes: big, folders: {}, programs: {}, sessions: {} }, 'idb');
});

test('A3: a notebook larger than any import limit loses no note and no folder', async () => {
  const notes = byId(
    Array.from({ length: 5200 }, (_, k) => ({
      id: 'n' + k,
      title: '',
      created: 1,
      updated: 1,
      blocks: [{ id: 'b', type: 'text', text: '' }],
    })),
  );
  const folders = byId(
    Array.from({ length: 250 }, (_, k) => ({ id: 'f' + k, name: 'F', color: 'blue', created: 1 })),
  );
  await saveAndReload({ notes, folders, programs: {}, sessions: {} }, 'idb');
});

test('A3: exported then imported in an empty notebook: the same notebook', () => {
  forAll(
    'A3 backup',
    notebook,
    (d) => {
      const back = { notes: {}, folders: {}, programs: {}, sessions: {} };
      importFile(back.notes, backupJson(d.notes, d.folders, d), back.folders, back);
      assert.deepEqual(back, d);
      // The same file again changes nothing.
      importFile(back.notes, backupJson(d.notes, d.folders, d), back.folders, back);
      assert.deepEqual(back, d);
    },
    {
      // An empty notebook is refused on purpose ("no note").
      valid: (d) => !!(d.notes && d.folders && d.programs && d.sessions),
    },
  );
});

/** A note without what belongs to its owner or changes on reception. */
function shared(n) {
  const rest = omit(n, 'id', 'updated', 'folder', 'cats', 'pinned');
  return { ...rest, blocks: n.blocks.map((b) => omit(b, 'id', 'fold')) };
}

test('A3 A5: shared then received: the same music, without its filing', () => {
  forAll('A5 share', note, (n) => {
    const file = noteFileJson(n);
    const sent = JSON.parse(file).note;
    ['folder', 'cats', 'pinned'].forEach((k) => assert.ok(!(k in sent), k));
    assert.ok(sent.blocks.every((b) => !('fold' in b)));
    const notes = {};
    const { firstId } = importFile(notes, file);
    const got = notes[firstId];
    assert.notEqual(got.id, n.id);
    assert.deepEqual(shared(got), shared(n));
    ['folder', 'cats', 'pinned'].forEach((k) => assert.ok(!(k in got), k));
  });
});

test('A5: a sheet is never filed nor pinned, and never in the notebook lists', () => {
  forAll(
    'A5 sheet',
    (r) => byId(r.list(1, 6, () => Object.assign(note(r), { folder: 'jazz', pinned: true, cats: ['c1'] }))),
    (raw) => {
      const notes = sanitizeNotes(raw);
      Object.values(notes).forEach((n) => {
        if (n.sheet) ['folder', 'cats', 'pinned'].forEach((k) => assert.ok(!(k in n), k));
      });
      assert.ok(notebookNotes(notes).every((n) => !n.sheet));
      assert.equal(notebookNotes(notes).length + sheetsOf(notes).length, Object.keys(notes).length);
      const grouped = groupByBook(sheetsOf(notes)).flatMap((g) => g.sheets);
      assert.equal(grouped.length, sheetsOf(notes).length);
    },
  );
});

test('A2: a hostile file is refused or read, never half imported', () => {
  forAll(
    'A2 file',
    (r) => (r.chance(0.5) ? hostile(notebook)(r) : { kind: 'note', note: hostile(note)(r) }),
    (d) => {
      const back = { notes: {}, folders: {}, programs: {}, sessions: {} };
      const before = json(back);
      try {
        importFile(back.notes, JSON.stringify(d), back.folders, back);
      } catch (e) {
        assert.equal(e.constructor, Error, String(e)); // refused, not a crash (TypeError…)
        assert.deepEqual(back.notes, before.notes);
      }
      Object.values(back.notes).forEach((n) => assert.deepEqual(sanitizeNote(n, { own: true }), n));
    },
  );
  NASTY.forEach((x) => {
    const notes = {};
    importFile(notes, JSON.stringify({ notes: [{ id: x, title: x, blocks: [] }] }));
    assert.equal(Object.keys(notes).length, 1, JSON.stringify(x));
  });
});
