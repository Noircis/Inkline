// Axioms A32 to A34: the sound files of a transcription: stored whole or not at all, kept while a note needs
// them, never in a file that leaves the device. See AXIOMS.md.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { Rng, MemoryStorage, note, transcription, byId } from './gen.js';
import * as storage from '../../js/storage.js';
import { importSound, fingerprint, SOUND_MAX } from '../../js/sounds.js';

const HOUR = 3600000;
let quota = null;
const give = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true });

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.localStorage = new MemoryStorage();
  quota = { quota: 1e10, usage: 0 };
  give({ storage: { estimate: async () => quota } });
  await storage.loadAll();
});

/** Random bytes as a file chosen by the user. */
const file = (r, name = 'solo.mp3', max = 5000) =>
  new File([Uint8Array.from(r.list(1, max, () => r.int(0, 255)))], name, { type: 'audio/mpeg' });
const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());
const readable = async () => 90000;

test('A33: a stored sound comes back the same, byte for byte, and only once', async () => {
  for (let seed = 0; seed < 40; seed++) {
    const f = file(new Rng(seed));
    const src = await importSound(f, readable);
    assert.deepEqual(src, { kind: 'audio', file: src.file, name: 'solo.mp3', size: f.size, dur: 90000 });
    assert.match(src.file, /^[0-9a-f]{32}$/);
    const back = await storage.loadSound(src.file);
    assert.deepEqual(await bytes(back.blob), await bytes(f));
    assert.equal(await fingerprint(await back.blob.arrayBuffer()), src.file);
    const again = await importSound(new File([f], 'copy.mp3'), readable);
    assert.equal(again.file, src.file);
    assert.equal((await storage.listSounds()).length, seed + 1);
  }
});

test('A33: a refused file says why and leaves nothing', async () => {
  const r = new Rng(1);
  const why = (name) => (e) => e.why === name;
  await assert.rejects(
    importSound({ size: SOUND_MAX + 1, type: '', slice: () => new Blob() }, readable),
    why('size'),
  );
  await assert.rejects(
    importSound(file(r), async () => 0),
    why('format'),
  );
  quota = { quota: 1000, usage: 999 };
  await assert.rejects(importSound(file(r), readable), why('room'));
  quota = { quota: 1e10, usage: 0 };
  // The disk refuses in the middle of the write.
  const full = Object.assign(file(r), {
    arrayBuffer: async () => {
      throw new DOMException('full', 'QuotaExceededError');
    },
  });
  await assert.rejects(importSound(full, readable), why('room'));
  assert.deepEqual(await storage.listSounds(), []);
  // No IndexedDB: no room for sounds.
  delete globalThis.indexedDB;
  await storage.loadAll();
  await assert.rejects(importSound(file(r), readable), why('store'));
});

test('A32: a sound stays while a note uses it, and a new one is never deleted', async () => {
  for (let seed = 0; seed < 30; seed++) {
    const r = new Rng(seed);
    globalThis.indexedDB = new IDBFactory();
    await storage.loadAll();
    const now = 1e12;
    const all = r.list(1, 6, (i) => ({
      id: `f${i}`,
      name: 'x',
      size: 1,
      added: now - (r.chance(0.7) ? 2 * HOUR : 1000),
      blob: new Blob(['x']),
    }));
    for (const s of all) await storage.saveSound(s);
    const notes = byId(
      r.list(0, 3, () => {
        const b = transcription(r);
        b.src = { kind: 'audio', file: r.pick(all).id };
        return { ...note(r), blocks: [b] };
      }),
    );
    const used = new Set(Object.values(notes).map((n) => n.blocks[0].src.file));
    await storage.purgeSounds(notes, now);
    const left = (await storage.listSounds()).map((s) => s.id);
    assert.deepEqual(
      left,
      all.filter((s) => used.has(s.id) || now - s.added < HOUR).map((s) => s.id),
      `seed ${seed}`,
    );
  }
});

test('A34: the sound is in no backup and no shared note', async () => {
  const secret = 'BYTES-OF-THE-RECORDING';
  const src = await importSound(new File([secret], 'solo.mp3'), readable);
  const n = { id: 'n', title: '', created: 1, updated: 1 };
  n.blocks = [{ id: 'b', type: 'transcription', src, regions: [] }];
  for (const out of [storage.backupJson({ n }), storage.noteFileJson(n)]) {
    assert.ok(out.includes(src.file) && !out.includes(secret) && !out.includes(btoa(secret).slice(0, 20)));
    const back = {};
    storage.importFile(back, out);
    assert.deepEqual(Object.values(back)[0].blocks[0].src, src);
  }
});
