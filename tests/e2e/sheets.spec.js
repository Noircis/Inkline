// Sheets library and ABC import (2.37), endings on staves.
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import {
  openApp,
  newNoteWith,
  collectErrors,
  storedNotes,
  tapStaff,
  pal,
  storedPractice,
  seedStorage,
} from './helpers.js';

// The public-domain book is added on the first visit of the library: the other tests start without it.
test.beforeEach(async ({ context }, info) => {
  if (!info.title.startsWith('public-domain'))
    await seedStorage(context, { 'inkline-meta': { pdBook: true } });
});

const BOOK = `X:1
T:Blue Monk
C:Thelonious Monk
M:4/4
L:1/4
K:Bb
|: "Bb7"B c d e |1 f4 :|2 B4 |]
w: la la
X:2
T:Autumn Leaves
C:Joseph Kosma
M:4/4
L:1/8
K:Gm
"Cm7"z2 cd e4 | "F7"f8 |]
`;

/** Opens the library from home. */
async function openLibrary(page) {
  await page.click('#sheetsBtn');
  await expect(page.locator('h1.top-title')).toHaveText('Répertoire');
}

/** Pastes ABC text in the import panel and imports it. */
async function importAbc(page, text) {
  await page.click('#shImport');
  const panel = page.locator('.psheet');
  await panel.locator('[data-abc]').fill(text);
  await panel.locator('[data-a=paste]').click();
}

test('import a tunebook: a book of sheets, kept out of the notebook', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await openLibrary(page);
  await expect(page.locator('.sh-empty')).toBeVisible();
  await importAbc(page, BOOK);
  await expect(page.locator('.sh-notice')).toContainText('2 partitions importées');
  await expect(page.locator('.sh-notice')).toContainText('paroles (1)');
  await expect(page.locator('.sh-book summary')).toHaveText(/^Import du .* · 2$/);
  await expect(page.locator('.sh-row')).toHaveCount(2);
  // Sorted by title; the key shows with its flat.
  await expect(page.locator('.sh-row').first()).toContainText('Autumn Leaves');
  await expect(page.locator('.sh-row').nth(1).locator('.sh-key')).toHaveText('B♭');
  // Search.
  await page.fill('#shQ', 'monk');
  await expect(page.locator('.sh-row')).toHaveCount(1);
  await page.fill('#shQ', '');

  // Stored as sheets; home does not list them.
  await page.waitForTimeout(300);
  const { notes } = await storedNotes(page);
  expect(notes.filter((n) => n.sheet).length).toBe(2);
  await page.click('#notesBtn');
  await expect(page.locator('#newNote')).toBeVisible();
  await expect(page.getByText('Blue Monk')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a sheet opens with its endings, goes back to the library, is added to a note and a program', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openApp(page);
  await openLibrary(page);
  await importAbc(page, BOOK);
  await page.locator('.sh-row', { hasText: 'Blue Monk' }).click();
  await expect(page.locator('#titleIn')).toHaveValue('Blue Monk');
  await expect(page.locator('#sheetInfo')).toContainText('Thelonious Monk');
  await expect(page.locator('#pinBtn')).toHaveCount(0);
  // The staff draws the two ending brackets.
  await expect(page.locator('.block svg .volt')).toHaveCount(2);
  // Chord symbols are played by default; the Chords chip turns them off.
  const comp = page.locator('.block [data-f=comp]');
  await expect(comp).toBeVisible();
  await expect(comp).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.block [data-play]').click();
  await page.locator('.block [data-play]').click();
  await comp.click();
  await expect(comp).toHaveAttribute('aria-pressed', 'false');

  // Composer and book can be changed.
  await page.click('#sheetInfo');
  await page.locator('.psheet [data-f=book]').fill('Monk');
  await page.locator('.psheet [data-a=save]').click();
  await expect(page.locator('#sheetInfo')).toContainText('Monk · B');

  await page.waitForTimeout(900);
  const stored = (await storedNotes(page)).notes.find((n) => n.sheet && n.title === 'Blue Monk');
  expect(stored.blocks[0].noComp).toBe(true);
  await comp.click();

  // Add to a new note: a copy with a caption.
  await page.click('#addToBtn');
  await page.locator('.psheet [data-a=newNote]').click();
  await page.waitForTimeout(300);
  let { notes } = await storedNotes(page);
  const copy = notes.find((n) => !n.sheet && n.title === 'Blue Monk');
  expect(copy.blocks[0].text).toBe('Blue Monk · Thelonious Monk');
  expect(copy.blocks[1].type).toBe('staff');

  // Add to a new program: a link to the sheet.
  await page.click('#addToBtn');
  await page.locator('.psheet [data-a=newProgram]').click();
  await page.waitForTimeout(300);
  const { programs } = await storedPractice(page);
  const sheet = notes.find((n) => n.sheet && n.title === 'Blue Monk');
  expect(programs[0].items[0]).toMatchObject({ kind: 'note', note: sheet.id });

  // Back goes to the library.
  await page.click('#back');
  await expect(page.locator('h1.top-title')).toHaveText('Répertoire');
  // The notebook's note pickers do not offer sheets.
  ({ notes } = await storedNotes(page));
  expect(notes.length).toBe(3);
  expect(errors).toEqual([]);
});

test('a single tune opens directly; text that is not ABC is refused', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await openLibrary(page);
  await importAbc(page, 'hello');
  await expect(page.locator('.psheet [data-msg]')).toContainText('ligne K:');
  await page.locator('.psheet [data-abc]').fill('X:1\nT:Scale\nK:C\nCDEF GABc|]');
  await page.locator('.psheet [data-a=paste]').click();
  await expect(page.locator('#titleIn')).toHaveValue('Scale');
  await page.click('#back');
  await expect(page.locator('.sh-row')).toHaveCount(1);
  await expect(page.locator('.sh-book summary')).toHaveText('Sans recueil · 1');
  expect(errors).toEqual([]);
});

test('endings on a staff: the barline menu sets the 1st then the 2nd ending', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'staff');
  await pal(page, '[data-dur=w]');
  await tapStaff(page, { t: 'append', s: 4 });
  // The next note opens the 1st ending.
  await pal(page, '[data-act=bar]');
  await page.click('#barBar [data-bar=end]');
  await expect(page.locator('#palInfo')).toContainText('1re fin');
  await tapStaff(page, { t: 'append', s: 4 });
  await pal(page, '[data-act=bar]');
  await page.click('#barBar [data-bar=rep]');
  // Two taps: 1st, then 2nd ending.
  await pal(page, '[data-act=bar]');
  await page.click('#barBar [data-bar=end]');
  await pal(page, '[data-act=bar]');
  await expect(page.locator('#barBar [data-bar=end]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#barBar [data-bar=end]');
  await expect(page.locator('#palInfo')).toContainText('2e fin');
  await tapStaff(page, { t: 'append', s: 4 });
  await page.waitForTimeout(900);
  const { notes } = await storedNotes(page);
  const b = notes[0].blocks.find((x) => x.type === 'staff');
  expect(b.items.map((it) => it.end ?? 0)).toEqual([0, 1, 2]);
  expect(b.items[1].bar).toBe('rep');
  await expect(page.locator('.block svg .volt')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('public-domain book: added on the first visit, once; missing tunes can be added again', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openApp(page);
  await openLibrary(page);
  await expect(page.locator('.sh-notice')).toContainText('41 morceaux du domaine public');
  await expect(page.locator('.sh-book summary')).toHaveText('Domaine public · 41');
  await page.locator('.sh-row', { hasText: 'Maple Leaf Rag' }).click();
  await expect(page.locator('#sheetInfo')).toContainText('Scott Joplin · Domaine public');
  await page.click('#delNote');
  await page.click('#delNote');
  await expect(page.locator('.sh-book summary')).toHaveText('Domaine public · 40');
  // A second visit adds nothing.
  await page.click('#notesBtn');
  await openLibrary(page);
  await expect(page.locator('.sh-notice')).toHaveCount(0);
  await expect(page.locator('.sh-row')).toHaveCount(40);
  // The import panel brings back the deleted tune only.
  await page.click('#shImport');
  await page.locator('.psheet [data-a=pd]').click();
  await expect(page.locator('.sh-notice')).toContainText('1 morceau du domaine public');
  await expect(page.locator('.sh-row')).toHaveCount(41);
  expect(errors).toEqual([]);
});

test('MusicXML: a .mxl file and pasted MusicXML become sheets', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await openLibrary(page);
  await page.click('#shImport');
  const file = fileURLToPath(new URL('../fixtures/love-me-or-leave-me.mxl', import.meta.url));
  await page.setInputFiles('#shFile', file);
  await expect(page.locator('#titleIn')).toHaveValue('Love Me Or Leave Me');
  await expect(page.locator('#sheetInfo')).toContainText('Walter Donaldson');
  await expect(page.locator('.block')).toHaveCount(1);
  await page.click('#back');
  await importAbc(
    page,
    '<?xml version="1.0"?><score-partwise><part-list/><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration></note></measure></part></score-partwise>',
  );
  await expect(page.locator('#titleIn')).toHaveValue('Sans titre');
  expect(errors).toEqual([]);
});

test('header of a sheet: nothing out of the screen on a narrow phone', async ({ page }) => {
  await openApp(page);
  await openLibrary(page);
  await importAbc(page, BOOK);
  await page.locator('.sh-row').first().click();
  await expect(page.locator('.sheet-top #back')).toContainText('Répertoire');
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const right = () =>
      page.locator('#shareBtn').evaluate((el) => el.getBoundingClientRect().right - innerWidth);
    await expect.poll(right).toBeLessThanOrEqual(0);
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await expect.poll(over).toBe(0);
  }
});
