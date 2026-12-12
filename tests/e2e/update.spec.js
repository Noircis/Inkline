// Update available (2.34): a banner when a new version takes over the page.
import { test, expect } from '@playwright/test';
import { collectErrors } from './helpers.js';

test('a new service worker: banner, Hide, Reload', async ({ context, page }) => {
  const errors = collectErrors(page);
  let version = 'a';
  // Each answer for sw.js differs by a comment: a new version for the browser.
  await context.route('**/sw.js', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()) + `\n// test ${version}\n` });
  });
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // First visit: the worker takes over, no banner.
  await page.waitForTimeout(500);
  await expect(page.locator('.update-bar')).toHaveCount(0);
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // A new version is published; the app comes back to the foreground.
  version = 'b';
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  const bar = page.locator('.update-bar');
  await expect(bar).toBeVisible({ timeout: 10000 });
  await expect(bar).toContainText('Mise à jour disponible');
  await bar.locator('[data-update=close]').click();
  await expect(bar).toBeHidden();
  expect(errors).toEqual([]);
});

test('reload button reloads the page', async ({ page }) => {
  await page.goto('./');
  await page.locator('#newNote').waitFor();
  await page.evaluate(async () => (await import('/js/ui/update.js')).showUpdateBanner());
  await page.evaluate(() => (window.__mark = 1));
  await Promise.all([page.waitForEvent('load'), page.click('.update-bar [data-update=reload]')]);
  expect(await page.evaluate(() => window.__mark)).toBeUndefined();
});
