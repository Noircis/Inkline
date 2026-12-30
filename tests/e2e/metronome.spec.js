// Metronome (2.11, sub-pages 2.13): sheet from any screen, mini-bar, level bars, time
// signatures, subdivisions, jazz modes, tap, presets; notes, blocks, polyrhythm (2.15).
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, collectErrors, storedNotes, longPress } from './helpers.js';

test.beforeEach(async ({ context }) => {
  // Spy: length (s) of each cycle rendered offline.
  await context.addInitScript(() => {
    window.__renders = [];
    const render = OfflineAudioContext.prototype.startRendering;
    OfflineAudioContext.prototype.startRendering = function () {
      window.__renders.push(this.length / this.sampleRate);
      return render.call(this);
    };
    // Spy: media elements played (the lock-screen loop).
    window.__mediaPlays = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.__mediaPlays++;
      return play.call(this);
    };
  });
});

const sheet = (page) => page.locator('#metroSheet');
const mini = (page) => page.locator('#metroMini');
/** Value of a tile, or of the line of a practice tool that is on. */
const row = (page, p) => page.locator(`[data-page="${p}"] .mitem-val, [data-work="${p}"] .mitem-val`);
const TOOLS = ['ramp', 'gap', 'poly', 'grouping'];

/** Opens a sub-page from the main page of the sheet. */
async function goPage(page, p) {
  await page.click(`[data-page="${TOOLS.includes(p) ? 'work' : p}"]`);
  if (TOOLS.includes(p)) await page.click(`[data-wtab="${p}"]`);
  await expect(sheet(page).locator('h2')).not.toHaveText('Métronome');
}

/** Taps a step button `n` times. */
async function steps(page, dir, n) {
  for (let i = 0; i < n; i++) await page.click(`[data-step="${dir}"]`);
}

test('from a note: bars, tempo, start, mini-bar, back closes the sheet', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'text');
  await page.fill('#titleIn', 'Gammes');
  await page.click('[data-metro-open]');
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).locator('h2')).toHaveText('Métronome');
  await expect(page.locator('#mTempoVal')).toHaveText('120');
  await expect(page.locator('#mMark')).toHaveText('Allegro');
  await expect(page.locator('[data-mbar]')).toHaveCount(4);
  await expect(page.locator('[data-mbar="0"]')).toHaveAttribute('aria-label', 'Pulsation 1, niveau 4');
  await expect(row(page, 'meter')).toHaveText('4/4');
  await expect(row(page, 'work')).toHaveText('Aucun');

  // Tap a bar: off, then on again at the same level.
  await page.click('[data-mbar="1"]');
  await expect(page.locator('[data-mbar="1"]')).toHaveClass(/off/);
  await page.click('[data-mbar="1"]');
  await expect(page.locator('[data-mbar="1"]')).toHaveAttribute('aria-label', 'Pulsation 2, niveau 3');
  await steps(page, 1, 5);
  await expect(page.locator('#mTempoVal')).toHaveText('125');

  await page.click('.metro-play');
  await expect(page.locator('.metro-play')).toHaveClass(/on/);
  await expect(page.locator('[data-mbar].on')).toHaveCount(1, { timeout: 3000 });

  // Collapse: the note is still there, the mini-bar plays on.
  await page.click('[data-m="close"]');
  await expect(sheet(page)).toBeHidden();
  await expect(mini(page)).toBeVisible();
  await expect(mini(page).locator('.mm-tempo')).toHaveText('♩ 125');
  await expect(page.locator('#titleIn')).toHaveValue('Gammes');
  await expect(mini(page).locator('.mm-dot.on')).toHaveCount(1, { timeout: 3000 });

  // Android back: from a sub-page to the main page, then the sheet closes.
  await page.click('[data-m="open"]');
  await goPage(page, 'sound');
  await page.goBack();
  await expect(sheet(page).locator('h2')).toHaveText('Métronome');
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('#titleIn')).toHaveValue('Gammes');

  // The mini-bar follows the navigation, and stops the metronome.
  await page.click('#back');
  await expect(page.locator('#newNote')).toBeVisible();
  await expect(mini(page)).toBeVisible();
  await mini(page).locator('[data-m="plus"]').click();
  await expect(mini(page).locator('.mm-tempo')).toHaveText('♩ 126');
  await mini(page).locator('[data-m="stop"]').click();
  await expect(mini(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test('time signature page: menus, groups, shortcuts, tempo unit', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await goPage(page, 'meter');
  await page.selectOption('[data-k="num"]', '15');
  await page.selectOption('[data-k="den"]', '16');
  await expect(page.locator('[data-mbar]')).toHaveCount(15);
  const groups = page.locator('[data-k="groups"]:checked');
  await expect(groups).toHaveValue('4+4+4+3');
  await expect(page.locator('.mgrp')).toHaveCount(4);
  await expect(page.locator('[data-k="shortcut"]:checked')).toHaveCount(0);
  // A group starts on pulse 3: the first one is split, then joined again.
  await page.click('[data-mbar="2"]');
  await page.check('[data-k="cut"]');
  await expect(groups).toHaveValue('2+2+4+4+3');
  await page.uncheck('[data-k="cut"]');
  await expect(groups).toHaveValue('4+4+4+3');

  // Shortcut 6/8: two groups of 3, the tempo counts dotted quarters.
  await page.locator('.mchips label', { hasText: '6/8' }).click();
  await expect(page.locator('[data-mbar]')).toHaveCount(6);
  await expect(page.locator('input[data-k="unit"][value="group"]')).toBeChecked();
  await page.click('[data-m="back"]');
  await expect(row(page, 'meter')).toHaveText('6/8');
  await expect(page.locator('.dial .un')).toHaveText('♩.');
  await goPage(page, 'subdiv');
  await expect(page.locator('[data-k="subdiv"]')).toHaveCount(0); // no subdivision in /8
});

test('subdivision page: per-click bars and swing; jazz once per bar with silences 1 + 1', async ({
  page,
}) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await goPage(page, 'subdiv');
  await expect(page.locator('[data-k="subdiv"]')).toHaveCount(7);
  await expect(page.locator('[data-k="subdiv"][value="5"]')).toHaveAttribute('aria-label', 'Quintolets');
  await expect(page.locator('[data-k="swing"]')).toHaveCount(0);
  await page.check('[data-k="subdiv"][value="16"]');
  await expect(page.locator('[data-msubbar]')).toHaveCount(12);
  await page.check('[data-k="subdiv"][value="7"]');
  await expect(page.locator('[data-msubbar]')).toHaveCount(24);
  await page.check('[data-k="subdiv"][value="8"]');
  await page.locator('[data-k="swing"]').fill('75');
  await expect(page.locator('#mSwingVal')).toHaveText('pointé');
  await page.locator('[data-k="swing"]').fill('67');
  await expect(page.locator('#mSwingVal')).toHaveText('ternaire');
  await page.click('[data-m="back"]');
  await expect(row(page, 'subdiv')).toHaveText('Swing');

  await goPage(page, 'meter');
  await page.check('input[data-k="jazz"][value="once"]');
  await expect(page.locator('[data-k="twoBars"]')).toHaveCount(0); // now in Silences
  await page.click('[data-m="back"]');
  await expect(page.locator('[data-mbar].off')).toHaveCount(3);
  await goPage(page, 'gap');
  await page.check('input[data-k="gapMode"][value="bars"]');
  await page.selectOption('[data-k="gap.on"]', '1');
  await page.selectOption('[data-k="gap.off"]', '1');
  await page.click('[data-m="back"]');
  await expect(row(page, 'gap')).toHaveText('1 + 1');
  await page.click('.metro-play');
  // Two bars of 4/4 at 120: a 4 s cycle.
  await expect.poll(() => page.evaluate(() => window.__renders.at(-1))).toBeGreaterThan(4);
  await expect(page.locator('#mBeats.silent-bar')).toHaveCount(1, { timeout: 6000 });
  await page.click('.metro-play');
});

test('slide on a bar: the level snaps to the steps 0 to 4', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  const bar = page.locator('[data-mbar="0"]');
  const box = await bar.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 45, { steps: 5 }); // 3 steps down
  await page.mouse.up();
  await expect(bar).toHaveAttribute('aria-label', 'Pulsation 1, niveau 1');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 200, { steps: 5 });
  await page.mouse.up();
  await expect(bar).toHaveAttribute('aria-label', 'Pulsation 1, niveau 0');
  await expect(bar).toHaveClass(/off/);
});

test('jazz 2 and 4 only in even x/4; sound and options; settings survive a reload', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await goPage(page, 'meter');
  await page.check('input[data-k="jazz"][value="24"]');
  await page.click('[data-m="back"]');
  await expect(page.locator('[data-mbar].off')).toHaveCount(2);
  await goPage(page, 'meter');
  await page.selectOption('[data-k="num"]', '3');
  await page.click('[data-m="back"]');
  await goPage(page, 'meter');
  await expect(page.locator('input[data-k="jazz"][value="24"]')).toHaveCount(0);
  await page.click('[data-m="back"]');
  await goPage(page, 'meter');
  await page.selectOption('[data-k="num"]', '4');
  await page.click('[data-m="back"]');
  await goPage(page, 'meter');
  await page.check('input[data-k="jazz"][value="24"]');
  await page.click('[data-m="back"]');
  await goPage(page, 'sound');
  await page.check('input[data-k="sound"][value="wood"]');
  await page.click('[data-m="back"]');
  await goPage(page, 'options');
  await page.check('input[data-k="flash"]');
  await page.click('[data-m="back"]');
  await steps(page, -1, 5);
  await page.reload();
  await page.click('[data-metro-open]');
  await expect(page.locator('#mTempoVal')).toHaveText('115');
  await expect(page.locator('[data-mbar].off')).toHaveCount(2);
  await expect(row(page, 'sound')).toHaveText('Bois');
  await goPage(page, 'options');
  await expect(page.locator('input[data-k="flash"]')).toBeChecked();
});

test('TAP button, tap on the number, drag on the number, hold +', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  const tap = page.locator('[data-m="tap"]');
  for (let i = 0; i < 4; i++) {
    await tap.dispatchEvent('pointerdown');
    if (i < 3) await page.waitForTimeout(500);
  }
  let bpm = Number(await page.locator('#mTempoVal').textContent());
  expect(bpm).toBeGreaterThan(105);
  expect(bpm).toBeLessThan(125);

  const box = await page.locator('#mTempo').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  // Taps on the number: tap tempo (here about 75 BPM).
  await page.waitForTimeout(2100);
  for (let i = 0; i < 4; i++) {
    await page.mouse.click(x, y);
    if (i < 3) await page.waitForTimeout(800);
  }
  bpm = Number(await page.locator('#mTempoVal').textContent());
  expect(bpm).toBeGreaterThan(65);
  expect(bpm).toBeLessThan(80);
  // Drag up: faster.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 60, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#mTempoVal')).toHaveText(String(bpm + 10));
  // Hold +: one step, then steps of 5.
  const plus = page.locator('[data-step="1"]');
  const pb = await plus.boundingBox();
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  const after = Number(await page.locator('#mTempoVal').textContent());
  expect(after - (bpm + 10)).toBeGreaterThanOrEqual(6);
});

test('presets: save, load, rename, delete', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await steps(page, -1, 5);
  await goPage(page, 'meter');
  await page.check('input[data-k="jazz"][value="24"]');
  await page.click('[data-m="back"]');
  await page.click('[data-m="presets"]');
  await expect(page.locator('.mpreset')).toHaveCount(0);
  await page.fill('#mpSave input', 'Donna Lee');
  await page.press('#mpSave input', 'Enter');
  await expect(page.locator('.mp-load span')).toHaveText('Donna Lee');
  await expect(page.locator('.mp-load small')).toHaveText('♩ 115 · 4/4 · 2 et 4');

  await page.click('[data-m="back"]');
  await steps(page, 1, 3);
  await page.click('[data-m="presets"]');
  await page.click('.mp-load');
  // Loading goes back to the main page.
  await expect(sheet(page).locator('h2')).toHaveText('Métronome');
  await expect(page.locator('#mTempoVal')).toHaveText('115');

  await page.click('[data-m="presets"]');
  await page.click('[data-edit]');
  await page.fill('[data-rename] input', 'Donna Lee rapide');
  await page.click('[data-rename] button');
  await expect(page.locator('.mp-load span')).toHaveText('Donna Lee rapide');
  await page.reload();
  await page.click('[data-metro-open]');
  await page.click('[data-m="presets"]');
  await expect(page.locator('.mp-load span')).toHaveText('Donna Lee rapide');
  await page.click('[data-del]');
  await expect(page.locator('.mpreset')).toHaveCount(1); // first tap arms the button
  await page.click('[data-del]');
  await expect(page.locator('.mpreset')).toHaveCount(0);
});

test('one tempo at a time: a practice playback stops the metronome', async ({ page }) => {
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goPlacements');
  await page.click('[data-metro-open]');
  await page.click('.metro-play');
  await page.click('[data-m="close"]');
  await expect(mini(page)).toBeVisible();
  await page.locator('[data-play]').first().click();
  await expect(mini(page)).toBeHidden();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('metronome in English', async ({ page }) => {
    await openApp(page);
    await page.click('[data-metro-open]');
    await expect(sheet(page).locator('h2')).toHaveText('Metronome');
    await expect(page.locator('[data-page="meter"] .mitem-lbl')).toHaveText('Meter');
    await expect(page.locator('.metro-play')).toHaveAttribute('aria-label', 'Start');
    await expect(page.locator('[data-m="tap"]')).toHaveText('TAP');
    await page.click('[data-m="presets"]');
    await expect(page.locator('#mpSave button')).toHaveText('Save');
  });
});

test('random silences: bars rendered ahead, chunk after chunk; lights in grey', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await steps(page, 1, 5); // 125
  await goPage(page, 'gap');
  await page.check('input[data-k="gapMode"][value="random"]');
  await page.selectOption('[data-k="gap.pct"]', '90');
  await page.click('[data-m="back"]');
  await expect(row(page, 'gap')).toHaveText('90 %');
  await expect(page.locator('[data-work="gap"] small')).toHaveText('Hasard');
  await page.click('.metro-play');
  // 12 s ahead in chunks of about 4 s: several renders, none of them a loop.
  await expect.poll(() => page.evaluate(() => window.__renders.length)).toBeGreaterThan(2);
  await expect(page.locator('#mBeats.silent-bar')).toHaveCount(1, { timeout: 5000 });
  // A change while streaming: playback goes on (from the next bar line).
  await page.click('[data-mbar="0"]');
  await expect(page.locator('[data-mbar].on')).toHaveCount(1, { timeout: 4000 });
  await page.click('.metro-play');
  await expect(page.locator('.metro-play')).not.toHaveClass(/on/);
});

test('random silences click by click: chosen, kept, shown click by click on the lights', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await steps(page, -1, 60);
  await goPage(page, 'gap');
  await expect(page.locator('[data-k="gapPer"]')).toHaveCount(0);
  await page.check('input[data-k="gapMode"][value="random"]');
  await expect(page.locator('[data-k="gapPer"][value="pulse"]')).toBeChecked();
  await expect(page.locator('.mscroll')).toContainText('Pulsations coupées');
  await page.check('[data-k="gapPer"][value="click"]');
  await expect(page.locator('.mscroll')).toContainText('Clics coupés');
  // No subdivision yet: said, and the main page stays as it was.
  await expect(page.locator('.mscroll')).toContainText('Pas de subdivision active');
  await page.selectOption('[data-k="gap.pct"]', '50');
  await page.click('[data-m="back"]');
  await expect(page.locator('[data-work="gap"] small')).toHaveText('Hasard');
  await goPage(page, 'subdiv');
  await page.check('[data-k="subdiv"][value="16"]');
  await page.click('[data-m="back"]');
  await expect(page.locator('[data-work="gap"] small')).toHaveText('Hasard, par clic');
  await page.reload();
  await page.click('[data-metro-open]');
  await goPage(page, 'gap');
  await expect(page.locator('[data-k="gapPer"][value="click"]')).toBeChecked();
  await expect(page.locator('.mscroll')).not.toContainText('Pas de subdivision active');
  await page.click('[data-m="back"]');

  // Within one pulse, some clicks are lit in grey and others not: on the dial, then on the page.
  const mixed = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const seen = {};
          const end = performance.now() + 9000;
          const watch = () => {
            const el = document.querySelector('[data-click].on');
            if (el) {
              const beat = el.dataset.click.split('.')[0];
              (seen[beat] ||= new Set()).add(el.classList.contains('cut'));
              if (seen[beat].size === 2) return done(true);
            }
            if (performance.now() > end) return done(false);
            requestAnimationFrame(watch);
          };
          watch();
        }),
    );
  await page.click('.metro-play');
  expect(await mixed()).toBe(true);
  await goPage(page, 'subdiv');
  expect(await mixed()).toBe(true);
  await page.click('.metro-play');
  await expect(page.locator('.cut')).toHaveCount(0);
});

test('tempo ramp: the number follows, then the metronome stops at the end', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await goPage(page, 'meter');
  await page.locator('.mchips label', { hasText: '2/4' }).click();
  await page.click('[data-m="back"]');
  // 300 BPM: drag the number up.
  const box = await page.locator('#mTempo').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 6 * 180, { steps: 20 });
  await page.mouse.up();
  await expect(page.locator('#mTempoVal')).toHaveText('300');
  await goPage(page, 'ramp');
  await page.check('[data-k="rampOn"]');
  await page.selectOption('[data-k="ramp.to"]', '320');
  await page.selectOption('[data-k="ramp.step"]', '10');
  await page.selectOption('[data-k="ramp.every"]', '1');
  await page.selectOption('[data-k="ramp.end"]', 'stop');
  await expect(page.locator('.mhint').last()).toHaveText('300 → 320 en 3 mesures');
  await page.click('[data-m="back"]');
  await expect(row(page, 'ramp')).toHaveText('300 → 320');
  await expect(page.locator('#mRampFill')).toHaveCount(1);
  await page.click('.metro-play');
  await expect(page.locator('#mTempoVal')).toHaveText('320', { timeout: 4000 });
  // Three bars of 2/4 (about 1.2 s), then it stops; the tempo is back at the start.
  await expect(page.locator('.metro-play')).not.toHaveClass(/on/, { timeout: 5000 });
  await expect(page.locator('#mTempoVal')).toHaveText('300');
});

test('block button, long press: metronome at the tempo, time signature and swing of the block; Undo', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'staff');
  await page.selectOption('.block.active [data-f="time"]', '6/8');
  await page.fill('.block.active [data-f="tempo"]', '90');
  await page.locator('.block.active [data-f="tempo"]').blur();
  // Long press on the block button, then "Metronome at this tempo" (2.33).
  await longPress(page, '.block.active [data-metro-block]');
  await page.click('[data-a="open"]');
  await expect(sheet(page)).toBeVisible();
  await expect(page.locator('.mbanner span')).toHaveText('Réglé d’après le bloc');
  // 6/8 at ♩ = 90: ♩. = 60.
  await expect(page.locator('#mTempoVal')).toHaveText('60');
  await expect(row(page, 'meter')).toHaveText('6/8');
  await page.click('[data-m="undo"]');
  await expect(page.locator('.mbanner')).toHaveCount(0);
  await expect(page.locator('#mTempoVal')).toHaveText('120');
  await expect(row(page, 'meter')).toHaveText('4/4');
  await page.click('[data-m="close"]');

  // A Medium Swing chart: eighths at 67 %.
  await page.click('[data-add=grid]');
  await longPress(page, '.block.active [data-metro-block]');
  await page.click('[data-a="open"]');
  await expect(page.locator('#mTempoVal')).toHaveText('120');
  await expect(row(page, 'subdiv')).toHaveText('Swing');
  expect(errors).toEqual([]);
});

test('save to the note, loaded when opened from that note again', async ({ page }) => {
  await openApp(page);
  await newNoteWith(page, 'text');
  await page.fill('#titleIn', 'Gammes');
  await page.click('[data-metro-open]');
  await expect(page.locator('[data-m="targetSave"]')).toHaveText('Enregistrer dans la note');
  await steps(page, 1, 5); // 125
  await page.click('[data-m="targetSave"]');
  await expect(page.locator('.mnote-ok')).toHaveText('✓ Enregistré dans la note');
  await steps(page, 1, 1);
  await expect(page.locator('[data-m="targetSave"]')).toHaveText('Mettre à jour la note');
  await steps(page, -1, 1);
  await expect(page.locator('.mnote-ok')).toBeVisible();
  await page.click('[data-m="close"]');
  await page.goBack(); // home
  await page.locator('#newNote').waitFor();
  // Elsewhere, another tempo; no note, no save button.
  await page.click('[data-metro-open]');
  await expect(page.locator('.mnote')).toHaveCount(0);
  await steps(page, -1, 35); // 90
  await page.click('[data-m="close"]');
  // Back in the note: its settings come back.
  await page.locator('.card', { hasText: 'Gammes' }).click();
  await page.click('[data-metro-open]');
  await expect(page.locator('.mbanner span')).toHaveText('Réglé d’après la note');
  await expect(page.locator('#mTempoVal')).toHaveText('125');
  await page.click('[data-m="undo"]');
  await expect(page.locator('#mTempoVal')).toHaveText('90');
  await expect
    .poll(async () => (await storedNotes(page)).notes.find((n) => n.title === 'Gammes').metro.tempo)
    .toBe(125);
  // Remove it from the note.
  await page.click('[data-m="targetForget"]');
  await page.click('[data-m="targetForget"]'); // confirm
  await expect(page.locator('[data-m="targetSave"]')).toHaveText('Enregistrer dans la note');
});

test('polyrhythm: 3 over 2 bars, its lights, a longer cycle; lock-screen loop', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('[data-metro-open]');
  await expect(page.locator('[data-work]')).toHaveCount(0);
  await goPage(page, 'poly');
  await page.check('[data-k="polyOn"]');
  await page.selectOption('[data-k="poly.bars"]', '2');
  await expect(page.locator('[data-mpolybar]')).toHaveCount(3);
  await page.selectOption('[data-k="poly.n"]', '5');
  await expect(page.locator('[data-mpolybar]')).toHaveCount(5);
  await page.click('[data-mpolybar="1"]');
  await page.check('[data-k="level"][value="0"]');
  await expect(page.locator('[data-mpolybar="1"]')).toHaveClass(/off/);
  await expect(page.locator('.mhint').last()).toContainText('5:8');
  await page.click('[data-m="back"]');
  await expect(row(page, 'poly')).toHaveText('5:8');
  await expect(page.locator('#mPoly .mpoly-dot')).toHaveCount(5);
  await page.click('.metro-play');
  await expect(page.locator('#mPoly .mpoly-dot.on')).toHaveCount(1, { timeout: 3000 });
  // Two bars of 4/4 at 120 (4 s), plus the tail.
  await expect
    .poll(() => page.evaluate(() => window.__renders.some((d) => Math.abs(d - 4.4) < 0.01)))
    .toBe(true);
  expect(await page.evaluate(() => window.__mediaPlays)).toBeGreaterThan(0);
  await page.click('.metro-play');
  expect(errors).toEqual([]);
});

for (const [num, den] of [
  [7, 8],
  [12, 8],
  [32, 16],
])
  test(`mini-bar in ${num}/${den}: every button stays on a narrow screen`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openApp(page);
    await page.click('[data-metro-open]');
    await goPage(page, 'meter');
    await page.selectOption('[data-k="den"]', String(den));
    await page.selectOption('[data-k="num"]', String(num));
    await page.click('[data-m="back"]');
    await page.click('.metro-play');
    await page.click('[data-m="close"]');
    await expect(mini(page).locator('.mm-dot')).toHaveCount(num);
    for (const m of ['open', 'minus', 'plus', 'stop']) {
      const box = await mini(page).locator(`[data-m="${m}"]`).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
    await mini(page).locator('[data-m="stop"]').click();
    await expect(mini(page)).toBeHidden();
  });

test('dial: +5 and −5, the header during a drag, the pulses and the tempo from the keyboard', async ({
  page,
}) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  const val = page.locator('#mTempoVal');
  await page.locator('#mUp').click();
  await expect(val).toHaveText('125');
  await expect(page.locator('#mUp')).toHaveText('130');
  await page.locator('#mDown').click();
  await page.locator('#mDown').click();
  await expect(val).toHaveText('115');
  // Drag: the header shows the tempo, then the title again.
  const box = await page.locator('#mTempo').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 30, { steps: 5 });
  await expect(page.locator('.mlive')).toBeVisible();
  await expect(page.locator('#mLive')).toHaveText('120');
  await expect(page.locator('#mLiveMark')).toHaveText('Allegro');
  await page.mouse.up();
  await expect(page.locator('.mlive')).toBeHidden();
  await page.locator('[data-mbar="3"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-mbar="3"]')).toHaveClass(/off/);
});

test('dial: the ring of clicks follows the subdivision, a muted click is empty', async ({ page }) => {
  await openApp(page);
  await page.click('[data-metro-open]');
  await expect(page.locator('[data-click]')).toHaveCount(0);
  await steps(page, -1, 60);
  await goPage(page, 'subdiv');
  await page.check('[data-k="subdiv"][value="3"]');
  await page.click('[data-msubbar="0"]');
  await page.check('[data-k="level"][value="0"]');
  await expect(page.locator('[data-msubbar="0"]')).toHaveClass(/off/);
  await page.click('[data-m="back"]');
  await expect(page.locator('[data-click]')).toHaveCount(12);
  await expect(page.locator('[data-click="0.1"]')).toHaveClass(/off/);
  await page.click('.metro-play');
  // The clicks light one by one, in order, except when a frame is late.
  await page.evaluate(() => {
    window.__lit = [];
    const watch = () => {
      const on = [...document.querySelectorAll('[data-click].on')].map((el) => el.dataset.click).join();
      if (on && on !== window.__lit.at(-1)) window.__lit.push(on);
      requestAnimationFrame(watch);
    };
    watch();
  });
  await expect.poll(() => page.evaluate(() => window.__lit.length), { timeout: 8000 }).toBeGreaterThan(8);
  const lit = await page.evaluate(() => window.__lit);
  const order = lit.map((c) => c.split('.').map(Number)).map(([i, k]) => 3 * i + k);
  order.slice(1).forEach((v, n) => expect((v - order[n] + 12) % 12, lit.join(' ')).toBeLessThanOrEqual(2));
  expect(new Set(order.map((v) => v % 3)).size).toBe(3);
  await page.click('.metro-play');
});

for (const [w, h] of [
  [390, 844],
  [360, 640],
])
  test(`main page at ${w}×${h}: tempo and Start on the screen in every state`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openApp(page);
    await newNoteWith(page, 'text');
    const check = async () => {
      for (const sel of [
        '#mTempoVal',
        '.metro-play',
        '[data-m="tap"]',
        '[data-step="1"]',
        '[data-step="-1"]',
      ]) {
        const box = await page.locator(sel).boundingBox();
        expect(box.y, sel).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, sel).toBeLessThanOrEqual(h);
        expect(box.x + box.width, sel).toBeLessThanOrEqual(w);
        if (sel !== '#mTempoVal') expect(Math.min(box.width, box.height), sel).toBeGreaterThanOrEqual(44);
      }
      const stage = page.locator('.metro-stage');
      expect(await stage.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    };
    await page.click('[data-metro-open]');
    await check();
    await goPage(page, 'ramp');
    await page.check('[data-k="rampOn"]');
    await page.click('[data-wtab="gap"]');
    await page.check('input[data-k="gapMode"][value="bars"]');
    await page.click('[data-wtab="poly"]');
    await page.check('[data-k="polyOn"]');
    await page.goBack(); // the three tools are one page
    await expect(row(page, 'work')).toHaveText('3 actifs');
    await expect(page.locator('[data-work]')).toHaveCount(3);
    await check();
    await page.click('.metro-play');
    await check();
    await page.click('.metro-play');
  });

test('sub-pages: the tempo and Start stay, a volume is chosen then set, a click keeps the place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openApp(page);
  await page.click('[data-metro-open]');
  for (const p of ['meter', 'subdiv', 'sound', 'ramp', 'gap', 'poly', 'grouping', 'options']) {
    await goPage(page, p);
    for (const sel of ['#mTempoVal', '.metro-play', '[data-m="tap"]', '[data-m="back"]']) {
      const box = await page.locator(sel).boundingBox();
      expect(box.y, `${p} ${sel}`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${p} ${sel}`).toBeLessThanOrEqual(640);
    }
    expect(await page.locator('.mscroll').evaluate((el) => el.scrollWidth - el.clientWidth), p).toBe(0);
    await page.click('[data-m="back"]');
  }
  // The volume of beat 2; muted, it comes back at its level.
  await goPage(page, 'meter');
  await page.click('[data-mbar="1"]');
  await expect(page.locator('.mblk-top', { hasText: 'Volume du temps 2' })).toBeVisible();
  await page.locator('.mscroll').evaluate((el) => el.scrollTo(0, 9999));
  const top = await page.locator('.mscroll').evaluate((el) => el.scrollTop);
  expect(top).toBeGreaterThan(50);
  await page.check('[data-k="level"][value="1"]');
  await expect(page.locator('[data-mbar="1"]')).toHaveAttribute('aria-label', 'Pulsation 2, niveau 1');
  await page.check('[data-k="level"][value="0"]');
  expect(await page.locator('.mscroll').evaluate((el) => el.scrollTop)).toBe(top);
  // The tempo and Start work from here.
  await steps(page, 1, 2);
  await expect(page.locator('#mTempoVal')).toHaveText('122');
  await page.click('.metro-play');
  await expect(page.locator('#mBeats .on')).toHaveCount(1, { timeout: 3000 });
  await page.click('.metro-play');
  // The presets take the place of the page: back returns to the dial.
  await page.click('[data-m="presets"]');
  await expect(page.locator('#mpSave')).toBeVisible();
  await page.goBack();
  await expect(sheet(page).locator('h2')).toHaveText('Métronome');
  await page.click('[data-mbar="1"]');
  await expect(page.locator('[data-mbar="1"]')).toHaveAttribute('aria-label', 'Pulsation 2, niveau 1');
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
});

for (const [w, h] of [
  [1440, 900],
  [820, 1180],
  [844, 390],
  [640, 360],
])
  test(`wide screen ${w}×${h}: the dial and the settings side by side`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await openApp(page);
    await page.click('[data-metro-open]');
    const check = async () => {
      for (const sel of ['#mTempoVal', '.metro-play', '[data-m="tap"]', '.mpanel h2', '[data-page="work"]']) {
        const box = await page.locator(sel).boundingBox();
        expect(box.y, sel).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, sel).toBeLessThanOrEqual(h);
        expect(box.x + box.width, sel).toBeLessThanOrEqual(w);
      }
      for (const sel of ['.mscroll', '.metro-stage'])
        expect(await page.locator(sel).evaluate((el) => el.scrollWidth - el.clientWidth), sel).toBe(0);
    };
    const title = page.locator('.mpanel h2');
    // The time signature is open from the start: nothing to close.
    await expect(title).toHaveText('Mesure');
    await expect(page.locator('[data-m="back"]')).toHaveCount(0);
    await check();
    await page.click('[data-page="meter"]');
    await expect(title).toHaveText('Mesure');
    // The tiles replace the panel; back returns to the first one, whatever was seen.
    for (const [p, name] of [
      ['subdiv', 'Subdivision'],
      ['sound', 'Son'],
      ['work', 'Travail'],
    ]) {
      await page.click(`.mtile[data-page="${p}"]`);
      await expect(title).toHaveText(name);
      await expect(page.locator('.mtile[aria-current]')).toHaveAttribute('data-page', p);
      await check();
    }
    await page.goBack();
    await expect(title).toHaveText('Mesure');
    // Dial and panel show the same volume.
    await page.locator('.mbar[data-mbar="1"]').click();
    await page.check('[data-k="level"][value="0"]');
    await expect(page.locator('.sg[data-mbar="1"]')).toHaveClass(/off/);
    await page.click('.metro-play');
    await expect(page.locator('.sg.on')).toHaveCount(1, { timeout: 3000 });
    await page.click('.metro-play');
    // A list, two pages deep, then turned to a narrow screen.
    await page.click('[data-m="presets"]');
    await page.click('[data-ltab="lists"]');
    await page.click('[data-lnew]');
    await expect(title).toHaveText('Liste');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.mtop')).toBeVisible();
    await expect(title).toHaveText('Liste');
    await page.goBack();
    await expect(page.locator('[data-lnew]')).toBeVisible();
    await page.goBack();
    await expect(page.locator('.mtiles')).toBeVisible();
    await page.goBack();
    await expect(sheet(page)).toBeHidden();
    expect(errors).toEqual([]);
  });
