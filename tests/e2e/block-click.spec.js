// Click on playback of a staff, rhythm line or chart (2.33): tap, long press, settings kept in the note.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, collectErrors, storedNotes, longPress, tapStaff } from './helpers.js';

const BTN = '.block.active [data-metro-block]';

/** The `click` field of the first block of the note being edited, once saved. */
async function storedClick(page) {
  await page.waitForTimeout(900); // the save is scheduled
  const { notes } = await storedNotes(page);
  const n = notes.sort((a, b) => b.updated - a.updated)[0];
  return n.blocks.find((b) => b.type === 'staff' || b.type === 'grid').click;
}

test('rhythm line: a tap turns the click on and off, kept in the note', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'rhythm');
  await expect(page.locator(BTN)).toHaveAttribute('aria-pressed', 'false');
  await page.click(BTN);
  await expect(page.locator(BTN)).toHaveAttribute('aria-pressed', 'true');
  expect(await storedClick(page)).toEqual({ on: true });
  // Listen plays with the click (and its count-in measure), then stops.
  await tapStaff(page, { t: 'append' });
  await page.click('.block.active [data-play]');
  await expect(page.locator('.block.active [data-play]')).toHaveClass(/on/);
  await page.click('.block.active [data-play]');
  await expect(page.locator('.block.active [data-play]')).not.toHaveClass(/on/);
  await page.click(BTN);
  await expect(page.locator(BTN)).toHaveAttribute('aria-pressed', 'false');
  expect(await storedClick(page)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('long press: settings sheet, beats 2 and 4, accent, count-in; no toggle on release', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'staff');
  await longPress(page, BTN);
  const sheet = page.locator('.psheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('h2')).toHaveText('Métronome du bloc');
  // The long press did not turn the click on.
  await expect(page.locator(BTN)).toHaveAttribute('aria-pressed', 'false');
  await expect(sheet.locator('[data-a="beat"]')).toHaveCount(4);
  await sheet.locator('[data-a="on"]').click();
  await sheet.locator('[data-a="beat"][data-k="0"]').click();
  await sheet.locator('[data-a="beat"][data-k="2"]').click();
  await expect(sheet.locator('[data-a="beat"][aria-pressed="true"]')).toHaveText(['2', '4']);
  await sheet.locator('[data-a="accent"]').click();
  await expect(sheet.locator('[data-a="countIn"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(BTN)).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-a="close"]').click();
  await expect(sheet).toHaveCount(0);
  expect(await storedClick(page)).toEqual({ on: true, beats: [false, true, false, true], accent: false });
  // Reopened: the settings are there.
  await longPress(page, BTN);
  await expect(page.locator('.psheet [data-a="beat"][aria-pressed="true"]')).toHaveText(['2', '4']);
  await expect(page.locator('.psheet [data-a="accent"]')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('chart: the same button, a tap turns the click on; 3/4 has three beats', async ({ page }) => {
  await openApp(page);
  await newNoteWith(page, 'grid');
  await page.selectOption('.block.active [data-f="time"]', '3/4');
  await page.click(BTN);
  await expect(page.locator(BTN)).toHaveAttribute('aria-pressed', 'true');
  await longPress(page, BTN);
  await expect(page.locator('.psheet [data-a="beat"]')).toHaveCount(3);
  expect(await storedClick(page)).toEqual({ on: true });
});
