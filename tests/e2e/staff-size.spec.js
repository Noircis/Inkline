// Staff size (2.24): chosen in Settings, staves drawn larger, taps still land right.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, tapStaff, dragStaff, staffState, collectErrors } from './helpers.js';

/** Layout width and drawn width of the staff of a block. */
async function widths(page) {
  return page.evaluate(() => {
    const wrap = document.querySelector('.staff-wrap');
    return { W: wrap._W, drawn: wrap.querySelector('svg').getBoundingClientRect().width };
  });
}

test('staff size: Settings, larger staves, input still works', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'staff');
  const normal = await widths(page);
  expect(normal.drawn / normal.W).toBeCloseTo(1, 2);
  await page.click('#back');

  await page.click('#optBtn');
  await expect(page.locator('[data-size="m"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#sizePreview svg')).toHaveCount(1);
  const before = await page.locator('#sizePreview svg').boundingBox();
  await page.click('[data-size="xl"]');
  await expect(page.locator('[data-size="xl"]')).toHaveAttribute('aria-checked', 'true');
  // Same example, drawn larger: it takes more height.
  await expect
    .poll(async () => (await page.locator('#sizePreview svg').boundingBox()).height)
    .toBeGreaterThan(before.height * 1.2);
  await page.reload();
  await page.click('#optBtn');
  await expect(page.locator('[data-size="xl"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('#back');

  // A new staff: laid out 1.4 times narrower, drawn at full width.
  await newNoteWith(page, 'staff');
  const big = await widths(page);
  expect(big.drawn / big.W).toBeCloseTo(1.4, 1);
  for (const s of [4, 6, 8, 2]) await tapStaff(page, { t: 'append', s });
  let st = await staffState(page);
  expect(st.items).toBe('q q q q');
  expect(st.steps).toEqual([4, 6, 8, 2]);
  // Edit mode: select the second note, then drag it from 6 to 9.
  await page.click('[data-mode=edit]');
  await tapStaff(page, { t: 'item', i: 1, s: 6 });
  await dragStaff(page, { t: 'item', i: 1, s: 6 }, [7, 8, 9]);
  st = await staffState(page);
  expect(st.steps).toEqual([4, 9, 8, 2]);
  expect(errors).toEqual([]);
});
