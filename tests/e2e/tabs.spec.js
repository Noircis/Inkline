// Navigation bar of the main screens (2.47): places, metronome, backup reminder, sizes.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, seedStorage, collectErrors } from './helpers.js';

const DAY = 86_400_000;
const NAMES = {
  'fr-FR': ['Notes', 'Répertoire', 'Travail', 'Métronome', 'Options'],
  'en-US': ['Notes', 'Sheets', 'Practice', 'Metronome', 'Settings'],
};

test('from one screen to another, back to the notes, bar hidden in a note', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  const current = page.locator('.tab[aria-current=page]');
  const titleY = async () => (await page.locator('.top-title').boundingBox())?.y; // null while redrawn
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(titleY).toBeGreaterThan(0);
  const y = await titleY();
  await expect(current).toHaveText('Notes');
  for (const [id, name] of [
    ['#sheetsBtn', 'Répertoire'],
    ['#trainBtn', 'Travail'],
    ['#optBtn', 'Options'],
  ]) {
    await page.click(id);
    await expect(page.locator('.top-title')).toHaveText(name);
    await expect(current).toHaveText(name);
    await expect.poll(titleY).toBeCloseTo(y, 0); // the title stays in place
  }
  // Android's back button: straight to the notes, however many screens were seen.
  await page.goBack();
  await expect(page.locator('#newNote')).toBeVisible();
  await page.click('#trainBtn');
  await page.click('#notesBtn');
  await expect(page.locator('#newNote')).toBeVisible();
  // An exercise and a note keep the whole screen.
  await page.click('#trainBtn');
  await page.click('#goScales');
  await expect(page.locator('.tabs')).toHaveCount(0);
  await page.click('#back');
  await expect(current).toHaveText('Travail');
  await page.click('#notesBtn');
  await newNoteWith(page, 'text');
  await expect(page.locator('.tabs')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('metronome from the bar: the mini-bar sits just above it', async ({ page }) => {
  await openApp(page);
  await page.click('.tabs [data-metro-open]');
  await page.click('.metro-play');
  await page.click('[data-m="close"]');
  const mini = await page.locator('.metro-mini').boundingBox();
  const bar = await page.locator('.tabs').boundingBox();
  expect(Math.abs(mini.y + mini.height - bar.y)).toBeLessThan(2);
  await page.click('#sheetsBtn');
  await expect(page.locator('.top-title')).toHaveText('Répertoire');
  await page.click('.mm-stop');
});

test('backup reminder: dot on Settings, gone after a backup', async ({ page, context }) => {
  const old = Date.now() - 60 * DAY;
  await seedStorage(context, {
    'carnet-portees-v1': { a: { id: 'a', title: 'A', updated: old, blocks: [] } },
    'inkline-meta': { firstUse: old },
  });
  await openApp(page);
  await page.evaluate(async (ts) => {
    const { setMeta } = await import('/js/storage.js');
    setMeta({ firstUse: ts });
    (await import('/js/ui/nav.js')).renderScreen();
  }, old);
  await expect(page.locator('#optBtn .dot')).toBeVisible();
  await expect(page.locator('#optBtn')).toHaveAccessibleName('Options (sauvegarde conseillée)');
  await page.click('#optBtn');
  await expect(page.locator('#optBtn .dot')).toBeVisible();
  const saved = page.waitForEvent('download');
  await page.click('#optExport');
  await saved;
  await expect(page.locator('#optBtn .dot')).toHaveCount(0);
  await expect(page.locator('#optBtn')).toHaveAccessibleName('Options');
});

for (const locale of ['fr-FR', 'en-US'])
  test.describe(locale, () => {
    test.use({ locale });
    test('names written, targets for a finger, nothing out of the screen', async ({ page }) => {
      await openApp(page);
      for (const width of [320, 360, 390, 820, 899, 900, 1024, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        for (const id of ['#sheetsBtn', '#optBtn', '#trainBtn', '#notesBtn']) {
          await page.click(id);
          await expect(page.locator(id)).toHaveAttribute('aria-current', 'page');
          await expect(page.locator('.tab')).toHaveText(NAMES[locale]);
          const r = await page.evaluate(() => {
            const box = (el) => el.getBoundingClientRect();
            const tabs = [...document.querySelectorAll('.tab')];
            const items = [
              ...document.querySelectorAll('.top .top-title, .tab > span:last-child, .top > .btn'),
            ];
            const inside = (el) => box(el).left >= 0 && box(el).right <= innerWidth;
            const over = (a, b) =>
              box(a).left < box(b).right - 1 &&
              box(b).left < box(a).right - 1 &&
              box(a).top < box(b).bottom - 1 &&
              box(b).top < box(a).bottom - 1;
            return {
              page: document.documentElement.scrollWidth - innerWidth,
              small: tabs.filter((el) => box(el).width < 44 || box(el).height < 44).length,
              outside: items.filter((el) => !inside(el)).length,
              overlaps: items.filter((a, i) => items.some((b, j) => j > i && over(a, b))).length,
              cut: items.filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth).length,
              bottom: Math.round(innerHeight - box(document.querySelector('.tabs')).bottom),
            };
          });
          expect({ width, id, ...r, bottom: width < 900 ? r.bottom : 0 }).toEqual({
            width,
            id,
            page: 0,
            small: 0,
            outside: 0,
            overlaps: 0,
            cut: 0,
            bottom: 0,
          });
        }
      }
    });
  });

test('keyboard open: the bar leaves its place to the results', async ({ page }) => {
  const now = Date.now();
  await seedStorage(page.context(), {
    'carnet-portees-v1': { a: { id: 'a', title: 'A', updated: now, blocks: [] } },
  });
  await openApp(page);
  await page.click('#q');
  await expect(page.locator('.tabs')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 480 });
  await expect(page.locator('.tabs')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.tabs')).toBeVisible();
});
