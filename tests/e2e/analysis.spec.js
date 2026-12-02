// Harmonic analysis of a chord chart (2.26): Analysis tab, degrees, links, key areas, writing.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, collectErrors, storedNotes } from './helpers.js';

/** Types a chart in the text field: measures separated by `|`. */
async function typeChart(page, txt) {
  await page.click('#gKeys [data-ck=text]');
  await page.fill('#gIn', txt);
  await page.press('#gIn', 'Enter');
}

const an = (page, k) => page.click(`#gAn [data-an="${k}"]`);
const degrees = (page) => page.locator('.grid .ga').allTextContents();

test('analysis: degrees, bracket and arrow, key area, writing style', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'grid');
  await typeChart(page, 'Gm7 C7 | Fmaj7 | Bbm7 Eb7 | Ab');
  await page.click('#gTabAn');
  // The first chord is selected; link buttons wait for a degree.
  await expect(page.locator('.gc.asel')).toHaveCount(1);
  await expect(page.locator('#gInfo')).toContainText('Gm7');
  await expect(page.locator('#gAn [data-an="ln:br"]')).toBeDisabled();

  await an(page, 'd:2');
  await an(page, 'ln:br');
  await page.click('#gpal [data-g="next"]');
  await an(page, 'd:5');
  await an(page, 'ln:ar');
  await page.click('#gpal [data-g="next"]');
  await an(page, 'd:1');
  await expect(page.locator('#gInfo')).toContainText('Fmaj7 · I');
  // Measure 3: tap the second chord, then a key area on its measure.
  await page.locator('[data-gm="2"] [data-j="1"]').click();
  await expect(page.locator('#gInfo')).toContainText('E♭7');
  await an(page, 'd:5');
  await page.locator('[data-gm="2"] [data-j="0"]').click();
  await an(page, 'd:2');
  await page.selectOption('#gAnKey', 'Ab');
  await expect(page.locator('[data-gm="2"] .gak')).toHaveText('A♭');
  await expect.poll(() => degrees(page)).toEqual(['ii', 'V', 'I', 'ii', 'V', '']);
  // Bracket (1 stroke) + arrow (line and head).
  await expect(page.locator('.glinks path')).toHaveCount(3);

  // Secondary dominant, then undo.
  await page.locator('[data-gm="1"] [data-j="0"]').click();
  await an(page, 'of:4');
  await expect.poll(() => degrees(page)).toEqual(['ii', 'V', 'I/IV', 'ii', 'V', '']);
  await an(page, 'of:0');
  await an(page, 'clear');
  await expect.poll(() => degrees(page)).toEqual(['ii', 'V', '', 'ii', 'V', '']);
  await an(page, 'd:1');

  // Stored with the note.
  await page.click('#gDone');
  await expect
    .poll(async () => (await storedNotes(page)).notes[0]?.blocks.find((b) => b.type === 'grid').measures[2])
    .toEqual({ ch: ['Bbm7', 'Eb7'], an: [{ d: 2 }, { d: 5 }], ak: 'Ab' });

  // Writing with the quality (Settings), after a reload.
  await page.click('#back');
  await page.click('#optBtn');
  await page.click('[data-an-style="full"]');
  await page.reload();
  await page.locator('.card').first().click();
  await expect.poll(() => degrees(page)).toEqual(['II−7', 'V7', 'IΔ7', 'II−7', 'V7', '']);
  await expect(page.locator('.glinks path')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('✨ proposes an analysis: chords and key areas, one undo takes it back', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'grid');
  await typeChart(page, 'Dm7 G7 | Cmaj7 | Am7 D7 | Gmaj7 | Gmaj7');
  await page.click('#gTabAn');
  // A degree of the user's own is kept.
  await an(page, 'd:4');
  await an(page, 'auto');
  await expect(page.locator('#gInfo')).toContainText('6 accords analysés · 1 zone tonale');
  await expect.poll(() => degrees(page)).toEqual(['iv', 'V', 'I', 'ii', 'V', 'I', 'I']);
  await expect(page.locator('[data-gm="2"] .gak')).toHaveText('G');
  await an(page, 'auto');
  await expect(page.locator('#gInfo')).toContainText('Rien à ajouter');
  await page.click('#gAn [data-g="undo"]');
  await expect.poll(() => degrees(page)).toEqual(['iv', '', '', '', '', '', '']);
  await expect(page.locator('.gak')).toHaveCount(0);
  expect(errors).toEqual([]);
});
