// Ear training, intervals (2.28): settings, a series of 10, results kept.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors } from './helpers.js';

test('intervals: settings, a series, verdicts, score, results by interval', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goEar');
  await expect(page.locator('.top-title')).toHaveText('Intervalles');
  // Keep only the thirds: two at least.
  for (const n of [1, 2, 5, 6, 7, 8, 9, 10, 11, 12]) await page.click(`[data-iv="${n}"]`);
  await page.click('[data-iv="3"]');
  await expect(page.locator('#earKeep')).toBeVisible();
  await expect(page.locator('[data-iv="3"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-play="harm"]');
  await page.click('#earGo');

  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.top-title')).toHaveText(`Question ${i} / 10`);
    await expect(page.locator('.ear-ans')).toHaveCount(2);
    await page.locator('.ear-ans').first().click();
    await expect(page.locator('.ear-ans.right')).toHaveCount(1);
    await expect(page.locator('#earVerdict')).toHaveText(/^(Juste|C'était) : tierce (mineure|majeure)$/);
    // A second tap changes nothing.
    await page.locator('.ear-ans').last().click();
    await expect(page.locator('.ear-ans.wrong')).toHaveCount(
      (await page.locator('#earNext').isVisible()) ? 1 : 0,
    );
    if (await page.locator('#earNext').isVisible()) await page.click('#earNext');
  }
  await expect(page.locator('.top-title')).toHaveText('Série terminée');
  await expect(page.locator('.ear-total')).toHaveText(/^\d+ sur 10$/);
  await expect(page.locator('.ear-row')).toHaveCount(2);

  // Results kept: the settings show a rate under the thirds.
  await page.click('#earSettings');
  await expect(page.locator('[data-iv="3"] small')).toHaveText(/\d+ %/);
  await expect(page.locator('[data-iv="5"] small')).toHaveText('–');
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('inkline-meta') || '{}'));
  expect(meta.ear.set).toEqual([3, 4]);
  expect(meta.ear.play).toBe('harm');
  expect(meta.earStats[3].asked + meta.earStats[4].asked).toBe(10);
  expect(errors).toEqual([]);
});
