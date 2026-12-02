// Staff size (2.24): chosen in Settings, staves drawn larger, taps still land right.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, tapStaff, dragStaff, staffState, collectErrors } from './helpers.js';

/** Layout width and drawn width of the staff of a block. */
async function widths(page) {
  await page.locator('.staff-wrap svg').waitFor();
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

/** Measures on each line of the staff being edited, as laid out on screen. */
async function lineCounts(page) {
  return page.evaluate(async () => {
    const { blockById } = await import('/js/ui/state.js');
    const { layout } = await import('/js/layout.js');
    const { staffFormat } = await import('/js/ui/staff-size.js');
    const wrap = document.querySelector('.staff-wrap');
    return layout(blockById(wrap.dataset.staff), wrap._W, false, null, 0, staffFormat()).systems.map(
      (s) => s.ms.length,
    );
  });
}

test('spacing and measures per line: Settings, then a staff of 4 measures', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'staff');
  // 4 measures of quarter notes.
  for (let i = 0; i < 16; i++) await tapStaff(page, { t: 'append', s: i % 8 });
  expect((await staffState(page)).total).toBe(16);
  const auto = await lineCounts(page);
  await page.click('#back');

  await page.click('#optBtn');
  await expect(page.locator('[data-per-line="0"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('[data-spacing="tighter"]');
  await expect(page.locator('[data-spacing="tighter"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('#back');
  await page.locator('.card').first().click();
  await page.locator('.staff-wrap svg').waitFor();
  const tight = await lineCounts(page);
  expect(tight[0]).toBeGreaterThan(auto[0]);

  await page.click('#back');
  await page.click('#optBtn');
  await page.click('[data-per-line="2"]');
  await expect(page.locator('[data-per-line="2"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('#back');
  await page.locator('.card').first().click();
  await page.locator('.staff-wrap svg').waitFor();
  expect(await lineCounts(page)).toEqual([2, 2]);
  expect(errors).toEqual([]);
});
