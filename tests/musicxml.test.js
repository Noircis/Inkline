// Tests for MusicXML import (2.40).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { parseXml, child, children, childText } from '../js/xml.js';
import { readZip, mxlScore } from '../js/zip.js';
import { musicXmlTune, harmonySymbol, splitForChords } from '../js/musicxml.js';
import { tuneToBlocks } from '../js/abc-staff.js';
import { scoreMeasures, scorePlayOrder } from '../js/score.js';
import { resolveMidis } from '../js/pitch.js';
import { sheetsFromMusicXml } from '../js/sheets.js';

test('xml: elements, attributes, text, entities, CDATA, comments, doctype', () => {
  const root = parseXml(`<?xml version="1.0"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "x.dtd">
<!-- a comment -->
<a x="1" y='two &amp; three'><b>Tom &amp; Jerry &#233;&#x41;</b><c/><b><![CDATA[<raw>]]></b></a>`);
  assert.equal(root.name, 'a');
  assert.deepEqual(root.attrs, { x: '1', y: 'two & three' });
  assert.equal(childText(root, 'b'), 'Tom & Jerry éA');
  assert.equal(children(root, 'b')[1].text, '<raw>');
  assert.ok(child(root, 'c'));
  assert.equal(child(root, 'd'), null);
  assert.equal(parseXml('not xml'), null);
});

/** A MusicXML document around some measures. */
const score = (parts, extra = '') => `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work><work-title>Test Tune</work-title></work>
  <identification><creator type="composer">Jelly Roll Morton</creator><creator type="lyricist">X</creator></identification>
  ${extra}
  ${parts.map((p, k) => `<part id="P${k + 1}">${p}</part>`).join('')}
</score-partwise>`;

test('a lead sheet: key, meter, tempo, chord symbols, ties, triplets, repeats and endings', () => {
  const xml = score([
    `<measure number="1">
      <attributes><divisions>6</divisions><key><fifths>-1</fifths><mode>minor</mode></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      <direction><direction-type><words>Medium Swing</words></direction-type><sound tempo="132"/></direction>
      <barline location="left"><repeat direction="forward"/></barline>
      <harmony><root><root-step>D</root-step></root><kind>minor-seventh</kind></harmony>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>12</duration><tie type="start"/><type>half</type></note>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>6</duration><tie type="stop"/><type>quarter</type></note>
      <harmony><root><root-step>G</root-step></root><kind>dominant</kind><degree><degree-value>9</degree-value><degree-alter>-1</degree-alter><degree-type>add</degree-type></degree></harmony>
      <note><pitch><step>C</step><alter>1</alter><octave>5</octave></pitch><duration>2</duration><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><accidental>sharp</accidental><type>eighth</type></note>
      <note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>2</duration><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><type>eighth</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><type>eighth</type></note>
    </measure>
    <measure number="2">
      <barline location="left"><ending number="1" type="start"/></barline>
      <harmony><root><root-step>C</root-step></root><kind>major</kind><bass><bass-step>E</bass-step></bass></harmony>
      <note><rest/><duration>24</duration><type>whole</type></note>
      <barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>
    </measure>
    <measure number="3">
      <barline location="left"><ending number="2" type="start"/></barline>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>24</duration><type>whole</type></note>
      <barline location="right"><bar-style>light-heavy</bar-style></barline>
    </measure>`,
  ]);
  const tune = musicXmlTune(parseXml(xml));
  assert.equal(tune.title, 'Test Tune');
  assert.equal(tune.composer, 'Jelly Roll Morton');
  assert.equal(tune.key, 'Dm');
  assert.equal(tune.tempo, 132);
  assert.equal(tune.swing, true);
  const [b] = tuneToBlocks(tune).blocks;
  assert.equal(b.ks, -1);
  assert.equal(b.time, '4/4');
  assert.deepEqual(
    b.items.map((it) => [it.d, it.c || '', !!it.tie, it.tup || 0, it.rs || false, it.end || 0, it.bar || '']),
    [
      ['h', 'Dm7', true, 0, true, 0, ''],
      ['q', '', false, 0, false, 0, ''],
      ['8', 'G7b9', false, 3, false, 0, ''],
      ['8', '', false, 3, false, 0, ''],
      ['8', '', false, 3, false, 0, ''],
      ['w', 'C/E', false, 0, false, 1, 'rep'],
      ['w', '', false, 0, false, 2, 'final'],
    ],
  );
  assert.deepEqual(resolveMidis(b).slice(0, 5), [74, 74, 73, 70, 69]);
  assert.deepEqual(scorePlayOrder(scoreMeasures(b)), [0, 1, 0, 2]);
});

test('parts and staves: piano staves with two voices, a transposing part, chords', () => {
  const piano = `<measure number="1">
      <attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign></clef><clef number="2"><sign>F</sign></clef></attributes>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>3</duration><voice>1</voice><staff>1</staff></note>
      <note><chord/><pitch><step>C</step><octave>5</octave></pitch><duration>3</duration><voice>1</voice><staff>1</staff></note>
      <backup><duration>3</duration></backup>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>3</duration><voice>2</voice><staff>1</staff></note>
      <backup><duration>3</duration></backup>
      <note><pitch><step>C</step><octave>3</octave></pitch><duration>3</duration><voice>5</voice><staff>2</staff></note>
    </measure>`;
  const tenor = `<measure number="1">
      <attributes><divisions>1</divisions><key><fifths>2</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time><clef><sign>G</sign></clef><transpose><diatonic>-1</diatonic><chromatic>-2</chromatic><octave-change>-1</octave-change></transpose></attributes>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>3</duration></note>
    </measure>`;
  const tune = musicXmlTune(parseXml(score([piano, tenor])));
  assert.equal(tune.voices.length, 3);
  assert.equal(tune.ignored.overlay, 1);
  const [b] = tuneToBlocks(tune).blocks;
  assert.equal(b.time, '3/4');
  assert.equal(b.clef, 'treble');
  assert.deepEqual([b.items[0].s, b.items[0].x.map((h) => h.s)], [5, [7]]);
  assert.equal(b.more[0].clef, 'bass');
  assert.equal(b.more[1].tr, 'Bb8');
  assert.equal(b.more[1].ks, 2);
});

test('chord symbols: kinds, degrees, no chord; split of a note under several chords', () => {
  const h = (inner) => harmonySymbol(parseXml(`<harmony>${inner}</harmony>`));
  assert.equal(
    h('<root><root-step>B</root-step><root-alter>-1</root-alter></root><kind>major-seventh</kind>'),
    'Bbmaj7',
  );
  assert.equal(
    h('<root><root-step>F</root-step><root-alter>1</root-alter></root><kind>half-diminished</kind>'),
    'F#m7b5',
  );
  assert.equal(
    h(
      '<root><root-step>B</root-step></root><kind>suspended-fourth</kind><degree><degree-value>7</degree-value><degree-alter>0</degree-alter><degree-type>add</degree-type></degree>',
    ),
    'B7sus4',
  );
  assert.equal(h('<root><root-step>C</root-step></root><kind>none</kind>'), null);
  assert.equal(h('<kind>major</kind>'), null);
  assert.deepEqual(splitForChords(4, 2), [2, 2]);
  assert.deepEqual(splitForChords(4, 3), [2, 1, 1]);
  assert.deepEqual(splitForChords(1, 2), [0.5, 0.5]);
});

test('a compressed MusicXML file (.mxl) from OpenEWLD', () => {
  const entries = readZip(
    new Uint8Array(readFileSync(new URL('./fixtures/love-me-or-leave-me.mxl', import.meta.url))),
  );
  assert.ok(entries.length >= 2);
  const text = (e) => new TextDecoder().decode(e.method === 8 ? inflateRawSync(e.data) : e.data);
  const container = parseXml(text(entries.find((e) => e.name === 'META-INF/container.xml')));
  const path = child(child(container, 'rootfiles'), 'rootfile').attrs['full-path'];
  const res = sheetsFromMusicXml(text(mxlScore(entries, path)), { untitled: 'file' });
  assert.equal(res.sheets.length, 1);
  const n = res.sheets[0];
  assert.equal(n.title, 'Love Me Or Leave Me');
  assert.equal(n.sheet.composer, 'Walter Donaldson');
  assert.equal(scoreMeasures(n.blocks[0]).length, 34);
  assert.deepEqual(res.ignored, { lyrics: 1 });
  assert.equal(readZip(new Uint8Array([1, 2, 3])), null);
});

test('not a score: no sheet', () => {
  assert.equal(musicXmlTune(parseXml('<html><body/></html>')), null);
  assert.equal(
    sheetsFromMusicXml('<score-partwise><part id="P1"/></score-partwise>', { untitled: 'x' }).sheets.length,
    0,
  );
});
