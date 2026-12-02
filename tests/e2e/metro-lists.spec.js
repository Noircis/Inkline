// Metronome lists (2.23): make a list of presets, play it, steps change on their own,
// skip, stop and start again, quit.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors } from './helpers.js';

const sheet = (page) => page.locator('#metroSheet');

/** Sets the time signature from the shortcut menu of the meter page. */
async function meter(page, label) {
  await page.click('[data-page="meter"]');
  await page.selectOption('[data-k="shortcut"]', { label });
  await page.click('[data-m="back"]');
}

/** Saves the current settings as a preset, then goes back to the main page. */
async function savePreset(page, name) {
  await page.click('[data-m="presets"]');
  await page.fill('#mpSave input', name);
  await page.press('#mpSave input', 'Enter');
  await expect(page.locator('.mp-load span', { hasText: name })).toBeVisible();
  await page.click('[data-m="back"]');
}

test('lists: build, play, next step on its own, skip, stop and resume, quit', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('[data-metro-open]');
  // 300 BPM: drag the number up.
  const box = await page.locator('#mTempo').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 6 * 180, { steps: 20 });
  await page.mouse.up();
  await expect(page.locator('#mTempoVal')).toHaveText('300');
  await meter(page, '2/4');
  await savePreset(page, 'Deux');
  await meter(page, '3/4');
  await savePreset(page, 'Trois');

  // Lists tab, new list: the preset picker is open.
  await page.click('[data-m="presets"]');
  await page.click('[data-ltab="lists"]');
  await expect(page.locator('.mpreset')).toHaveCount(0);
  await page.click('[data-lnew]');
  await page.locator('[data-ladd]', { hasText: 'Deux' }).click();
  await page.click('[data-lpick]');
  await page.locator('[data-ladd]', { hasText: 'Trois' }).click();
  await expect(page.locator('.ml-step .ml-name')).toHaveText(['Deux', 'Trois']);
  await expect(page.locator('.ml-step .ml-meta').first()).toHaveText('♩ 300 · 2/4');
  // Reorder, then back.
  await page.click('[data-ldown="0"]');
  await expect(page.locator('.ml-step .ml-name')).toHaveText(['Trois', 'Deux']);
  await page.click('[data-lup="1"]');
  await expect(page.locator('.ml-step .ml-name')).toHaveText(['Deux', 'Trois']);
  // Durations: 4 bars each (2/4 at 300: 1.6 s).
  for (const i of [0, 1]) {
    await page.selectOption(`[data-lk="kind"][data-i="${i}"]`, 'bars');
    await page.selectOption(`[data-lk="n"][data-i="${i}"]`, '4');
  }
  // Rename.
  await page.click('[data-lren]');
  await page.fill('[data-lrename] input', 'Échauffement');
  await page.click('[data-lrename] button');
  await expect(page.locator('.ml-title h3')).toHaveText('Échauffement');

  // Back once: the lists page shows it.
  await page.click('[data-m="back"]');
  await expect(page.locator('.mp-load span')).toHaveText('Échauffement');
  await expect(page.locator('.mp-load small')).toHaveText('2 étapes · 8 mesures');
  await page.click('[data-lopen]');

  // Play: back on the main page, with the list's line.
  await page.click('.metro-play[data-lplay]');
  await expect(sheet(page).locator('h2')).toHaveText('Métronome');
  const line = page.locator('.ml-line');
  await expect(line).toBeVisible();
  await expect(page.locator('#mlPos')).toHaveText('1/2');
  await expect(page.locator('#mlCur')).toHaveText('Deux');
  await expect(page.locator('.metro-play')).toHaveClass(/on/);
  // The second step comes on its own, its time signature shown.
  await expect(page.locator('#mlPos')).toHaveText('2/2', { timeout: 5000 });
  await expect(page.locator('#mlCur')).toHaveText('Trois');
  await expect(page.locator('[data-page="meter"] .mitem-val')).toContainText('3/4');
  // End of the list: it stops.
  await expect(page.locator('.metro-play')).not.toHaveClass(/on/, { timeout: 5000 });

  // Start again from the first step, skip to the next one.
  await page.click('[data-lprev]');
  await expect(page.locator('#mlPos')).toHaveText('1/2');
  await page.click('.metro-play');
  await expect(page.locator('.metro-play')).toHaveClass(/on/);
  await page.click('[data-lnext]');
  await expect(page.locator('#mlPos')).toHaveText('2/2', { timeout: 3000 });
  // Stop, then Start: the same step again.
  await page.click('.metro-play');
  await expect(page.locator('.metro-play')).not.toHaveClass(/on/);
  await expect(page.locator('#mlPos')).toHaveText('2/2');
  await page.click('.metro-play');
  await expect(page.locator('.metro-play')).toHaveClass(/on/);
  await expect(page.locator('#mlPos')).toHaveText('2/2');
  // The mini-bar shows the step.
  await page.click('[data-m="close"]');
  await expect(page.locator('#metroMini .mm-step')).toHaveText('2/2');
  await page.click('[data-metro-open]');

  // Quit: the line goes, the metronome stops.
  await page.click('[data-lquit]');
  await expect(line).toHaveCount(0);
  await expect(page.locator('.metro-play')).not.toHaveClass(/on/);
  // Play from the lists page row.
  await page.click('[data-m="presets"]');
  await page.click('[data-ltab="lists"]');
  await page.click('.mpreset [data-lplay]');
  await expect(page.locator('#mlPos')).toHaveText('1/2');
  await expect(page.locator('.metro-play')).toHaveClass(/on/);
  await page.click('[data-lquit]');
  expect(errors).toEqual([]);
});
