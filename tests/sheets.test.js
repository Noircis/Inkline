// Tests for the sheets library (2.37).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isSheet,
  notebookNotes,
  sheetsOf,
  matchSheet,
  groupByBook,
  booksOf,
  sheetsFromAbc,
  sheetCopy,
  keyName,
  newSheetsOnly,
} from '../js/sheets.js';
import { readFileSync } from 'node:fs';
import { sanitizeNote } from '../js/sanitize.js';

const BOOK = `X:1
T:Blue Monk
C:Thelonious Monk
K:Bb
L:1/4
"Bb7"B c d e|
X:2
T:Été
C:Kosma
K:Gm
L:1/4
G A B c|]
X:3
K:C
w: only lyrics
`;

test('an ABC file of several tunes becomes a book of sheets', () => {
  const res = sheetsFromAbc(BOOK, { book: 'Standards', untitled: 'Untitled' });
  assert.equal(res.sheets.length, 2);
  assert.equal(res.book, 'Standards');
  const [a, b] = res.sheets;
  assert.equal(a.title, 'Blue Monk');
  assert.deepEqual(a.sheet, { composer: 'Thelonious Monk', book: 'Standards', key: 'Bb' });
  assert.equal(a.blocks[0].type, 'staff');
  assert.equal(a.blocks[0].items[0].c, 'Bb7');
  assert.ok(b.created > a.created);
  // A single tune: no book; no title: the default one.
  const one = sheetsFromAbc('X:1\nK:C\nCDE|', { book: 'File', untitled: 'Untitled' });
  assert.equal(one.book, '');
  assert.equal(one.sheets[0].title, 'Untitled');
  assert.equal(one.sheets[0].sheet.book, undefined);
});

test('sheets stay out of the notebook', () => {
  const notes = {
    n1: { id: 'n1', title: 'Note', blocks: [] },
    s1: { id: 's1', title: 'Sheet', blocks: [], sheet: {} },
  };
  assert.equal(isSheet(notes.s1), true);
  assert.deepEqual(
    notebookNotes(notes).map((n) => n.id),
    ['n1'],
  );
  assert.deepEqual(
    sheetsOf(notes).map((n) => n.id),
    ['s1'],
  );
});

test('library: search, books in order, sheets without a book last', () => {
  const s = (title, composer, book) => ({ id: title, title, blocks: [], sheet: { composer, book } });
  const all = [
    s('Solar', 'Davis', 'Real'),
    s('Mon thème', '', undefined),
    s('Autumn Leaves', 'Kosma', 'Freed'),
    s('Blue Monk', 'Monk', 'Freed'),
  ];
  const groups = groupByBook(all);
  assert.deepEqual(
    groups.map((g) => [g.book, g.sheets.map((n) => n.title)]),
    [
      ['Freed', ['Autumn Leaves', 'Blue Monk']],
      ['Real', ['Solar']],
      ['', ['Mon thème']],
    ],
  );
  assert.ok(matchSheet(all[1], 'theme'));
  assert.ok(matchSheet(all[2], 'kosma autumn'));
  assert.ok(!matchSheet(all[2], 'monk'));
  assert.deepEqual(
    groupByBook(all, 'monk').map((g) => g.sheets.length),
    [1],
  );
  assert.deepEqual(booksOf(all), ['Freed', 'Real']);
});

test('a sheet added to a note is copied, with a caption and new ids', () => {
  const [sheet] = sheetsFromAbc('X:1\nT:Solar\nC:Miles Davis\nK:C\nCDE|', { book: '', untitled: '' }).sheets;
  sheet.blocks[0].fold = 'closed';
  const blocks = sheetCopy(sheet);
  assert.equal(blocks[0].type, 'text');
  assert.equal(blocks[0].text, 'Solar · Miles Davis');
  assert.notEqual(blocks[1].id, sheet.blocks[0].id);
  assert.equal(blocks[1].fold, undefined);
  blocks[1].items[0].s = 0;
  assert.notEqual(sheet.blocks[0].items[0].s, 0); // the original is untouched
});

test('sanitize keeps the sheet info, and never files a sheet', () => {
  const n = sanitizeNote({
    id: 'abc12345',
    title: 'X',
    blocks: [],
    folder: 'f1234567',
    pinned: true,
    sheet: { composer: ' Monk ', book: 'B\nook', key: 42, other: 'x' },
  });
  assert.deepEqual(n.sheet, { composer: 'Monk', book: 'B ook' });
  assert.equal(n.folder, undefined);
  assert.equal(n.pinned, undefined);
  assert.equal(sanitizeNote({ id: 'abc12345', title: 'X', blocks: [] }).sheet, undefined);
});

test('key names with flats and sharps', () => {
  assert.equal(keyName('Bb'), 'B♭');
  assert.equal(keyName('F#m'), 'F♯m');
  assert.equal(keyName('C'), 'C');
  assert.equal(keyName(undefined), '');
});

test('the public-domain tunebook shipped with the app reads cleanly', () => {
  const text = readFileSync(new URL('../data/public-domain.abc', import.meta.url), 'utf8');
  const res = sheetsFromAbc(text, { book: 'Public domain', untitled: '' });
  assert.equal(res.sheets.length, 41);
  assert.deepEqual(res.ignored, {});
  res.sheets.forEach((n) => {
    assert.ok(n.title && n.sheet.composer, n.title);
    assert.equal(n.sheet.book, 'Public domain');
    assert.ok(n.blocks.length >= 1 && n.blocks[0].items.length > 10, n.title);
  });
  // Added again: nothing is doubled; a deleted tune comes back.
  assert.equal(newSheetsOnly(res.sheets, res.sheets).length, 0);
  assert.equal(newSheetsOnly(res.sheets, res.sheets.slice(1)).length, 1);
});
