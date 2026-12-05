// Ear training, fixed bass (2.32): path, modes, quiz, singing with and without the microphone.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors, seedStorage } from './helpers.js';

/** Opens the fixed bass from the practice home. */
async function openBass(page) {
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goBass');
  await expect(page.locator('.top-title')).toHaveText('Basse fixe');
}

const meta = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('inkline-meta') || '{}'));

test('the Ear section: fixed bass between the intervals and the chords', async ({ page }) => {
  await openApp(page);
  await page.click('#trainBtn');
  const rows = page.locator('.opt-row', { has: page.locator('small') });
  const texts = await rows.allTextContents();
  const at = (s) => texts.findIndex((x) => x.startsWith(s));
  expect(at('Intervalles')).toBeLessThan(at('Basse fixe'));
  expect(at('Basse fixe')).toBeLessThan(at('Accords'));
});

test('recognize: level 1, answers R and 5, a series, best score and results kept', async ({ page }) => {
  const errors = collectErrors(page);
  await openBass(page);
  // Defaults: level 1, sing.
  await expect(page.locator('[data-level="1"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('[data-key="mode"][data-v="1"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('[data-key="mode"][data-v="2"]'); // recognize
  await expect(page.locator('[data-key="answer"]')).toHaveCount(2);
  await expect(page.locator('[data-key="mic"]')).toHaveCount(0);
  await page.click('#bassGo');

  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.top-title')).toHaveText(`Question ${i} / 10`);
    await expect(page.locator('.bass-name')).toHaveText('Basse : Do');
    await expect(page.locator('.ear-ans')).toHaveText(['F', '5']);
    // The verdict is read in the page right at the answer: a right answer
    // moves on by itself after a second, which a busy machine may miss.
    const verdict = await page
      .locator('.ear-ans')
      .first()
      .evaluate((b) => {
        b.click();
        return document.querySelector('#earVerdict').textContent;
      });
    expect(verdict).toMatch(/^(Juste|C'était) : (C|F\/C) · Do = (fondamentale|quinte)$/);
    if (verdict.startsWith("C'était")) await page.click('#earNext');
  }
  await expect(page.locator('.top-title')).toHaveText('Série terminée');
  await expect(page.locator('.ear-total')).toHaveText(/^\d+ sur 10$/);
  const m = await meta(page);
  expect(m.earBass.mode).toBe('recognize');
  expect(m.earBassStats.R.asked + m.earBassStats['5'].asked).toBe(10);
  expect(m.earBassBest.recognize[1]).toBeGreaterThanOrEqual(0);
  await page.click('#earSettings');
  await expect(page.locator('[data-level="1"] .dict-best')).toHaveText(/★ \d+ %/);
  await expect(page.locator('.bass-rates .ear-chip')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('recognize by chord: twelve roots, the right one marked', async ({ page, context }) => {
  await seedStorage(context, {
    'inkline-meta': { earBass: { level: 3, mode: 'recognize', answer: 'chord' } },
  });
  await openBass(page);
  await page.click('#bassGo');
  await expect(page.locator('.ear-ans')).toHaveCount(12);
  await expect(page.locator('.bass-prompt')).toHaveText('Quel accord sur Do ?');
  // The right root of a Δ7 with C in the bass: C, A♭, F or D♭.
  await page.locator('.ear-ans').nth(2).click(); // D: always wrong
  await expect(page.locator('.ear-ans.wrong')).toHaveText('D');
  await expect(page.locator('.ear-ans.right')).toHaveText(/^(C|A♭|F|D♭)$/);
  await expect(page.locator('#earNext')).toBeVisible();
});

test('sing without the microphone: a series over C, symbols hidden, check, then I had it', async ({
  page,
  context,
}) => {
  const errors = collectErrors(page);
  await seedStorage(context, { 'inkline-meta': { earBass: { level: 3, mode: 'sing', mic: false } } });
  await openBass(page);
  await expect(page.locator('[data-key="series"]')).toHaveCount(0);
  await page.click('#bassGo');
  await expect(page.locator('.top-title')).toHaveText('Série 1 / 1');
  await expect(page.locator('.bass-name')).toHaveText('Basse : Do');
  await expect(page.locator('.bass-row')).toHaveCount(4);
  await expect(page.locator('.bass-sym')).toHaveText(['?', '?/C', '?/C', '?/C']);
  await expect(page.locator('.bass-row.cur')).toHaveAttribute('data-row', '0');
  await expect(page.locator('#bassTuner')).toBeHidden();
  await expect(page.locator('#bassHelp')).toBeVisible();
  // First chord: checked, I had it.
  await page.click('#bassCheck');
  await expect(page.locator('#earVerdict')).toHaveText('CΔ7 · Do = fondamentale');
  await expect(page.locator('.bass-row').first().locator('.bass-slot')).toHaveText(['Do', 'Mi', 'Sol', 'Si']);
  await page.click('#bassHad');
  await expect(page.locator('.bass-row.cur')).toHaveAttribute('data-row', '1');
  await expect(page.locator('.bass-mark').first()).toHaveText('✓');
  await expect(page.locator('.bass-sym').first()).toHaveText('CΔ7');
  // Second: help used, then "I had it": counted as missed.
  await page.click('#bassHelp');
  await page.click('#bassCheck');
  await expect(page.locator('#earVerdict')).toHaveText('A♭Δ7/C · Do = tierce');
  await expect(page.locator('.bass-row').nth(1).locator('.bass-slot')).toHaveText([
    'Do',
    'Mi♭',
    'Sol',
    'La♭',
  ]);
  await page.click('#bassHad');
  await expect(page.locator('.bass-mark').nth(1)).toHaveText('');
  for (let i = 0; i < 2; i++) {
    await page.click('#bassCheck');
    await page.click('#bassMissed');
  }
  await expect(page.locator('#earVerdict')).toHaveText('Série terminée : 1 sur 4');
  await expect(page.locator('.bass-sym')).toHaveText(['CΔ7', 'A♭Δ7/C', 'FΔ7/C', 'D♭Δ7/C']);
  await expect(page.locator('#bassListen')).toBeVisible();
  await page.click('#earStop');
  await expect(page.locator('.top-title')).toHaveText('Série terminée');
  await expect(page.locator('.ear-total')).toHaveText('1 sur 4');
  const m = await meta(page);
  expect(m.earBassStats).toMatchObject({ R: { asked: 1, right: 1 }, 3: { asked: 1, right: 0 } });
  expect(m.earBassBest.sing[3]).toBe(25);
  expect(errors).toEqual([]);
});

test('sing: one series per quality of the level, next series', async ({ page, context }) => {
  await seedStorage(context, { 'inkline-meta': { earBass: { level: 6, mode: 'sing', mic: false } } });
  await openBass(page);
  await page.click('#bassGo');
  await expect(page.locator('.top-title')).toHaveText('Série 1 / 3');
  await expect(page.locator('.bass-prompt')).toContainText('majeur 7');
  for (let i = 0; i < 4; i++) {
    await page.click('#bassCheck');
    await page.click('#bassMissed');
  }
  await page.click('#bassNextSeries');
  await expect(page.locator('.top-title')).toHaveText('Série 2 / 3');
  await expect(page.locator('.bass-prompt')).toContainText('mineur 7');
  await expect(page.locator('.bass-sym')).toHaveText(['?', '?/C', '?/C', '?/C']);
});

test('imitate: the chords shown from the start, Next goes on, no results kept', async ({ page, context }) => {
  await seedStorage(context, { 'inkline-meta': { earBass: { level: 3, mode: 'imitate', mic: false } } });
  await openBass(page);
  await page.click('#bassGo');
  await expect(page.locator('.bass-sym')).toHaveText(['CΔ7', 'A♭Δ7/C', 'FΔ7/C', 'D♭Δ7/C']);
  await expect(page.locator('.bass-row').first().locator('.bass-slot')).toHaveText(['Do', 'Mi', 'Sol', 'Si']);
  await page.click('#bassSkip');
  await expect(page.locator('.bass-row.cur')).toHaveAttribute('data-row', '1');
  expect((await meta(page)).earBassStats).toBeUndefined();
});

test('free level: qualities and positions, one quality and two positions at least', async ({ page }) => {
  await openBass(page);
  await page.click('[data-level="0"]');
  await expect(page.locator('[data-q]')).toHaveCount(10);
  await expect(page.locator('[data-q][aria-pressed="true"]')).toHaveCount(3);
  await page.click('[data-q="maj7"]');
  await page.click('[data-q="min7"]');
  await page.click('[data-q="dom7"]');
  await expect(page.locator('#bassKeepQ')).toBeVisible();
  await expect(page.locator('[data-q="dom7"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-pos="1"]');
  await page.click('[data-pos="3"]');
  await page.click('[data-pos="2"]');
  await expect(page.locator('#bassKeepP')).toBeVisible();
  await page.click('[data-key="mode"][data-v="2"]');
  await page.click('#bassGo');
  await expect(page.locator('.ear-ans')).toHaveText(['F', '5']);
  const m = await meta(page);
  expect(m.earBass).toMatchObject({ level: 0, set: ['dom7'], pos: [0, 2] });
});

test('sing with the microphone: the tuner follows the voice, each chord fills in, the next one comes', async ({
  page,
  context,
}) => {
  const errors = collectErrors(page);
  await seedStorage(context, { 'inkline-meta': { earBass: { level: 1, mode: 'sing', mic: true } } });
  // A fake voice: an oscillator whose pitch the test sets.
  await context.addInitScript(() => {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const dest = ctx.createMediaStreamDestination();
    gain.gain.value = 0;
    osc.connect(gain).connect(dest);
    osc.start();
    window.__voice = (midi) => {
      ctx.resume();
      if (midi == null) gain.gain.value = 0;
      else {
        osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
        gain.gain.value = 0.5;
      }
    };
    navigator.mediaDevices.getUserMedia = async () => dest.stream;
  });
  await openBass(page);
  await page.click('#bassGo');
  // Level 1: C, then F/C.
  await expect(page.locator('.bass-sym')).toHaveText(['?', '?/C']);
  await expect(page.locator('#bassTuner')).toBeVisible();
  await expect(page.locator('#bassMic')).toHaveText('Micro : je t’écoute', { timeout: 6000 });
  await expect(page.locator('#bassSkip')).toBeVisible();
  const sing = async (notes) => {
    for (const m of notes) {
      await page.evaluate((x) => window.__voice(x + 12), m);
      await page.waitForTimeout(1100);
      await page.evaluate(() => window.__voice(null));
      await page.waitForTimeout(250);
    }
  };
  // A note held in tune: the outline of the tuner fills in (highest value seen).
  await page.evaluate(() => {
    window.__hold = 0;
    const el = document.querySelector('.bass-scale');
    new MutationObserver(() => {
      window.__hold = Math.max(window.__hold, Number(el.style.getPropertyValue('--hold')));
    }).observe(el, { attributes: true });
    window.__voice(72);
  });
  await expect.poll(() => page.evaluate(() => window.__hold)).toBeGreaterThan(0.5);
  await page.evaluate(() => window.__voice(null));
  await page.waitForTimeout(250);
  // C E G: right.
  await sing([60, 64, 67]);
  await expect(page.locator('.bass-mark').first()).toHaveText('✓');
  await expect(page.locator('.bass-sym').first()).toHaveText('C');
  await expect(page.locator('.bass-row.cur')).toHaveAttribute('data-row', '1');
  // A wrong note first (G), held: red; then C F A, from the bass.
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__voice(67 + 12));
  await expect(page.locator('.bass-row.cur .bass-slot.ko')).toHaveText('Sol', { timeout: 4000 });
  await page.evaluate(() => window.__voice(null));
  await page.waitForTimeout(250);
  await sing([60, 65, 69]);
  await expect(page.locator('.bass-mark')).toHaveText(['✓', '']);
  await expect(page.locator('#earVerdict')).toHaveText('Série terminée : 1 sur 2');
  expect(errors).toEqual([]);
});
