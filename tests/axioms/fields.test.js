// Axiom A36: every field of text is bounded, and any text is read in a time in proportion to its length.
// Axiom A35, for the search: only checked results, and a key that goes nowhere else. See AXIOMS.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { forAll, anyJson, NASTY } from './gen.js';
import { chordHtml, chordOk, chordTones } from '../../js/chords.js';
import { gridTokens } from '../../js/grid.js';
import { parseIRealAll, parseIRealMusic } from '../../js/ireal.js';
import { readKey, readMeter, readTempo } from '../../js/abc.js';
import { sheetsFromAbc, sheetsFromMusicXml } from '../../js/sheets.js';
import { matchNote } from '../../js/search.js';
import { parseYoutube } from '../../js/transcription.js';
import { slug } from '../../js/export.js';
import { cleanKey, readFailure, readResults, searchUrl } from '../../js/youtube.js';
import { backupJson, setMeta } from '../../js/storage.js';

const ROOT = new URL('../../', import.meta.url);
const files = readdirSync(new URL('js/', ROOT), { recursive: true })
  .map((f) => 'js/' + String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.js'));

test('A36: every field of text has a limit', () => {
  const missing = [];
  let seen = 0;
  for (const f of ['index.html', ...files]) {
    const code = readFileSync(new URL(f, ROOT), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // `=>` inside a template is not the end of the tag.
    for (const [tag] of code.matchAll(/<(?:input|textarea)\s(?:=>|[^>])*>/g)) {
      const type = /\btype="(\w+)"/.exec(tag)?.[1] || 'text';
      if (/^(file|checkbox|radio|range|number)$/.test(type)) continue;
      seen++;
      if (!/\bmaxlength="/.test(tag)) missing.push(`${f}: ${tag.slice(0, 80)}`);
    }
  }
  assert.ok(seen > 25, `${seen} fields`);
  assert.deepEqual(missing, []);
});

test('A36: no text freezes a reader: ten times longer, no worse than in proportion', () => {
  const names = { book: 'b', untitled: 'u' };
  const readers = {
    chordOk,
    chordHtml,
    chordTones,
    gridTokens,
    readKey,
    readMeter,
    tempo: (s) => readTempo(s, 1),
    ireal: (s) => parseIRealAll('irealb://' + s),
    irealMusic: parseIRealMusic,
    abc: (s) => sheetsFromAbc('X:1\nT:a\nK:C\n' + s, names),
    abcHead: (s) => sheetsFromAbc(`X:1\nT:${s}\nQ:${s}\nK:${s}\nC|`, names),
    xml: (s) => sheetsFromMusicXml('<score-partwise>' + s, names),
    search: (s) => matchNote({ title: 'a', blocks: [] }, s),
    link: parseYoutube,
    slug,
  };
  const bits = [
    'a',
    ' ',
    '(',
    '(3',
    '<',
    '<!--',
    '<a b="',
    '[',
    '{',
    '|',
    '"',
    '1',
    '1/',
    'C7',
    '&',
    '%',
    '\\',
  ];
  for (const [name, read] of Object.entries(readers))
    for (const bit of bits) {
      const start = performance.now();
      read(bit.repeat(100000 / bit.length));
      const took = performance.now() - start;
      // In proportion: a fraction of a second. The faults found in 2.51 took more than 7 s here.
      assert.ok(took < 3000, `${name} ${JSON.stringify(bit)}: ${Math.round(took)} ms`);
    }
});

test('A35: any answer of the search is read without an error, into videos that can be opened', () => {
  const check = (text) => {
    for (const v of readResults(text)) {
      assert.match(v.vid, /^[\w-]{11}$/);
      assert.ok(v.title.length <= 200 && v.channel.length <= 200);
    }
  };
  forAll('A35 results', (r) => JSON.stringify({ items: r.list(0, 5, () => anyJson(r)) }), check);
  forAll(
    'A35 fields',
    (r) =>
      JSON.stringify({
        items: [
          {
            id: { videoId: r.pick([...NASTY, 'dQw4w9WgXcQ']) },
            snippet: { title: r.pick(NASTY), channelTitle: 5 },
          },
        ],
      }),
    check,
  );
  ['', 'null', '[]', '{"items":{}}', '<html>'].forEach((x) => assert.deepEqual(readResults(x), []));
  const one = {
    id: { videoId: 'dQw4w9WgXcQ' },
    snippet: { title: 'L&#39;&amp;lt;b&gt;', channelTitle: 'A' },
  };
  assert.deepEqual(readResults(JSON.stringify({ items: [one, one] })), [
    { vid: 'dQw4w9WgXcQ', title: "L'&lt;b>", channel: 'A' }, // decoded once, never twice
  ]);
});

test('A35: the key is neither in the address of a search nor in a backup', () => {
  const key = 'AIzaSy' + 'x'.repeat(33);
  assert.equal(cleanKey(` ${key}\n`), key);
  for (const bad of [null, '', 'short', key + '\nX-Other: 1', key + ' a', '<b>' + key, 'x'.repeat(500)])
    assert.equal(cleanKey(bad), '');
  const url = new URL(searchUrl('a&key=1#x\nblues', 'fr'));
  assert.equal(url.origin + url.pathname, 'https://www.googleapis.com/youtube/v3/search');
  assert.equal(url.searchParams.get('q'), 'a&key=1#x blues');
  assert.equal(url.searchParams.has('key'), false);
  const kept = new Map();
  globalThis.localStorage = /** @type {*} */ ({
    getItem: (k) => kept.get(k) ?? null,
    setItem: (k, v) => kept.set(k, v),
  });
  setMeta({ ytKey: key });
  assert.ok([...kept.values()].join().includes(key));
  assert.ok(!backupJson({}).includes(key));
  delete globalThis.localStorage;
});

test('a refused search says why', () => {
  assert.equal(readFailure(403, '{"reason":"quotaExceeded"}'), 'quota');
  assert.equal(readFailure(400, '{"reason":"API_KEY_INVALID"}'), 'key');
  assert.equal(readFailure(403, '{"reason":"API_KEY_HTTP_REFERRER_BLOCKED"}'), 'key');
  assert.equal(readFailure(500, ''), 'failed');
});
