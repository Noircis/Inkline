/**
 * @module mp4
 * @description
 * **The sound of a video** (2.52): takes the AAC track out of an MP4 or a MOV and writes an M4A file
 * that holds it alone. Nothing is converted: the data are the same, in the same order, at the same times.
 *
 * Such a file is a tree of boxes: 4 bytes of size, 4 of name, then the content. `moov` holds the tables
 * (which pieces of sound, how long, where in the file), `mdat` the data themselves.
 *
 * - The file is read by parts of a few megabytes: a video of 1 GB is never loaded whole.
 * - Everything around the data is **written anew** from the few numbers needed. The place, the dates, the
 *   model of the phone, the picture and the titles have no way in.
 * - The numbers of the file are claims, never trusted: each one is compared with the real size of what
 *   holds it before it is used, and the sound cannot be larger than the file.
 */

/** Largest tables read (bytes): those of a video of several hours take a few megabytes. */
const TABLES_MAX = 32 * 1024 * 1024;

/** Boxes seen at the top of a file before giving up: a normal video has fewer than ten. */
const TOP_MAX = 1000;

/** Most bytes read at once. */
const PART = 8 * 1024 * 1024;

/** Picture read for nothing between two pieces of sound, rather than reading twice (bytes): a read costs
 * much more than its length. */
const GAP = 256 * 1024;

/** First box of the files of this family. */
const FIRST = ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'];

/** Largest number of 4 bytes. */
const U32 = 0xffffffff;

/** Why no sound was taken out: `mute` (no sound at all) or `video` (a kind that is not read). */
export class VideoError extends Error {
  /** @param {'mute'|'video'} why */
  constructor(why) {
    super(why);
    this.why = why;
  }
}

/** Stops on a file that is damaged, crafted, or of a kind that is not read. */
const need = (ok) => {
  if (!ok) throw new VideoError('video');
};

/** @param {Uint8Array} b */
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Four letters at a place. */
const letters = (b, at) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);

/** Number of 8 bytes. */
const big = (v, at) => Number(v.getBigUint64(at));

/**
 * Boxes inside another one, in order.
 * @param {Uint8Array} b
 * @param {number} at Where they start.
 * @returns {Generator<{name: string, box: Uint8Array}>} `box` holds its own 8 bytes of head.
 */
function* inside(b, at) {
  const v = view(b);
  while (at + 8 <= b.length) {
    const size = v.getUint32(at);
    need(size >= 8 && at + size <= b.length);
    yield { name: letters(b, at + 4), box: b.subarray(at, at + size) };
    at += size;
  }
}

/**
 * First box of that name.
 * @param {?Uint8Array} b
 * @param {string} name
 * @param {number} [at]
 * @returns {?Uint8Array}
 */
function child(b, name, at = 8) {
  if (b) for (const x of inside(b, at)) if (x.name === name) return x.box;
  return null;
}

/**
 * Rows of a table: a count, then that many rows of the same size.
 * @param {?Uint8Array} b
 * @param {number} row Size of a row.
 * @param {number} [at] Where the count is.
 * @returns {{n: number, rows: Uint8Array}}
 */
function table(b, row, at = 12) {
  need(b && b.length >= at + 4);
  const n = view(b).getUint32(at);
  need(n * row <= b.length - at - 4);
  return { n, rows: b.subarray(at + 4, at + 4 + n * row) };
}

/**
 * Time scale and length of a head (`mvhd`, `mdhd`), whose version 1 has numbers of 8 bytes.
 * @param {?Uint8Array} b
 * @returns {{scale: number, dur: number}}
 */
function clock(b) {
  need(b && b.length >= 32);
  const v = view(b);
  if (b[8] !== 1) return { scale: v.getUint32(20), dur: v.getUint32(24) };
  need(b.length >= 40);
  return { scale: v.getUint32(28), dur: big(v, 32) };
}

// ---------- Writing ----------

/** Numbers of 4 bytes. */
function u32(...list) {
  const b = new Uint8Array(list.length * 4);
  const v = view(b);
  list.forEach((x, i) => v.setUint32(i * 4, Math.min(x, U32)));
  return b;
}

/** Text of a box. */
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));

/** Puts pieces end to end. */
function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** A box. */
const box = (name, ...parts) => {
  const body = join(parts);
  return join([u32(body.length + 8), ascii(name), body]);
};

/** The picture is not turned nor resized: written in every head. */
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** Kind of the file: an M4A. */
const KIND = box('ftyp', ascii('M4A '), u32(0), ascii('M4A mp42isom'));

// ---------- Reading ----------

/**
 * Description of the sound, written anew. The old MOV form has more numbers, and puts what the player
 * needs (`esds`) one box deeper.
 * @param {Uint8Array} stsd
 * @returns {?Uint8Array} `null` if it is not AAC.
 */
function description(stsd) {
  const entry = child(stsd, 'mp4a', 16);
  if (!entry) return null;
  need(entry.length >= 36);
  const v = view(entry);
  const version = v.getUint16(16);
  need(version <= 2);
  const at = 36 + [0, 16, 36][version];
  need(entry.length >= at);
  const esds = child(entry, 'esds', at) || child(child(entry, 'wave', at), 'esds');
  need(esds);
  const channels = version === 2 ? v.getUint32(48) : v.getUint16(24);
  const rate = version === 2 ? v.getFloat64(40) : v.getUint16(32);
  need(channels >= 1 && channels <= 8);
  // The true rate is in `esds`; this field cannot hold more than 65535.
  const shown = rate >= 1 && rate <= 65535 ? Math.floor(rate) : 0;
  const mp4a = box('mp4a', u32(0, 1, 0, 0, channels * 65536 + 16, 0), u32(shown * 65536), esds);
  return box('stsd', u32(0, 1), mp4a);
}

/**
 * Where the data of the track are in the file.
 * @param {Uint8Array} stbl
 * @param {number} size Size of the file.
 * @param {number} max Largest sound.
 * @returns {{ranges: Array.<Array.<number>>, pieceAt: Uint8Array, bytes: number}} Ranges `[from, to]`, and
 *   the start of each piece once they are end to end.
 */
function pieces(stbl, size, max) {
  const wide = child(stbl, 'co64');
  const places = wide ? table(wide, 8) : table(child(stbl, 'stco'), 4);
  const place = view(places.rows);
  const runs = table(child(stbl, 'stsc'), 12);
  const run = view(runs.rows);
  const stsz = child(stbl, 'stsz');
  need(stsz && stsz.length >= 20);
  const same = view(stsz).getUint32(12);
  const samples = same ? view(stsz).getUint32(16) : table(stsz, 4, 16).n;
  const sizes = view(stsz);
  need(places.n && runs.n && samples && run.getUint32(0) === 1);
  need(samples * (same || 1) <= size); // before counting: a claim of 4 billion stops here

  /** @type {Array.<Array.<number>>} */
  const ranges = [];
  const pieceAt = new Uint8Array(places.n * 4);
  const start = view(pieceAt);
  let bytes = 0;
  let done = 0;
  for (let c = 0, r = 0; c < places.n; c++) {
    if (r + 1 < runs.n && run.getUint32((r + 1) * 12) <= c + 1) r++;
    const upTo = Math.min(samples, done + run.getUint32(r * 12 + 4));
    let len = 0;
    if (same) len = (upTo - done) * same;
    else for (let i = done; i < upTo; i++) len += sizes.getUint32(20 + i * 4);
    done = upTo;
    const from = wide ? big(place, c * 8) : place.getUint32(c * 4);
    need(from + len <= size);
    // In order and apart: pieces that all point at the same place would make gigabytes of sound.
    const last = ranges[ranges.length - 1];
    need(!len || !last || from >= last[1]);
    start.setUint32(c * 4, bytes);
    bytes += len;
    if (last && last[1] === from) last[1] += len;
    else if (len) ranges.push([from, from + len]);
    if (bytes > max) break; // too large: said by the caller, nothing more to read
  }
  need(bytes > max || done === samples);
  return { ranges, pieceAt, bytes };
}

/**
 * Copies the pieces, end to end.
 * @param {Array.<Array.<number>>} ranges In order.
 * @param {function(number, number): Promise<Uint8Array>} read
 * @param {Uint8Array} out
 * @param {number} at Where they go.
 */
async function gather(ranges, read, out, at) {
  for (let i = 0; i < ranges.length; ) {
    const from = ranges[i][0];
    let j = i + 1;
    while (j < ranges.length && ranges[j][0] - ranges[j - 1][1] < GAP && ranges[j][1] - from <= PART) j++;
    const part = await read(from, ranges[j - 1][1]);
    need(part.length === ranges[j - 1][1] - from);
    for (; i < j; i++) {
      out.set(part.subarray(ranges[i][0] - from, ranges[i][1] - from), at);
      at += ranges[i][1] - ranges[i][0];
    }
  }
}

/**
 * Reads the tables of the file.
 * @param {number} size
 * @param {function(number, number): Promise<Uint8Array>} read
 * @returns {Promise<{moov: Uint8Array, brand: string}>}
 */
async function tables(size, read) {
  let brand = '';
  for (let at = 0, k = 0; at + 8 <= size && k < TOP_MAX; k++) {
    const head = await read(at, Math.min(size, at + 16));
    const name = letters(head, 4);
    let len = view(head).getUint32(0);
    if (len === 1) {
      need(head.length === 16);
      len = big(view(head), 8);
    } else if (!len) len = size - at; // up to the end of the file
    need(len >= 8 && at + len <= size);
    if (name === 'ftyp' && head.length >= 12) brand = letters(head, 8);
    if (name === 'moov') {
      need(len <= TABLES_MAX);
      return { moov: await read(at, at + len), brand };
    }
    at += len;
  }
  throw new VideoError('video');
}

/**
 * Is it a file of this family?
 * @param {Uint8Array} head Its first 8 bytes.
 * @returns {boolean}
 */
export const isMp4 = (head) => head.length >= 8 && FIRST.includes(letters(head, 4));

/**
 * Finds the sound of a video.
 * @param {number} size Size of the file.
 * @param {function(number, number): Promise<Uint8Array>} read Bytes of the file, from, to.
 * @param {number} max Largest sound looked for (bytes).
 * @returns {Promise<?{bytes: number, file: Uint8Array}>} Size of the sound, and the new file: empty if the
 *   sound is larger than `max`. `null`: there is no picture, it is already a sound file.
 * @throws {VideoError}
 */
export async function soundOf(size, read, max) {
  const { moov, brand } = await tables(size, read);
  let picture = false;
  let heard = false;
  let found = null;
  for (const { name, box: trak } of inside(moov, 8)) {
    if (name !== 'trak') continue;
    const mdia = child(trak, 'mdia');
    const hdlr = child(mdia, 'hdlr');
    const kind = hdlr && hdlr.length >= 20 ? letters(hdlr, 16) : '';
    if (kind === 'vide') picture = true;
    if (kind !== 'soun') continue;
    heard = true;
    const stbl = child(child(mdia, 'minf'), 'stbl');
    const stsd = child(stbl, 'stsd');
    const kept = !found && stsd && description(stsd);
    if (kept) found = { trak, mdia, stbl, stsd: kept };
  }
  if (!picture || brand === 'M4A ') return null; // an M4A may have its cover as a picture
  if (!heard) throw new VideoError('mute');
  need(found);

  const { trak, mdia, stbl, stsd } = found;
  const { ranges, pieceAt, bytes } = pieces(stbl, size, max);
  if (bytes > max) return { bytes, file: new Uint8Array(0) };
  const movie = clock(child(moov, 'mvhd'));
  const media = clock(child(mdia, 'mdhd'));
  need(movie.scale && media.scale);
  const dur = Math.round((media.dur / media.scale) * movie.scale);

  const times = table(child(stbl, 'stts'), 8);
  const runs = table(child(stbl, 'stsc'), 12);
  const group = Uint8Array.from(runs.rows);
  for (let i = 0; i < runs.n; i++) view(group).setUint32(i * 12 + 8, 1); // the only description left
  const stsz = child(stbl, 'stsz');
  const same = view(stsz).getUint32(12);
  const sizes = same ? u32(0, same, view(stsz).getUint32(16)) : join([u32(0), sizesOf(stsz)]);

  const build = (/** @type {number} */ base) => {
    const at = Uint8Array.from(pieceAt);
    const v = view(at);
    for (let i = 0; i < at.length; i += 4) v.setUint32(i, v.getUint32(i) + base);
    const list = box(
      'stbl',
      stsd,
      box('stts', u32(0, times.n), times.rows),
      box('stsc', u32(0, runs.n), group),
      box('stsz', sizes),
      box('stco', u32(0, at.length / 4), at),
    );
    const link = box('dinf', box('dref', u32(0, 1), box('url ', u32(1))));
    return box(
      'moov',
      box('mvhd', u32(0, 0, 0, movie.scale, dur, 0x10000, 0x1000000, 0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, 2)),
      box(
        'trak',
        box('tkhd', u32(3, 0, 0, 1, 0, dur, 0, 0, 0, 0x1000000), MATRIX, u32(0, 0)),
        edits(trak),
        box(
          'mdia',
          box('mdhd', u32(0, 0, 0, media.scale, media.dur, 0x55c40000)), // language: not said
          box('hdlr', u32(0, 0), ascii('soun'), u32(0, 0, 0), new Uint8Array(1)),
          box('minf', box('smhd', u32(0, 0)), link, list),
        ),
      ),
    );
  };
  const tablesSize = build(0).length;
  const head = join([KIND, build(KIND.length + tablesSize + 8), u32(bytes + 8), ascii('mdat')]);
  const file = new Uint8Array(head.length + bytes);
  file.set(head);
  await gather(ranges, read, file, head.length);
  return { bytes, file };
}

/** Sizes of the samples, with their count. */
function sizesOf(stsz) {
  const { n, rows } = table(stsz, 4, 16);
  return join([u32(0, n), rows]);
}

/**
 * Where the sound starts in the video, and what is skipped of it: without it, the sound would be late by
 * the silence that the encoder puts first.
 * @param {Uint8Array} trak
 * @returns {Uint8Array} Empty if there is none.
 */
function edits(trak) {
  const elst = child(child(trak, 'edts'), 'elst');
  if (!elst) return new Uint8Array(0);
  need(elst.length >= 16);
  const long = elst[8] === 1;
  const { n, rows } = table(elst, long ? 20 : 12);
  const kept = Uint8Array.from(rows);
  const v = view(kept);
  for (let i = long ? 16 : 8; i < kept.length; i += long ? 20 : 12) v.setUint32(i, 0x10000); // normal speed
  return box('edts', box('elst', u32(long ? 0x1000000 : 0, n), kept));
}
