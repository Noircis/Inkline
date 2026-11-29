// Scales (2.19): settings, written scale, playback, "Add to…" a note and a program.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors, storedNotes, storedPractice } from './helpers.js';

test('scales: C♯ dorian with five sharps, played, added to a note and a program', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goScales');
  await page.click('[data-sc=mode][data-v="1"]');
  await page.click('[data-sc=tonic][data-v="1"]'); // the D♭ chip: dorian is spelled C♯
  await page.click('[data-sc=dir][data-v=up]');
  await page.click('[data-sc=rhythm][data-v=q]');
  await page.selectOption('#scTr', 'Bb');
  await page.click('#scGo');

  await expect(page.locator('.top-title')).toHaveText('Do♯ dorien');
  await expect(page.locator('#scNames')).toHaveText('Do♯ · Ré♯ · Mi · Fa♯ · Sol♯ · La♯ · Si');
  await expect(page.locator('#scStaff .it')).toHaveCount(8);
  await expect(page.locator('#reroll')).toHaveCount(0); // nothing at random

  await page.click('[data-play=scale]');
  await expect(page.locator('#scStaff .it.play')).toHaveCount(1);
  await page.click('[data-play=scale]');

  await page.click('#addTo');
  await page.click('[data-a=newNote]');
  await expect(page.locator('.ptoast')).toContainText('Gamme · Do♯ dorien');
  await page.click('#addTo');
  await page.click('[data-a=newProgram]');
  const { notes } = await storedNotes(page);
  const staff = notes[0].blocks.find((b) => b.type === 'staff');
  expect(staff.ks).toBe(5);
  expect(staff.tr).toBe('Bb');
  expect(staff.items.filter((it) => !it.r)).toHaveLength(8);
  await expect.poll(async () => (await storedPractice(page)).programs[0]?.items[0]?.staff?.ks).toBe(5);

  // Settings kept; at random, ↻ draws another scale.
  await page.click('#back');
  await expect(page.locator('[data-sc=mode][data-v="1"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#scTr')).toHaveValue('Bb');
  await page.click('[data-sc=mode][data-v="-1"]');
  await page.click('[data-sc=tonic][data-v="-1"]');
  await page.click('#scGo');
  await expect(page.locator('#reroll')).toBeVisible();
  const first = await page.locator('.top-title').textContent();
  let other = first;
  for (let k = 0; k < 5 && other === first; k++) {
    await page.click('#reroll');
    other = await page.locator('.top-title').textContent();
  }
  expect(other).not.toBe(first);
  expect(errors).toEqual([]);
});
