// Metronome, grouping (2.45): spiral, settings page, sound, lights, mini-bar, presets, notes, lists.
import { test, expect } from '@playwright/test';
import { openApp, newNoteWith, collectErrors, storedNotes } from './helpers.js';

/** Opens the page of the grouping, from the main page of the sheet. */
async function goGrouping(page) {
  await page.click('.mtile[data-page="work"]');
  await page.click('[data-wtab="grouping"]');
}

/** Settings of the metronome, as saved. */
const saved = (page) => page.evaluate(async () => (await import('/js/storage.js')).getMeta().metro.grouping);

/** Opens the app with these settings already there. */
async function openWith(page, metro) {
  await openApp(page);
  await page.evaluate(async (m) => (await import('/js/storage.js')).setMeta({ metro: m }), metro);
  await page.waitForTimeout(300);
  await page.reload();
  await page.click('[data-metro-open]');
}

const FIVE = { on: true, value: 'e', n: 5, heard: [true, true, true, false, false] };

test('settings page: value, size, notes, bars; kept after a reload', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('[data-metro-open]');
  await expect(page.locator('#mUp')).toHaveText('125');
  await goGrouping(page);
  await expect(page.locator('[data-wtab]')).toHaveCount(4);
  await page.check('[data-k="groupingOn"]');
  await expect(page.locator('[data-k="grouping.value"]')).toHaveCount(8);
  expect((await page.locator('.gvals svg').first().boundingBox()).width).toBeCloseTo(54, 0);
  await page.check('[data-k="grouping.value"][value="et"]');
  await page.check('[data-k="grouping.n"][value="5"]');
  await expect(page.locator('[data-gnote]')).toHaveCount(5);
  await expect(page.locator('.gbar')).toHaveText('1/5');

  // The first notes, then any of them; the last one that sounds stays.
  await page.check('[data-k="groupCount"][value="3"]');
  await expect(page.locator('[data-gnote][aria-pressed="true"]')).toHaveCount(3);
  await page.click('[data-gnote="1"]');
  await expect(page.locator('[data-k="groupCount"]:checked')).toHaveCount(0);
  expect((await saved(page)).heard).toEqual([true, false, true, false, false]);
  await page.click('[data-gnote="0"]');
  await page.click('[data-gnote="2"]');
  await expect(page.locator('[data-gnote="2"]')).toHaveAttribute('aria-pressed', 'true');

  // From 1 to 64 bars.
  await expect(page.locator('[data-k="grouping.bars"]')).toHaveCount(0);
  await page.check('[data-k="groupFixed"]');
  await expect(page.locator('.gbar')).toHaveText('1/8');
  await page.click('[data-gbars="1"]');
  await expect(page.locator('.gbar')).toHaveText('1/9');
  await page.check('[data-k="groupBarsQuick"][value="64"]');
  await page.click('[data-gbars="1"]');
  await expect(page.locator('.gbar')).toHaveText('1/64');
  await page.selectOption('[data-k="grouping.bars"]', '1');
  await page.click('[data-gbars="-1"]');
  await expect(page.locator('.gbar')).toHaveText('1/1');
  await page.selectOption('[data-k="grouping.bars"]', '12');

  // Swing is for eighths.
  await expect(page.locator('[data-k="swing"]')).toHaveCount(0);
  await page.check('[data-k="grouping.value"][value="e"]');
  await expect(page.locator('[data-k="swing"]')).toHaveCount(1);
  await page.selectOption('[data-k="grouping.sound"]', 'rim');
  await page.uncheck('[data-k="grouping.stress"]');

  // Main page: the spiral, no tempo around; − and + are still there.
  await page.goBack();
  await expect(page.locator('#mSpiral [data-gk]')).toHaveCount(8);
  await expect(page.locator('#mUp, #mDown, .dial .cv')).toHaveCount(0);
  await expect(page.locator('#mPhraseText')).toHaveText('mesure 1 sur 12');
  await expect(page.locator('[data-work="grouping"] .mitem-val')).toHaveText('1 sur 5');
  await page.click('[data-step="1"]');
  await expect(page.locator('#mTempoVal')).toHaveText('121');
  // Where "+5" was, a tap is now a tap in time.
  const zone = await page.locator('#mTempo').boundingBox();
  await page.mouse.click(zone.x + zone.width / 2, zone.y + zone.height * 0.2);
  await expect(page.locator('#mTempoVal')).toHaveText('121');

  const before = await saved(page);
  expect(before).toEqual({
    on: true,
    value: 'e',
    n: 5,
    heard: [false, false, true, false, false],
    stress: false,
    bars: 12,
    sound: 'rim',
    pulses: true,
  });
  await page.waitForTimeout(400);
  await page.reload();
  await page.click('[data-metro-open]');
  await expect(page.locator('#mSpiral')).toHaveCount(1);
  expect(await saved(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('what is heard: each note where it should be, in the sound itself', async ({ page }) => {
  await page.addInitScript(() => {
    window.__buffers = [];
    const render = OfflineAudioContext.prototype.startRendering;
    OfflineAudioContext.prototype.startRendering = async function () {
      const b = await render.call(this);
      window.__buffers.push(b);
      return b;
    };
  });
  await openWith(page, { tempo: 120, grouping: { ...FIVE, value: 'qt', n: 5, pulses: false } });
  await page.click('.metro-play');
  await expect(page.locator('#mSpiral .on')).toHaveCount(1, { timeout: 3000 });
  // Starts of the sounds (s): a sample well above what came just before.
  const heard = await page.evaluate(() => {
    const b = window.__buffers.at(-1);
    const d = b.getChannelData(0);
    const out = [];
    const w = Math.round(b.sampleRate * 0.005);
    let quiet = true;
    for (let i = 0; i + w < d.length; i += w) {
      let peak = 0;
      for (let j = i; j < i + w; j++) peak = Math.max(peak, Math.abs(d[j]));
      if (peak > 0.1 && quiet) out.push(i / b.sampleRate);
      quiet = peak < 0.05;
    }
    return out;
  });
  // Five bars of 4/4 at 120: 10 s; a quarter note triplet lasts a third of a second.
  const want = Array.from({ length: 30 }, (_, k) => k)
    .filter((k) => k % 5 < 3)
    .map((k) => k / 3);
  expect(heard).toHaveLength(want.length);
  heard.forEach((t, i) => expect(Math.abs(t - want[i])).toBeLessThan(0.011));
});

for (const [name, metro] of [
  ['a loop', { tempo: 240, grouping: FIVE }],
  ['a stream, swing, a fixed number of bars', { tempo: 240, swing: 67, grouping: { ...FIVE, bars: 16 } }],
])
  test(`lights on the audio clock: ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await openWith(page, metro);
    await page.click('.metro-play');
    await expect(page.locator('#mSpiral .on')).toHaveCount(1, { timeout: 3000 });
    // For three seconds: the note lit is the one the audio clock says, within 30 ms (a frame of
    // delay; the latency the browser reports also moves a little).
    const seen = await page.evaluate(async () => {
      const engine = await import('/js/metro-engine.js');
      const m = await import('/js/metronome.js');
      const s = m.sanitizeMetro((await import('/js/storage.js')).getMeta().metro);
      const at = (shift) => {
        const p = engine.position();
        const bars = m.groupingBars(s);
        const x = p.phrase + (p.beat + (p.into + shift) / m.pulseSeconds(s, p.tempo)) / s.num + bars;
        return m.groupingNoteAt(s, Math.floor(x) % bars, x % 1);
      };
      const lit = new Set();
      const wrong = [];
      const end = performance.now() + 3000;
      while (performance.now() < end) {
        await new Promise((r) => requestAnimationFrame(r));
        const on = Number(document.querySelector('#mSpiral .on')?.dataset.gk);
        const now = [-0.03, 0, 0.03].map(at);
        if (!now.includes(on)) wrong.push([on, now]);
        lit.add(on);
      }
      return { lit: lit.size, wrong };
    });
    expect(seen.wrong).toEqual([]);
    expect(seen.lit).toBeGreaterThan(18);
    await expect(page.locator('#mPhraseText')).not.toHaveText(/^mesure 1 sur/);
    expect(errors).toEqual([]);
  });

test('a change of the group starts the phrase again, another tempo does not', async ({ page }) => {
  await openWith(page, { tempo: 240, grouping: { ...FIVE, bars: 32 } });
  await page.click('.metro-play');
  const bar = page.locator('#mPhraseText');
  await expect(bar).toHaveText(/^mesure [3-6] sur 32/, { timeout: 8000 });
  await page.click('[data-step="1"]');
  await page.waitForTimeout(1200);
  await expect(bar).not.toHaveText(/^mesure [12] sur/);
  await goGrouping(page);
  await page.check('[data-k="grouping.n"][value="7"]');
  await expect(page.locator('.gbar')).toHaveText(/^[12]\/32/, { timeout: 3000 });
});

test('mini-bar, beats silent, one second voice at a time, presets, note', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await newNoteWith(page, 'text');
  await page.fill('#titleIn', 'Gammes');
  await page.click('[data-metro-open]');
  await goGrouping(page);
  await page.check('[data-k="groupingOn"]');
  await page.check('[data-k="groupCount"][value="2"]');
  await page.click('[data-wtab="poly"]');
  await page.check('[data-k="polyOn"]');
  await expect(page.locator('.mon')).toHaveCount(1);
  await page.click('[data-wtab="grouping"]');
  await expect(page.locator('[data-k="groupingOn"]')).not.toBeChecked();
  await page.check('[data-k="groupingOn"]');
  await expect(page.locator('.mon')).toHaveCount(1);

  // Without the clicks of the beats; a tap on a beat brings them back.
  await page.uncheck('[data-k="grouping.pulses"]');
  await page.goBack();
  await expect(page.locator('#mBeats .sg.off')).toHaveCount(4);
  await page.click('[data-mbar="2"]');
  await expect(page.locator('#mBeats .sg.off')).toHaveCount(0);

  await page.click('[data-m="presets"]');
  await page.fill('#mpSave input', 'Trois');
  await page.click('#mpSave button');
  await expect(page.locator('.mp-load small')).toHaveText('♩ 120 · 4/4 · Grouping 2/3');
  await page.goBack();
  await page.click('[data-m="targetSave"]');
  await expect(page.locator('.mnote-ok')).toBeVisible();

  await page.click('.metro-play');
  await page.click('[data-m="close"]');
  await expect(page.locator('#metroMini .mm-meter')).toHaveText('4/4');
  await expect(page.locator('#metroMini small')).toContainText('Grouping 2/3');
  await expect(page.locator('#mmGroup .on')).toHaveCount(1, { timeout: 3000 });
  await page.click('#metroMini [data-m="stop"]');
  await page.waitForTimeout(400);
  const note = (await storedNotes(page)).notes[0];
  expect(note.metro.grouping).toMatchObject({ on: true, value: 'e', n: 3, heard: [true, true, false] });

  // The preset brings it back after it was switched off.
  await page.click('[data-metro-open]');
  await goGrouping(page);
  await page.uncheck('[data-k="groupingOn"]');
  await page.goBack();
  await expect(page.locator('#mSpiral')).toHaveCount(0);
  await page.click('[data-m="presets"]');
  await page.click('.mp-load');
  await expect(page.locator('#mSpiral')).toHaveCount(1);
  expect(errors).toEqual([]);
});

for (const [w, h] of [
  [390, 844],
  [360, 640],
  [820, 1180],
  [844, 390],
])
  test(`${w}×${h}: everything fits, targets of 44 px, the tempo and Start in reach`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const ramp = { on: true, to: 140, step: 4, every: 4, end: 'stay' };
    const gap = { mode: 'bars', on: 2, off: 2 };
    const nine = { ...FIVE, value: 'st', n: 9, heard: Array(9).fill(true), bars: 64 };
    await openWith(page, { tempo: 400, num: 16, den: 8, ramp, gap, grouping: nine });
    const reach = async () => {
      for (const sel of ['#mTempoVal', '.metro-play', '[data-step="1"]', '[data-step="-1"]']) {
        const box = await page.locator(sel).boundingBox();
        expect(box.y, sel).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, sel).toBeLessThanOrEqual(h);
      }
      for (const sel of ['.metro-stage', '.mscroll'])
        for (const el of await page.locator(sel).all())
          expect(await el.evaluate((x) => x.scrollWidth - x.clientWidth), sel).toBe(0);
    };
    await reach();
    await expect(page.locator('[data-work]')).toHaveCount(3);
    // The tempo is clear of the spiral: its corners are inside the last turn.
    const gapToSpiral = await page.evaluate(() => {
      const c = document.querySelector('.dial').getBoundingClientRect();
      const b = document.querySelector('.dial .big').getBBox();
      const far = Math.max(Math.abs(b.x - 180), Math.abs(b.x + b.width - 180));
      return c.width ? 92 - far : -1;
    });
    expect(gapToSpiral).toBeGreaterThan(0);
    await goGrouping(page);
    await reach();
    const small = await page.locator('.mscroll').evaluate((box) =>
      [...box.querySelectorAll('button, select, .mseg label, .mchips label, .mfield')]
        .map((x) => [x.textContent.slice(0, 20), x.getBoundingClientRect()])
        .filter(([, r]) => r.height < 44 || r.width < 44)
        .map(([name, r]) => `${name} ${r.width}×${r.height}`),
    );
    expect(small).toEqual([]);
  });

test('the spiral moves on with every beat, not only on the first', async ({ page }) => {
  await openWith(page, { tempo: 60, grouping: FIVE });
  await page.click('.metro-play');
  const first = () => page.evaluate(() => {
    const beat = [...document.querySelectorAll('#mBeats .sg')].findIndex((x) => x.classList.contains('on'));
    const ks = [...document.querySelectorAll('#mSpiral [data-gk]')].map((x) => Number(x.dataset.gk));
    return `${beat}:${Math.min(...ks)}`;
  }); // prettier-ignore
  for (const want of ['1:2', '2:4', '3:6', '0:8']) await expect.poll(first, { timeout: 6000 }).toBe(want);
});

test('written as a rhythm: the phrase, the note played, its line in view, kept as a way to look', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openWith(page, { tempo: 300, grouping: { ...FIVE, bars: 16 } });
  await page.click('[data-gview="rhythm"]');
  await expect(page.locator('.dial')).toHaveCount(0);
  await expect(page.locator('.gscore svg')).toBeVisible();
  // The first notes of the groups: 128 eighths, one group every five.
  await expect(page.locator('.gacc')).toHaveCount(26);
  await page.locator('#mTempo').press('Enter');
  await page.click('[data-step="1"]');
  await expect(page.locator('#mTempoVal')).toHaveText('301');
  await page.click('.metro-play');
  await expect(page.locator('.gscore .it.play')).toHaveCount(1, { timeout: 3000 });
  await expect(page.locator('#mPhraseText')).toHaveText(/^mesure 1[0-3] sur 16/, { timeout: 15000 });
  await page.waitForTimeout(500); // the smooth scroll
  const inView = await page.evaluate(() => {
    const box = document.querySelector('.gscore').getBoundingClientRect();
    const it = document.querySelector('.gscore .it.play').getBoundingClientRect();
    return it.top >= box.top && it.bottom <= box.bottom && document.querySelector('.gscore').scrollTop > 0;
  });
  expect(inView).toBe(true);
  await page.click('.metro-play');
  await expect(page.locator('.gscore .it.play')).toHaveCount(0);

  // The page of settings shows it too; in 7/8, triplets go back to the spiral.
  await goGrouping(page);
  await expect(page.locator('.gsee .gscore svg')).toBeVisible();
  await page.check('[data-k="grouping.value"][value="et"]');
  await expect(page.locator('.gsee .gscore svg')).toBeVisible();
  await page.goBack();
  await page.waitForTimeout(400);
  await page.reload();
  await page.click('[data-metro-open]');
  await expect(page.locator('.gscore svg')).toBeVisible();
  await page.click('.mtile[data-page="meter"]');
  await page.locator('[data-k="shortcut"]').nth(9).check();
  await page.goBack();
  await expect(page.locator('#mSpiral')).toHaveCount(1);
  await expect(page.locator('[data-gview="rhythm"]')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('practice: a grouping in a program, set in the metronome, found again as it was', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#newProgram');
  await page.fill('#pName', 'Sax');
  await page.click('#pAdd');
  await page.click('[data-a="grouping"]');
  await expect(page.locator('.mkeep')).toContainText('Sax');
  await page.check('[data-k="grouping.n"][value="5"]');
  await page.check('[data-k="groupCount"][value="3"]');
  await page.click('[data-step="1"]');
  await page.goBack();
  await page.goBack();
  await expect(page.locator('.pitem-name')).toHaveText('Grouping 3/5 · Croches');
  await expect(page.locator('.pitem small')).toHaveText('Grouping · ♩ 121 · 4/4');

  // The metronome is used for something else, then the session brings it back.
  await page.click('[data-metro-open]');
  await goGrouping(page);
  await page.check('[data-k="grouping.n"][value="7"]');
  await page.click('[data-step="1"]');
  // The same page adds to a program: a second item.
  await page.click('[data-m="toProgram"]');
  await expect(page.locator('[data-a="newNote"]')).toHaveCount(0);
  await page.click('[data-a="program"]');
  await expect(page.locator('.ptoast')).toBeVisible();
  await page.uncheck('[data-k="groupingOn"]');
  await page.goBack();
  await page.goBack();
  await expect(page.locator('#metroSheet')).toBeHidden();
  await page.waitForTimeout(400);
  await page.reload();
  await page.click('#trainBtn');
  await page.click('.prog-open');
  await expect(page.locator('.pitem-name')).toHaveText(['Grouping 3/5 · Croches', 'Grouping 3/7 · Croches']);
  await page.click('#pStart');
  await expect(page.locator('#sGrouping .gwheel')).toBeVisible();
  await expect(page.locator('#sMetro')).toContainText('121');
  await page.click('[data-s="toggle"]');
  await expect(page.locator('#sGrouping .gsp .on')).toHaveCount(1, { timeout: 3000 });
  await page.click('#sGrouping [data-gview="rhythm"]');
  await expect(page.locator('#sGrouping .gscore .it.play')).toHaveCount(1, { timeout: 3000 });
  // Another tempo during the session does not touch the item.
  await page.click('[data-s="plus"]');
  await page.click('#sNext');
  await expect(page.locator('#sGrouping .gphrase')).toHaveText(/sur 7$/);
  await expect(page.locator('#sMetro')).toContainText('122');
  await page.click('#sPrev');
  await expect(page.locator('#sGrouping .gphrase')).toHaveText(/sur 5$/);
  await expect(page.locator('#sMetro')).toContainText('121');
  // Its settings cannot be removed from it, only replaced.
  await page.click('[data-metro-open]');
  await expect(page.locator('.mnote-ok')).toBeVisible();
  await expect(page.locator('[data-m="targetForget"]')).toHaveCount(0);
  await page.goBack();
  await page.click('[data-s="toggle"]');
  await page.click('#sClose');

  // Changed from its line in the program.
  await page.locator('[data-item]').first().click();
  await page.click('[data-a="grouping"]');
  await page.check('[data-k="grouping.value"][value="s"]');
  await page.goBack();
  await page.goBack();
  await expect(page.locator('.pitem-name').first()).toHaveText('Grouping 3/5 · Doubles croches');
  expect(errors).toEqual([]);
});
