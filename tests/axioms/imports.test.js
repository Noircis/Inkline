// Axioms A14 and A15: reading ABC, MusicXML and ZIP never fails, and keeps the measures of the
// file. A16 (the public-domain tunebook) is in tests/sheets.test.js. See AXIOMS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { forAll, json, NASTY } from './gen.js';
import { parseAbc } from '../../js/abc.js';
import { tuneToBlocks } from '../../js/abc-staff.js';
import { child, parseXml } from '../../js/xml.js';
import { readZip, mxlScore } from '../../js/zip.js';
import { harmonySymbol, musicXmlTune } from '../../js/musicxml.js';
import { sanitizeBlock, sanitizeNotes } from '../../js/sanitize.js';
import { scoreMeasures } from '../../js/score.js';
import { sheetsFromAbc, sheetsFromMusicXml } from '../../js/sheets.js';

const BOOK = readFileSync(join(import.meta.dirname, '../../data/public-domain.abc'), 'utf8');
const TUNES = BOOK.split(/^(?=X:)/m).slice(1);

/** What an import gives must be ready to store: storing it again changes nothing. */
function checkSheets({ sheets }) {
  const stored = json(Object.fromEntries(sheets.map((n) => [n.id, n])));
  assert.deepEqual(json(sanitizeNotes(stored)), stored);
  for (const n of sheets) for (const b of n.blocks) assert.deepEqual(json(sanitizeBlock(json(b))), json(b));
}

/** A text with some places cut, doubled, or replaced by something hostile. */
function damageText(r, s, bits) {
  for (let k = r.int(0, 6); k > 0; k--) {
    const at = r.int(0, s.length);
    const end = at + r.pick([0, 1, 3, 20, 200]);
    s = s.slice(0, at) + (r.chance(0.7) ? r.pick(bits) : '') + s.slice(end);
  }
  return r.chance(0.2) ? s.slice(0, r.int(0, s.length)) : s;
}

const HUGE = ['0', '-1', '99999999999', '1e400', '9'.repeat(400), 'NaN', '0.5'];

// ---------- A14: ABC ----------

const ABC_BITS = [
  ...NASTY,
  ...HUGE,
  ...'ABcdzxZ|:[]()<>-/{}!"&%\n'.split(''),
  ...['(3', '(0', '(5:0', '(3:2:9', '>>', '|:', ':|', '::', '[1', ':|2', '|]', '[CEG]', '"Cm7"', "c''"],
  ...['[V:2]', '\nV:constructor\n', '\nV:__proto__\n', '\nM:4/0\n', '\nM:none\n', '\nL:1/0\n', '\nL:99/1\n'],
  ...['[K:Ebm]', '[M:3/4]', '\nK:F# clef=bass\n', '\nX:2\nK:C\n', 'Z4', 'z/99999999', 'A99999999999'],
  ...['\nM:99999999999/4\n', '\nQ:1/4=' + '9'.repeat(400) + '\n', 'A//////'],
];

test('A14: any ABC text is read without an error, into sheets ready to be stored', () => {
  forAll(
    'A14 damaged',
    (r) =>
      r.chance(0.6)
        ? damageText(r, r.pick(TUNES), ABC_BITS)
        : 'X:1\nK:C\n' + r.list(0, 40, () => r.pick(ABC_BITS)).join(r.pick(['', ' '])),
    (text) => checkSheets(sheetsFromAbc(text, { book: 'Book', untitled: 'Tune' })),
  );
});

/**
 * Random music for the fidelity tests: measures of notes, in sixteenths, the same measure lengths
 * on every staff. A measure may be short (a pickup, a free meter) but not longer than the meter.
 */
function music(r) {
  const [num, den] = r.pick([
    [4, 4],
    [3, 4],
    [2, 4],
    [5, 4],
    [6, 8],
    [12, 8],
    [7, 8],
  ]);
  const cap = (num * 16) / den;
  const lens = r.list(1, 6, () => (r.chance(0.7) ? cap : r.int(1, cap)));
  const voices = r.list(1, 4, () =>
    lens.map((len) => {
      const notes = [];
      for (let left = len; left > 0; left -= notes.at(-1).q)
        notes.push({ q: r.int(1, left), rest: r.chance(0.2), s: r.int(0, 6) });
      return notes;
    }),
  );
  return { num, den, lens, voices };
}

/** Is a reduced score still one of `music`? */
const okMusic = (m) =>
  m.num > 0 &&
  m.den > 0 &&
  m.lens.length > 0 &&
  m.voices.length > 0 &&
  m.voices.every(
    (v) =>
      v.length === m.lens.length &&
      v.every((n, k) => n.reduce((a, x) => a + x.q, 0) === m.lens[k] && n.every((x) => x.s >= 0)),
  );

/** The measures of every block, one after the other, are those of the file, on every staff. */
function checkMeasures(blocks, m) {
  const measures = blocks.flatMap((b) => scoreMeasures(b));
  assert.deepEqual(
    measures.map((x) => x.len * 4),
    m.lens,
  );
  for (const x of measures) for (const p of x.parts) if (p) assert.equal(p.len, x.len, 'a staff is late');
}

const LETTERS = 'CDEFGAB';

test('A14: the measures of an ABC tune keep their durations (pickup, free meter, voices)', () => {
  forAll(
    'A14 measures',
    (r) => ({ ...music(r), free: r.chance(0.3) }),
    (m) => {
      const voice = (v, k) =>
        `V:${k + 1}\n` +
        v.map((ns) => ns.map((n) => (n.rest ? 'z' : LETTERS[n.s]) + n.q).join(' ')).join(' | ') +
        ' |]\n';
      const abc = `X:1\nM:${m.free ? 'none' : `${m.num}/${m.den}`}\nL:1/16\nK:C\n${m.voices.map(voice).join('')}`;
      // Free meter: a measure longer than the meter guessed is drawn as several.
      const { blocks } = tuneToBlocks(parseAbc(abc)[0]);
      if (!m.free) checkMeasures(blocks, m);
      else checkStarts(blocks, m);
    },
    { valid: okMusic },
  );
});

/** Every measure of the file starts a measure of the staff. */
function checkStarts(blocks, m) {
  const starts = new Set();
  let at = 0;
  for (const x of blocks.flatMap((b) => scoreMeasures(b))) starts.add((at += x.len * 4));
  let end = 0;
  for (const len of m.lens) assert.ok(starts.has((end += len)), `no barline at ${end}`);
  assert.equal(at, end);
}

test('A14: a key change in one voice only keeps the voices together', () => {
  const abc = 'X:1\nM:4/4\nL:1/4\nK:C\nV:1\nCDEF|GABc|cdef|]\nV:2 clef=treble\nC4|[K:C clef=bass]C,4|C,4|]\n';
  const { blocks } = tuneToBlocks(parseAbc(abc)[0]);
  assert.deepEqual(
    blocks.map((b) => [b.clef, b.items.length, b.more[0].clef, b.more[0].items.length]),
    [
      ['treble', 4, 'treble', 1],
      ['treble', 8, 'bass', 2],
    ],
  );
});

test('A14: hostile numbers and names, the smallest cases found', () => {
  const read = (music) => {
    const res = sheetsFromAbc('X:1\nK:C\n' + music, { book: '', untitled: 'T' });
    checkSheets(res);
    return res.sheets.flatMap((n) => n.blocks.flatMap((b) => b.items));
  };
  read('V:constructor\nABc');
  assert.equal(read('V:__proto__\nABc').length, 3);
  assert.equal(read('(0abc').length, 3);
  assert.equal(read('(3:0:3abc').length, 3);
  assert.equal(read('M:4/0\nZ|A').length, 2);
  assert.ok(read('A99999999999').length < 100);
  assert.ok(read('A' + '9'.repeat(400)).length < 100);
  // A note of no length passes its chord symbol on.
  assert.deepEqual(
    read('"Cm7"x0 A').map((it) => it.c),
    ['Cm7'],
  );
});

// ---------- A15: MusicXML and ZIP ----------

const el = (name, ...inside) => `<${name}>${inside.join('')}</${name}>`;

/** MusicXML of a random score: every voice a staff of one part, some rests left as gaps. */
function xmlOf(m) {
  const note = (n, staff) =>
    n.rest && n.gap
      ? el('forward', el('duration', n.q))
      : el(
          'note',
          n.rest ? '<rest/>' : el('pitch', el('step', LETTERS[n.s]), el('octave', 4)),
          el('duration', n.q),
          el('voice', staff),
          el('staff', staff),
        );
  const attributes = el(
    'attributes',
    el('divisions', 4),
    el('key', el('fifths', 0)),
    el('time', el('beats', m.num), el('beat-type', m.den)),
    el('staves', m.voices.length),
  );
  const measure = (len, k) =>
    el(
      'measure',
      k ? '' : attributes,
      m.voices
        .map((v, i) => v[k].map((n) => note(n, i + 1)).join(''))
        .join(el('backup', el('duration', len))),
    );
  return `<?xml version="1.0"?><score-partwise>${el('part', ...m.lens.map(measure))}</score-partwise>`;
}

test('A15: the measures of a MusicXML score keep their durations, gaps included', () => {
  forAll(
    'A15 measures',
    (r) => {
      const m = music(r);
      m.voices.forEach((v) => v.forEach((ns) => ns.forEach((n) => r.chance(0.5) && (n.gap = true))));
      // At least one real note on each staff, or the staff is left out.
      m.voices.forEach((v) => (v[0][0].rest = false));
      return m;
    },
    (m) => {
      const { blocks } = tuneToBlocks(musicXmlTune(parseXml(xmlOf(m))));
      assert.equal(1 + (blocks[0].more || []).length, m.voices.length, 'staves');
      checkMeasures(blocks, m);
    },
    { valid: (m) => okMusic(m) && m.voices.every((v) => v[0][0] && !v[0][0].rest) },
  );
});

const XML_BITS = [
  ...NASTY,
  ...HUGE,
  ...['<', '>', '</', '/>', '"', '&', '&#xD800;', '&#99999999;', '&constructor;', '<!--', '<![CDATA[', '<!'],
  ...['<note>', '</note>', '</measure>', '</part>', '<chord/>', '<rest/>', '<grace/>', '<cue/>'],
  ...['<staves>999999999</staves>', '<staff>7</staff>', '<staff>constructor</staff>', '<voice>2</voice>'],
  ...['<harmony><root><root-step>C</root-step></root><kind>constructor</kind></harmony>'],
  ...['<harmony><root><root-step>C</root-step><root-alter>1e9</root-alter></root></harmony>'],
  ...['<attributes><key><fifths>1.5</fifths></key><clef number="2"><sign>F</sign></clef></attributes>'],
  ...['<attributes><time><beats>1e400</beats><beat-type>0</beat-type></time></attributes>'],
  ...['<divisions>1e-300</divisions>', '<forward><duration>1e300</duration></forward>'],
  ...['<note><pitch><step>__proto__</step><octave>1e300</octave></pitch><duration>9e99</duration></note>'],
];

test('A15: any MusicXML text is read without an error, into sheets ready to be stored', () => {
  forAll(
    'A15 damaged',
    (r) => damageText(r, xmlOf(music(r)), XML_BITS),
    (text) => checkSheets(sheetsFromMusicXml(text, { untitled: 'Score' })),
  );
});

test('A15: hostile numbers and names, the smallest cases found', () => {
  const read = (measures) =>
    tuneToBlocks(musicXmlTune(parseXml(`<score-partwise><part>${measures}</part></score-partwise>`))).blocks;
  const C4 = (q, more = '') =>
    `<note>${more}<pitch><step>C</step><octave>4</octave></pitch><duration>${q}</duration></note>`;
  assert.equal(
    read(`<measure><attributes><staves>999999999</staves></attributes>${C4(1)}</measure>`).length,
    1,
  );
  assert.ok(read(`<measure>${C4('9e99')}${C4('1e400')}</measure>`)[0].items.length < 100);
  read(`<measure><note><pitch><octave>1e300</octave></pitch><duration>1</duration></note></measure>`);
  // A chord note after a rest has no note to join.
  const after = read(
    `<measure>${C4(1)}<note><rest/><duration>1</duration></note>${C4(1, '<chord/>').replace('>C<', '>E<')}</measure>`,
  );
  assert.equal(after[0].items[0].x, undefined);
  // The same symbol written many times over one note, then more symbols than sixteenths.
  const harmony = (step) => `<harmony><root><root-step>${step}</root-step></root></harmony>`;
  const chordsOf = (steps, q) =>
    read(`<measure>${steps.map(harmony).join('')}${C4(q)}</measure>`)[0].items.map((it) => it.c);
  assert.deepEqual(chordsOf(['C', 'C', 'C', 'C', 'C', 'C'], 1), ['C']);
  assert.deepEqual(chordsOf(['C', 'D', 'E', 'F', 'G', 'A'], 1), ['C', 'D', 'E', 'F']);
  const symbol = (s) => harmonySymbol(parseXml(`<harmony>${s}</harmony>`));
  assert.equal(symbol('<root><root-step>C</root-step></root><kind>constructor</kind>'), 'C');
  assert.equal(symbol('<root><root-step>C</root-step><root-alter>1e9</root-alter></root>'), 'C##');
  assert.equal(symbol('<root><root-step/></root><kind>minor</kind>'), null);
  assert.equal(parseXml('<a>&constructor;</a>').text, '&constructor;');
  assert.deepEqual(parseXml('<a x="1 > 0" y="2"><b/></a>').attrs, { x: '1 > 0', y: '2' });
});

/** A ZIP archive of some files. */
function zip(files) {
  const parts = [];
  const central = [];
  let at = 0;
  for (const [name, text] of files) {
    const data = deflateRawSync(Buffer.from(text));
    const loc = Buffer.alloc(30);
    loc.writeUInt32LE(0x04034b50, 0);
    loc.writeUInt16LE(name.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt16LE(name.length, 28);
    cen.writeUInt32LE(at, 42);
    parts.push(loc, Buffer.from(name), data);
    central.push(cen, Buffer.from(name));
    at += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}

test('A15: a ZIP archive, whole or corrupt, is read without an error', () => {
  const good = zip([
    ['META-INF/container.xml', '<container/>'],
    ['score.xml', '<score-partwise/>'],
  ]);
  const e = mxlScore(readZip(good), null);
  assert.equal(inflateRawSync(e.data).toString(), '<score-partwise/>');
  forAll(
    'A15 zip',
    (r) => {
      const bytes = [...good].slice(0, r.chance(0.5) ? good.length : r.int(0, good.length));
      for (let k = r.int(1, 8); k > 0 && bytes.length; k--)
        bytes[r.int(0, bytes.length - 1)] = r.pick([0, 1, 255, r.int(0, 255)]);
      return bytes;
    },
    (bytes) => {
      const entries = readZip(Uint8Array.from(bytes));
      if (entries) mxlScore(entries, null);
    },
  );
});

const CORPUS = join(import.meta.dirname, '../corpus/openewld');

test(
  'A15: the OpenEWLD corpus is read whole, with staves that stay together',
  { skip: !existsSync(CORPUS) && 'corpus missing: node scripts/fetch-corpus.mjs' },
  () => {
    const files = readdirSync(CORPUS).filter((f) => f.endsWith('.mxl'));
    assert.ok(files.length >= 500);
    for (const f of files) {
      const entries = readZip(readFileSync(join(CORPUS, f)));
      const inflate = (e) => (e.method ? inflateRawSync(e.data) : Buffer.from(e.data)).toString('utf8');
      const container = parseXml(inflate(entries.find((e) => e.name === 'META-INF/container.xml')));
      const path = child(child(container, 'rootfiles'), 'rootfile').attrs['full-path'];
      const res = sheetsFromMusicXml(inflate(mxlScore(entries, path)), { untitled: f });
      assert.equal(res.sheets.length, 1, f);
      checkSheets(res);
      for (const b of res.sheets[0].blocks)
        scoreMeasures(b).forEach((m, k) => {
          for (const p of m.parts) assert.ok(p && Math.abs(p.len - m.len) < 0.25, `${f}, measure ${k + 1}`);
        });
    }
  },
);
