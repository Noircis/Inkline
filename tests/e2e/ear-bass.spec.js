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
    await page.locator('.ear-ans').first().click();
    await expect(page.locator('.ear-ans.right')).toHaveCount(1);
    await expect(page.locator('#earVerdict')).toHaveText(
      /^(Juste|C'était) : (C|F\/C) · Do = (fondamentale|quinte)$/,
    );
    if (await page.locator('#earNext').isVisible()) await page.click('#earNext');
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

test('sing without the microphone: check, the arpeggio shown, then I had it', async ({ page, context }) => {
  const errors = collectErrors(page);
  await seedStorage(context, {
    'inkline-meta': { earBass: { level: 3, mode: 'sing', mic: false, series: 10 } },
  });
  await openBass(page);
  await page.click('#bassGo');
  await expect(page.locator('.bass-prompt')).toHaveText("Chante l'arpège depuis la fondamentale");
  await expect(page.locator('#bassTuner')).toBeHidden();
  await expect(page.locator('#bassMic')).toBeHidden();
  await expect(page.locator('.bass-slot')).toHaveText(['?', '?', '?', '?']);
  await page.click('#bassCheck');
  await expect(page.locator('#bassChord')).not.toBeEmpty();
  await expect(page.locator('.bass-slot').first()).not.toHaveText('?');
  await expect(page.locator('#earVerdict')).toHaveText(/ · Do = (fondamentale|tierce|quinte|septième)$/);
  await page.click('#bassHad');
  await expect(page.locator('.top-title')).toHaveText('Question 2 / 10');
  await page.click('#bassCheck');
  await page.click('#bassMissed');
  await expect(page.locator('.ear-score')).toHaveText('1 ✓');
  const m = await meta(page);
  const asked = Object.values(m.earBassStats).reduce((a, r) => a + r.asked, 0);
  expect(asked).toBe(2);
  expect(errors).toEqual([]);
});

test('imitate: the chord and the notes shown from the start', async ({ page, context }) => {
  await seedStorage(context, { 'inkline-meta': { earBass: { level: 3, mode: 'imitate', mic: false } } });
  await openBass(page);
  await page.click('#bassGo');
  await expect(page.locator('#bassChord')).toContainText(/C|A♭|F|D♭/);
  await expect(page.locator('.bass-slot')).not.toHaveText(['?', '?', '?', '?']);
  await expect(page.locator('#earNext')).toBeVisible();
  await page.click('#earNext');
  await expect(page.locator('.top-title')).toHaveText('Question 2 / 10');
  // Imitate is no test: no results recorded.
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

test('sing with the microphone: the tuner follows the voice, the arpeggio fills in', async ({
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
  await expect(page.locator('#bassTuner')).toBeVisible();
  await expect(page.locator('#bassMic')).toHaveText('Micro : je t’écoute', { timeout: 6000 });
  const q = await page.evaluate(async () => {
    const { bassQuestion } = await import('/js/ear-bass.js');
    // Level 1 on C: C (C E G) or F/C (F A C). The chord shown is in the slots once revealed;
    // read which one is asked from what the piano played: the first slot is either.
    return [bassQuestion('maj', 0, 48).notes, bassQuestion('maj', 2, 48).notes];
  });
  // Sing the first candidate an octave up; if its first note is wrong, a mistake appears.
  for (const m of q[0]) {
    await page.evaluate((x) => window.__voice(x + 12), m);
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__voice(null));
    await page.waitForTimeout(150);
  }
  const done = await page.locator('.bass-slot.ok').count();
  if (done < 3) {
    // It was F/C: a mistake is shown; sing the right one.
    for (const m of q[1]) {
      await page.evaluate((x) => window.__voice(x + 12), m);
      await page.waitForTimeout(600);
      await page.evaluate(() => window.__voice(null));
      await page.waitForTimeout(150);
    }
  }
  await expect(page.locator('#earVerdict')).toHaveText(/(Juste !|Arpège complet).* · (C|F\/C) · Do = /);
  await expect(page.locator('.bass-slot.ok')).toHaveCount(3);
  expect(errors).toEqual([]);
});
