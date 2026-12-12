// Tablet and PC (2.34.2): wider column, palette on one row or docked, notes on the side, computer keyboard.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, tapStaff, staffState, collectErrors } from './helpers.js';

/** The staff being edited, as it is in memory. */
const liveBlock = (page) =>
  page.evaluate(async () => {
    const { state, blockById } = await import('/js/ui/state.js');
    return blockById(state.activeId);
  });

test('tablet: a wider column, the palette on a single row', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await openApp(page);
  await newNoteWith(page, 'staff');
  expect((await page.locator('#app').boundingBox()).width).toBeGreaterThan(780);
  const rows = page.locator('#palette .pal-row');
  const [a, b] = [await rows.nth(0).boundingBox(), await rows.nth(1).boundingBox()];
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  expect(b.x).toBeGreaterThan(a.x + a.width - 1);
  await expect(page.locator('#side')).toBeHidden();
});

test('PC: notes on the side with a note open, palette docked on the right', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  // Home lists the notes itself: no panel.
  await expect(page.locator('#side')).toBeHidden();
  await newNoteWith(page, 'staff');
  await expect(page.locator('#side')).toBeVisible();
  await expect(page.locator('#side .side-item')).toHaveCount(1);
  await expect(page.locator('#side .side-item[aria-current=page]')).toHaveText('Sans titre');
  // Docked palette: full height on the right; the staff stays left of it.
  const pal = await page.locator('#palette').boundingBox();
  expect(pal.y).toBe(0);
  expect(Math.round(pal.x + pal.width)).toBe(1280);
  const staff = await page.locator('.block.active [data-staff]').boundingBox();
  expect(staff.x + staff.width).toBeLessThanOrEqual(pal.x);
  await tapStaff(page, { t: 'append', s: 2 });
  expect((await staffState(page)).steps).toEqual([2]);
  // The title follows in the list as it is typed.
  await page.click('#titleIn');
  await page.keyboard.type('Blue Bossa');
  await expect(page.locator('#side .side-item[aria-current=page]')).toHaveText('Blue Bossa');
  // "+" makes a second note; the first one opens again from the list; search.
  await page.click('#side [data-side-new]');
  await expect(page.locator('#side .side-item')).toHaveCount(2);
  await page.locator('#side .side-item', { hasText: 'Blue Bossa' }).click();
  await expect(page.locator('#titleIn')).toHaveValue('Blue Bossa');
  await page.fill('#side .side-search', 'bossa');
  await expect(page.locator('#side .side-item')).toHaveCount(1);
  // Back home: the panel goes away.
  await page.click('#back');
  await expect(page.locator('#side')).toBeHidden();
  expect(errors).toEqual([]);
});

test('computer keyboard: note names, durations, up and down, accidental, undo, help', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  await newNoteWith(page, 'staff');
  // Near the middle of the staff first, then near the previous note.
  await page.keyboard.type('cde');
  let st = await staffState(page);
  expect(st.steps).toEqual([5, 6, 7]);
  expect(st.items).toBe('q q q');
  await page.keyboard.press('4'); // eighth
  await page.keyboard.type('f');
  await page.keyboard.press('ArrowUp');
  st = await staffState(page);
  expect(st.steps.slice(0, 4)).toEqual([5, 6, 7, 9]);
  expect(st.items.split(' ')[3]).toBe('8');
  await page.keyboard.press('#');
  await page.keyboard.type('b'); // B: the note name, not a flat
  expect((await liveBlock(page)).items[4]).toMatchObject({ s: 11, a: 1 }); // the B nearest G5
  await page.keyboard.press('Control+z');
  expect((await staffState(page)).steps.filter((x) => x != null)).toEqual([5, 6, 7, 9]);
  // Edit mode: a name renames the selected note.
  await page.keyboard.press('Tab');
  expect((await staffState(page)).mode).toBe('edit');
  await page.keyboard.type('a');
  expect((await staffState(page)).steps[(await staffState(page)).sel]).toBe(10);
  // Typing in a field writes nothing on the staff.
  await page.click('#titleIn');
  await page.keyboard.type('abc');
  await expect(page.locator('#titleIn')).toHaveValue('abc');
  // Help.
  await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement).blur());
  await page.keyboard.press('?');
  await expect(page.locator('.psheet h2')).toHaveText('Raccourcis clavier');
  await expect(page.locator('.keys-table tr')).toHaveCount(13);
  expect(errors).toEqual([]);
});
