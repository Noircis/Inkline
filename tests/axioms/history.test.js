// Axiom A4: what Inkline wrote since 1.0 still opens, with nothing lost. See AXIOMS.md.
//
// tests/fixtures/history holds one note per format step (each with the fields that version added),
// and one backup per backup version. Never edit a fixture: a new format gets a new note.
/* global localStorage */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { importFile, loadAll } from '../../js/storage.js';
import { sanitizeNote } from '../../js/sanitize.js';
import { layout } from '../../js/layout.js';
import { staffSvg } from '../../js/render-staff.js';
import { scoreEvents } from '../../js/score.js';
import { gridHtml, gridPlayOrder } from '../../js/grid.js';
import { MemoryStorage } from './gen.js';

const read = (name) => readFileSync(new URL(`../fixtures/history/${name}`, import.meta.url), 'utf8');
const NOTES = JSON.parse(read('notes.json'));

/** A note as it loads: before 1.7 there was no creation date, the last change stands for it. */
const loaded = (n) => ({ ...n, created: n.created ?? n.updated });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.localStorage = new MemoryStorage();
});

for (const [version, n] of Object.entries(NOTES))
  test(`A4: a note of ${version} loads whole, is drawn and played`, () => {
    const got = sanitizeNote(n);
    assert.deepEqual(got, loaded(n));
    got.blocks.forEach((b) => {
      if (b.type === 'staff') {
        assert.ok(layout(b, 360).SH > 0);
        assert.ok(staffSvg(b, 360).svg.includes('<svg'));
        assert.ok(scoreEvents(b).total > 0);
      }
      if (b.type === 'grid') {
        assert.ok(gridHtml(b, null, null).includes('data-gm="0"'));
        assert.ok(gridPlayOrder(b.measures).length >= b.measures.length);
      }
    });
  });

for (const v of [1, 2, 3])
  test(`A4: a v${v} backup is restored whole`, () => {
    const text = read(`backup-v${v}.json`);
    const d = JSON.parse(text);
    const notes = {};
    const folders = {};
    const practice = { programs: {}, sessions: {} };
    const res = importFile(notes, text, folders, practice);
    assert.equal(res.count, Object.keys(d.notes).length);
    Object.values(d.notes).forEach((n) => assert.deepEqual(notes[n.id], loaded(n)));
    assert.deepEqual(folders, d.folders || {});
    assert.deepEqual(practice, { programs: d.programs || {}, sessions: d.sessions || {} });
  });

test('A4: the localStorage notebook of 1.x moves to the database, whole', async () => {
  const old = Object.fromEntries(Object.values(NOTES).map((n) => [n.id, n]));
  localStorage.setItem('carnet-portees-v1', JSON.stringify(old));
  const res = await loadAll();
  assert.equal(res.migrated, true);
  Object.values(old).forEach((n) => assert.deepEqual(res.notes[n.id], loaded(n)));
});
