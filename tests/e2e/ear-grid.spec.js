// Chart dictation (2.30): degrees, chords, check, series, best score.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors } from './helpers.js';

test('dictation by degrees: fill, check, corrections, a series, best score', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goDict');
  await expect(page.locator('.top-title')).toHaveText('Relevé de grille');
  await expect(page.locator('.dict-level')).toHaveCount(6);
  await page.click('[data-level="2"]');
  await expect(page.locator('[data-level="2"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('#dictGo');

  for (let n = 1; n <= 5; n++) {
    await expect(page.locator('.top-title')).toHaveText(`Niv. 2 · ${n}/5`);
    await expect(page.locator('.dg-bar')).toHaveCount(4);
    await expect(page.locator('[data-deg]')).toHaveText(['IΔ7', 'ii−7', 'iii−7', 'IVΔ7', 'V7', 'vi−7']);
    // Each tap fills a slot and moves on to the next one.
    for (let i = 0; i < 4; i++) await page.locator('[data-deg]').first().click();
    await expect(page.locator('.dg-slot .dg-given')).toHaveText(['IΔ7', 'IΔ7', 'IΔ7', 'IΔ7']);
    await page.click('#dictCheck');
    await expect(page.locator('.dg-slot.ok, .dg-slot.ko')).toHaveCount(4);
    // The first chord is always I: right.
    await expect(page.locator('.dg-slot').first()).toHaveClass(/ok/);
    await expect(page.locator('.ear-verdict')).toHaveText(/^Accords justes : \d sur 4$/);
    await expect(page.locator('.dg-slot.ko .dg-fix')).toHaveCount(await page.locator('.dg-slot.ko').count());
    await page.click('#dictNext');
  }
  await expect(page.locator('.ear-total')).toHaveText(/^[0-5] sur 5$/);
  await page.click('#earSettings');
  await expect(page.locator('[data-level="2"] .dict-best')).toHaveText(/★ [0-5]\/5/);
  expect(errors).toEqual([]);
});

test('dictation by chords (level 4): chord keyboard, check', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goDict');
  await page.click('[data-level="4"]');
  await expect(page.locator('[data-answer="degrees"]')).toBeDisabled();
  await page.click('#dictGo');
  await expect(page.locator('.dg-bar')).toHaveCount(8);
  await expect(page.locator('#dictKeys .ck-k').first()).toBeVisible();
  await expect(page.locator('#dictKeys [data-ck="text"]')).toHaveCount(0);
  // Measure 1: C then Δ7 (fills the first slot), next measure.
  await page.click('#dictKeys [data-ck="root"][data-v="C"]');
  await page.click('#dictKeys [data-ck="qual"][data-v="^7"]');
  await expect(page.locator('.dg-bar').first().locator('.dg-given').first()).toHaveText('CΔ7');
  await page.click('#dictKeys [data-ck="next"]');
  await expect(page.locator('.dg-slot.sel')).toHaveAttribute('data-m', '1');
  await page.click('#dictCheck');
  await expect(page.locator('.dg-slot.ok, .dg-slot.ko')).toHaveCount(await page.locator('.dg-slot').count());
  await expect(page.locator('#dictAdd')).toBeVisible();
  expect(errors).toEqual([]);
});
