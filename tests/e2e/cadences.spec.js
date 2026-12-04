// Cadences (2.31): catalogue, card in any key, analysis, quiz, dictation.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors } from './helpers.js';

test('cadences: catalogue, card, keys, analysis, loop through the keys', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goCad');
  await expect(page.locator('.top-title')).toHaveText('Cadences');
  await expect(page.locator('[data-cad]')).toHaveCount(22);
  await page.click('[data-cad="coltrane"]');
  await expect(page.locator('.top-title')).toHaveText('V. Coltrane');
  await expect(page.locator('.cad-grid .gc')).toHaveText(['D−7', 'E♭7', 'A♭Δ7', 'B7', 'EΔ7', 'G7', 'CΔ7']);
  // Another key: the chart follows.
  await page.selectOption('#cadKey', 'Bb');
  await expect(page.locator('.cad-grid .gc').first()).toHaveText('C−7');
  // Analysis: degrees under the chords.
  await page.click('#cadAn');
  await expect(page.locator('#cadAn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cad-grid .ga').first()).toHaveText('ii');
  // Play: a measure lights up.
  await page.click('#cadPlay');
  await expect(page.locator('.cad-grid .gm.play')).toHaveCount(1);
  // Loop with the keys chained down a fifth: after one round, E♭.
  await page.click('[data-chain="fourths"]');
  for (let i = 0; i < 28; i++) await page.click('[data-tempo="5"]'); // 240: one round is 4 s
  await page.click('#cadLoop');
  await expect(page.locator('#cadKey')).toHaveValue('Eb', { timeout: 8000 });
  await page.click('#cadLoop');
  expect(errors).toEqual([]);
});

test('cadences: recognize (quiz) and write down (dictation level 6)', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goCad');
  await page.click('#cadQuiz');
  await expect(page.locator('.top-title')).toHaveText('Cadences');
  await expect(page.locator('.ear-chip[aria-pressed="true"]')).toHaveCount(3);
  await page.click('#earGo');
  await expect(page.locator('.ear-ans')).toHaveText(['ii-V-I', 'iiø-V-i', 'iiø-V-I']);
  await page.locator('.ear-ans').first().click();
  await expect(page.locator('.ear-ans.right')).toHaveCount(1);
  await page.click('#back');
  await page.click('#back');
  await page.click('#cadDict');
  await expect(page.locator('.top-title')).toHaveText(/^Niv\. 6 · 1\/5$/);
  await expect(page.locator('#dictKeys .ck-k').first()).toBeVisible();
  await page.click('#dictCheck');
  await expect(page.locator('.dg-slot.ko').first()).toBeVisible();
  expect(errors).toEqual([]);
});
