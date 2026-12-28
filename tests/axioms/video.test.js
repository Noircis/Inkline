// Axioms A37 and A38: the sound taken out of a video is the same and is alone; a crafted file is refused
// in a time and a memory in proportion to its real size. See AXIOMS.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { Rng } from './gen.js';
import { VideoError, isMp4, soundOf } from '../../js/mp4.js';
import { importSound } from '../../js/sounds.js';
import * as storage from '../../js/storage.js';

/** Written in every box that must not be kept. */
const SECRET = 'SECRET48.8566';
const MAX = 100 * 1024 * 1024;

const u32 = (...l) => {
  const b = Buffer.alloc(l.length * 4);
  l.forEach((x, i) => b.writeUInt32BE(x, i * 4));
  return b;
};
const box = (name, ...parts) => {
  const body = Buffer.concat(parts.map((p) => Buffer.from(p)));
  return Buffer.concat([u32(body.length + 8), Buffer.from(name, 'latin1'), body]);
};

/** A video with its layout drawn at random, and what is in it. */
function video(r) {
  const samples = r.list(1, 40, () => Buffer.from(r.list(1, 30, () => r.int(0, 255))));
  const times = samples.map(() => r.pick([1024, 1024, 1024, 960]));
  const chunks = [];
  for (let i = 0; i < samples.length; ) {
    const n = r.int(1, 6);
    chunks.push(samples.slice(i, i + n));
    i += n;
  }
  const secret = () =>
    r.chance(0.5) ? [box(r.pick(['udta', 'meta', 'free', '\xa9xyz']), [...Buffer.from(SECRET)])] : [];
  const esds = box(
    'esds',
    u32(0),
    r.list(20, 30, () => r.int(0, 255)),
  );
  const old = r.chance(0.4);
  const fields = Buffer.concat([u32(0, 1, old ? 0x10000 : 0, 0x12345678, 0x20010, 0), u32(48000 * 65536)]);
  const mp4a = old
    ? box('mp4a', fields, u32(1024, 0, 0, 2), box('wave', box('frma', Buffer.from('mp4a')), esds, u32(8, 0)))
    : box('mp4a', fields, esds, ...secret());
  const wide = r.chance(0.3);
  const stts = [];
  for (const t of times)
    if (stts.at(-1)?.[1] === t) stts.at(-1)[0]++;
    else stts.push([1, t]);
  const stsc = [];
  chunks.forEach((c, i) => stsc.at(-1)?.[1] === c.length || stsc.push([i + 1, c.length, 1]));
  const dates = [0x51ec4e7, 0x51ec4e8];
  const edit = r.chance(0.5) ? [0, 2, 700, 0xffffffff, 65536, 9000, 1024, 65536] : null;
  const head = (n) => Buffer.concat([u32(0, ...dates, 1000, n), Buffer.from(SECRET.padEnd(80, '.'))]);
  const picture = box(
    'trak',
    box('tkhd', u32(3, ...dates, 1), Buffer.from(SECRET.padEnd(68))),
    box('mdia', box('mdhd', head(9000)), box('hdlr', u32(0, 0), Buffer.from('vide' + SECRET))),
  );
  const moov = (places) =>
    box(
      'moov',
      box('mvhd', head(9000)),
      ...(r0 ? [picture] : []),
      box(
        'trak',
        box('tkhd', u32(3, ...dates, 2), Buffer.from(SECRET.padEnd(68))),
        ...(edit ? [box('edts', box('elst', u32(...edit)))] : []),
        ...extra,
        box(
          'mdia',
          box(
            'mdhd',
            u32(
              0,
              ...dates,
              48000,
              times.reduce((a, b) => a + b, 0),
              0x15c70000,
            ),
          ),
          box('hdlr', u32(0, 0), Buffer.from('soun' + SECRET)),
          box(
            'minf',
            box('smhd', u32(0, 0)),
            box(
              'stbl',
              box('stsd', u32(0, 1), mp4a),
              box('stts', u32(0, stts.length, ...stts.flat())),
              box('stsc', u32(0, stsc.length, ...stsc.flat())),
              box('stsz', u32(0, 0, samples.length, ...samples.map((x) => x.length))),
              wide
                ? box('co64', u32(0, places.length, ...places.flatMap((p) => [0, p])))
                : box('stco', u32(0, places.length, ...places)),
              ...more,
            ),
          ),
        ),
      ),
      ...(r0 ? [] : [picture]),
      ...tail,
    );
  const r0 = r.chance(0.5);
  const [extra, more, tail] = [secret(), secret(), secret()];
  const first = r.chance(0.5);
  const kind = box('ftyp', Buffer.from('mp42'), u32(0));
  const size = moov(chunks.map(() => 0)).length;
  let at = kind.length + (first ? size : 0) + 8;
  const data = [];
  const places = chunks.map((c) => {
    const frame = Buffer.from(SECRET.repeat(r.int(0, 3))); // the picture, between the sounds
    data.push(frame, ...c);
    at += frame.length;
    const here = at;
    at += c.reduce((n, x) => n + x.length, 0);
    return here;
  });
  const mdat = box('mdat', ...data);
  const file = Buffer.concat(first ? [kind, moov(places), mdat] : [kind, mdat, moov(places)]);
  return { file, samples, times, esds, edit };
}

/** Reads a file of one track, by the plain meaning of the format: nothing in common with the module. */
function plain(file) {
  const at = {};
  const names = ['stsd', 'stts', 'stsc', 'stsz', 'stco', 'elst', 'esds'];
  for (const n of names) at[n] = file.indexOf(n, 0, 'latin1') + 4;
  const n32 = (p) => file.readUInt32BE(p);
  const rows = (name, w) =>
    Array.from({ length: n32(at[name] + 4) }, (_, i) =>
      Array.from({ length: w }, (_, k) => n32(at[name] + 8 + (i * w + k) * 4)),
    );
  const runs = rows('stsc', 3);
  const samples = [];
  rows('stco', 1).forEach(([place], c) => {
    const run = runs.filter((x) => x[0] <= c + 1).at(-1);
    for (let k = 0; k < run[1] && samples.length < n32(at.stsz + 8); k++) {
      const len = n32(at.stsz + 12 + 4 * samples.length);
      samples.push(file.subarray(place, place + len));
      place += len;
    }
  });
  const times = rows('stts', 2).flatMap(([n, t]) => Array(n).fill(t));
  const edit = at.elst > 3 ? rows('elst', 3).flat() : null;
  const esds = file.subarray(at.esds - 8, at.esds - 8 + n32(at.esds - 8));
  return { samples, times, edit, esds };
}

/** Takes the sound of a file in memory, counting what is read. */
async function take(file, max = MAX) {
  let read = 0;
  const found = await soundOf(
    file.length,
    async (a, b) => {
      assert.ok(a >= 0 && b <= file.length && a <= b, `read ${a} to ${b} of ${file.length}`);
      read += b - a;
      return new Uint8Array(file.subarray(a, b));
    },
    max,
  );
  return found && { ...found, file: Buffer.from(found.file), read };
}

test('A37: the sound of a video is the same, sample by sample, and comes alone', async () => {
  for (let seed = 0; seed < 300; seed++) {
    const v = video(new Rng(seed));
    const got = await take(v.file);
    const out = plain(got.file);
    assert.deepEqual(
      out.samples,
      v.samples.map((x) => x),
      `seed ${seed}: data`,
    );
    assert.deepEqual(out.times, v.times, `seed ${seed}: times`);
    assert.deepEqual(out.esds, v.esds, `seed ${seed}: description`);
    assert.deepEqual(out.edit, v.edit && v.edit.slice(2), `seed ${seed}: start`);
    // Nothing else: no place, no date, no name, no field kept by chance.
    const s = got.file.toString('latin1');
    assert.ok(!s.includes('SECRET') && !s.includes('.856'), `seed ${seed}: secret`);
    for (const mark of [0x51ec4e7, 0x51ec4e8, 0x12345678])
      assert.equal(got.file.indexOf(u32(mark)), -1, `seed ${seed}: ${mark.toString(16)}`);
    // The same video gives the same file; the new file is a sound: it is left as it is.
    assert.deepEqual((await take(v.file)).file, got.file);
    assert.equal(await take(got.file), null);
  }
});

test('A38: a damaged or crafted file gives a sound or a refusal, never more than the file', async () => {
  let refused = 0;
  const start = performance.now();
  for (let seed = 0; seed < 4000; seed++) {
    const r = new Rng(seed);
    let { file } = video(r);
    for (let k = r.int(1, 3); k > 0; k--) {
      const at = r.int(0, file.length - 5);
      const how = r.int(0, 3);
      if (how === 0) file[at] = r.int(0, 255);
      else if (how === 1) file.writeUInt32BE(r.pick([0, 1, 7, 8, 0x7fffffff, 0xffffffff]), at);
      else if (how === 2) file = file.subarray(0, Math.max(8, at));
      else {
        // A number of the tables, where it hurts.
        const p = file.indexOf(
          r.pick(['stsz', 'stsc', 'stts', 'stco', 'co64', 'elst', 'moov', 'trak', 'mp4a']),
          0,
          'latin1',
        );
        const q = p + r.pick([-4, 4, 8, 12, 16]);
        if (p > 0 && q + 4 <= file.length) file.writeUInt32BE(r.pick([0, 1, 9, 0xfffffff0, 0xffffffff]), q);
      }
      if (file.length < 9) break;
    }
    try {
      const got = await take(file);
      if (got) {
        assert.ok(got.bytes <= file.length, `seed ${seed}: ${got.bytes} of ${file.length}`);
        assert.ok(got.file.length <= 2 * file.length + 1000, `seed ${seed}`);
        assert.ok(got.read <= 3 * file.length + 16000, `seed ${seed}: read ${got.read}`);
      }
    } catch (e) {
      assert.ok(e instanceof VideoError, `seed ${seed}: ${e && e.stack}`);
      refused++;
    }
  }
  assert.ok(refused > 500 && refused < 3900, `${refused} refused`);
  assert.ok(performance.now() - start < 20000);
});

test('A38: the traps found while attacking the first version', async () => {
  const { file } = video(new Rng(3));
  const change = (f) => {
    const b = Buffer.from(file);
    f(b, (n) => b.indexOf(n, 0, 'latin1') + 4);
    return take(b);
  };
  const no = (p) => assert.rejects(p, (e) => e instanceof VideoError && e.why === 'video');
  const start = performance.now();
  await no(change((b, at) => b.writeUInt32BE(0xffffffff, at('stsz') + 8)));
  await no(
    // 4 billion samples of one size, in one piece.
    change((b, at) => {
      b.writeUInt32BE(1, at('stsz') + 4);
      b.writeUInt32BE(0xffffffff, at('stsz') + 8);
      b.writeUInt32BE(0xffffffff, at('stsc') + 12);
    }),
  );
  await no(change((b, at) => b.writeUInt32BE(0xffffffff, at('stsc') + 4)));
  // Boxes without end: 8 bytes each, none of them the tables.
  let reads = 0;
  await no(
    soundOf(
      1e9,
      async () => {
        reads++;
        return new Uint8Array(box('free', u32(0, 0)));
      },
      MAX,
    ),
  );
  assert.ok(reads <= 1000, `${reads} reads`);
  // Pieces that all point at the same place: 1.25 MB made 750 MB.
  const all = Array(5000).fill(28);
  const size = 100000;
  const trap = (places, len) =>
    Buffer.concat([
      box('ftyp', Buffer.from('mp42'), u32(0)),
      box('mdat', Buffer.alloc(size)),
      box(
        'moov',
        box('mvhd', u32(0, 0, 0, 1000, 9000), Buffer.alloc(80)),
        box('trak', box('mdia', box('hdlr', u32(0, 0), Buffer.from('vide')))),
        box(
          'trak',
          box(
            'mdia',
            box('mdhd', u32(0, 0, 0, 48000, 9000, 0)),
            box('hdlr', u32(0, 0), Buffer.from('soun')),
            box(
              'minf',
              box(
                'stbl',
                box('stsd', u32(0, 1), box('mp4a', u32(0, 1, 0, 0, 0x20010, 0, 0), box('esds', u32(0)))),
                box('stts', u32(0, 1, places.length, 1024)),
                box('stsc', u32(0, 1, 1, 1, 1)),
                box('stsz', u32(0, 0, places.length, ...places.map(() => len))),
                box('stco', u32(0, places.length, ...places)),
              ),
            ),
          ),
        ),
      ),
    ]);
  await no(take(trap(all, size - 100)));
  assert.equal(
    (
      await take(
        trap(
          all.map((_, i) => 28 + i * 10),
          10,
        ),
      )
    ).bytes,
    50000,
  ); // the same, honest
  // Too large a sound is told by its size, and not read.
  const big = await take(trap([28, 50028], 50000), 60000);
  assert.deepEqual([big.bytes > 60000, big.file.length], [true, 0]);
  assert.ok(performance.now() - start < 3000);
});

test('A38: of a video, only the sound is stored; a refusal leaves nothing; a sound file is untouched', async () => {
  globalThis.indexedDB = new IDBFactory();
  await storage.loadAll();
  const estimate = async () => ({ quota: 1e10, usage: 0 });
  Object.defineProperty(globalThis, 'navigator', { value: { storage: { estimate } }, configurable: true });
  const why = (name) => (e) => e.why === name;
  const probe = async () => 1000;
  const { file } = video(new Rng(8));
  const src = await importSound(new File([file], 'cours.mp4', { type: 'video/mp4' }), probe);
  const kept = (await storage.loadSound(src.file)).blob;
  assert.equal(kept.type, 'audio/mp4');
  assert.equal(src.name, 'cours.mp4');
  assert.equal(src.size, kept.size);
  assert.deepEqual(Buffer.from(await kept.arrayBuffer()), (await take(file)).file);
  // Chosen again, under another name and kind: recognized.
  assert.equal((await importSound(new File([file], 'copie.mov'), probe)).file, src.file);

  const mute = Buffer.from(file);
  mute.write('text', mute.indexOf('soun', 0, 'latin1'), 'latin1');
  await assert.rejects(importSound(new File([mute], 'a.mp4'), probe), why('mute'));
  const webm = new File([Buffer.from('1a45dfa3aaaaaaaaaaaa', 'hex')], 'a.webm', { type: 'video/webm' });
  await assert.rejects(importSound(webm, probe), why('video'));
  await assert.rejects(importSound(new File([file.subarray(0, 60)], 'a.mp4'), probe), why('video'));
  assert.equal((await storage.listSounds()).length, 1);

  // An M4A goes through untouched, even with tables that are not understood.
  for (const bytes of [Buffer.from((await take(file)).file), box('ftyp', Buffer.from('M4A ??'))]) {
    const s = await importSound(new File([bytes], 'a.m4a', { type: 'audio/x-m4a' }), probe);
    assert.deepEqual(Buffer.from(await (await storage.loadSound(s.file)).blob.arrayBuffer()), bytes);
  }
  assert.ok(isMp4(file) && !isMp4(Buffer.from('ID3aaaaaaa')) && !isMp4(Buffer.from('ftyp')));
});
