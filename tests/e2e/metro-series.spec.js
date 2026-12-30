// Metronome, series of time signatures (2.54): 4 bars of 4/4 then 4 bars of 3/4, equivalence, lights,
// sound, mini-bar, presets, small screens.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors } from './helpers.js';

const saved = (page) => page.evaluate(async () => (await import('/js/storage.js')).getMeta().metro);
const sheet = (page) => page.locator('#metroSheet');

/** Opens the app with these settings already there. */
async function openWith(page, metro) {
  await openApp(page);
  await page.evaluate(async (m) => (await import('/js/storage.js')).setMeta({ metro: m }), metro);
  await page.waitForTimeout(300);
  await page.reload();
  await page.click('[data-metro-open]');
}

const THREE = { num: 3, den: 4, groups: [3], levels: [4, 2, 2] };
/** 1 × 4/4 then 1 × 3/4, fast. */
const SHORT = { tempo: 240, seq: { on: true, unit: 4, bars: 1, more: [{ bars: 1, ...THREE }] } };

test('4 × 4/4 then 4 × 3/4 in a few taps: played in a loop, kept after a reload', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('[data-metro-open]');
  await page.click('.mtile[data-page="meter"]');
  await page.click('[data-series="on"]');
  await page.locator('.mchips label', { hasText: /^3\/4$/ }).click();
  await expect(page.locator('.sqhead b')).toHaveText(['4/4', '3/4']);
  await expect(page.locator('.sqbars')).toHaveText(['4 mesures', '4 mesures']);
  await page.click('.metro-play');
  await expect(page.locator('.sqbars.live')).toHaveText('mes. 1/4', { timeout: 3000 });
  // Android back: the main page, then closed.
  await page.goBack();
  await expect(page.locator('.sqb')).toHaveCount(2);
  await expect(page.locator('.sqb.now b')).toHaveText('4/4');
  await page.click('.metro-play');
  await expect(page.locator('.sqb.now')).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.reload();
  const m = await saved(page);
  expect([m.num, m.den, m.seq.bars, m.seq.more[0].num, m.seq.more[0].bars]).toEqual([4, 4, 4, 3, 4]);
  expect(errors).toEqual([]);
});

test('what is heard: no gap and no shift where the time signature changes', async ({ page }) => {
  // Every buffer started, with its time on the audio clock.
  await page.addInitScript(() => {
    window.__played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (t = 0, off = 0) {
      if (this.buffer && this.buffer.duration > 0.5 && !this.loop)
        window.__played.push([t, off, this.buffer]);
      return start.apply(this, arguments);
    };
  });
  // 3/4 with ♩ = ♩.: its quarters last two thirds of those of 4/4.
  await openWith(page, {
    ...SHORT,
    seq: { ...SHORT.seq, more: [{ bars: 1, eq: [4, 6], ...THREE }] },
  });
  await page.click('.metro-play');
  await page.waitForFunction(() => window.__played.length >= 4, null, { timeout: 15000 });
  const heard = await page.evaluate(() => {
    const out = [];
    for (const [t, off, b] of window.__played) {
      const d = b.getChannelData(0);
      const w = Math.round(b.sampleRate * 0.002);
      let quiet = true;
      for (let i = 0; i + w < d.length; i += w) {
        let peak = 0;
        for (let j = i; j < i + w; j++) peak = Math.max(peak, Math.abs(d[j]));
        if (peak > 0.05 && quiet) out.push(t - off + i / b.sampleRate);
        quiet = peak < 0.02;
      }
    }
    return out.sort((a, b) => a - b);
  });
  const round = [0.25, 0.25, 0.25, 0.25, 1 / 6, 1 / 6, 1 / 6];
  expect(heard.length).toBeGreaterThan(14);
  let at = heard[0];
  heard.forEach((t, i) => {
    expect(Math.abs(t - at), `click ${i + 1}`).toBeLessThan(0.006);
    at += round[i % 7];
  });
});

test('lights on the audio clock, through the changes', async ({ page }) => {
  const errors = collectErrors(page);
  await openWith(page, SHORT);
  await page.click('.metro-play');
  await expect(page.locator('.sqb.now')).toHaveCount(1, { timeout: 3000 });
  const seen = await page.evaluate(async () => {
    const engine = await import('/js/metro-engine.js');
    const lit = new Set();
    const wrong = [];
    let last = [];
    const end = performance.now() + 4000;
    while (performance.now() < end) {
      await new Promise((r) => requestAnimationFrame(r));
      const p = engine.position();
      const now = `${p.line}.${p.beat}`;
      const line = [...document.querySelectorAll('.sqb')].findIndex((b) => b.classList.contains('now'));
      const beats = [...document.querySelectorAll('#mBeats [data-mbar]')];
      const on = `${line}.${beats.findIndex((b) => b.classList.contains('on'))}`;
      // One frame of delay is allowed.
      if (on !== now && !last.includes(on)) wrong.push([on, now]);
      if (beats.length !== [4, 3][line]) wrong.push(['beats', beats.length, line]);
      last = [now];
      lit.add(on);
    }
    return { lit: [...lit].sort(), wrong };
  });
  expect(seen.wrong).toEqual([]);
  expect(seen.lit).toEqual(['0.0', '0.1', '0.2', '0.3', '1.0', '1.1', '1.2']);
  expect(errors).toEqual([]);
});

test('lines: bars, order, add, remove; equivalence; back to one time signature', async ({ page }) => {
  await openWith(page, { ...SHORT, tempo: 120 });
  await page.click('[data-sline="1"]');
  await expect(page.locator('.sql.open b')).toHaveText('3/4');
  await page.click('[data-sbars="1"]');
  await expect(page.locator('.sqbars').nth(1)).toHaveText('2 mesures');
  await page.selectOption('[data-k="lineBars"]', '12');
  // Quarter = quarter by default, then quarter = dotted quarter.
  await expect(page.locator('[data-k="eq"]:checked')).toHaveValue('4.4');
  await expect(page.locator('#mLineTempo')).toHaveText('♩ = 120');
  await page.check('[data-k="eq"][value="4.6"]');
  await expect(page.locator('#mLineTempo')).toHaveText('♩ = 180');
  await expect(page.locator('#mTempoVal')).toHaveText('120');
  await page.click('[data-step="1"]');
  await expect(page.locator('#mLineTempo')).toHaveText('♩ = 181.5');
  await page.selectOption('[data-k="eqA"]', '6');
  await page.selectOption('[data-k="eqB"]', '4');
  await expect(page.locator('[data-k="eq"]:checked')).toHaveValue('6.4');
  // A third line, moved to the top, removed.
  await expect(page.locator('[data-stool="remove"]')).toBeDisabled();
  await page.click('[data-sadd]');
  await page.locator('.mchips label', { hasText: /^7\/8/ }).first().click();
  await page.click('[data-stool="up"]');
  await page.click('[data-stool="up"]');
  await expect(page.locator('.sqhead b')).toHaveText(['7/8', '4/4', '3/4']);
  await expect(page.locator('#mTempoVal')).toHaveText('121');
  await page.click('[data-stool="remove"]');
  await expect(page.locator('.sqhead b')).toHaveText(['4/4', '3/4']);
  await page.click('[data-series="off"]');
  await expect(page.locator('.sqlist')).toHaveCount(0);
  await expect(page.locator('#mTempoVal')).toHaveText('121');
  await page.click('[data-series="on"]');
  await expect(page.locator('.sqhead b')).toHaveText(['4/4', '3/4']);
});

test('changed while it plays: the line goes on; beats set on the dial go to the line shown', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openWith(page, { ...SHORT, tempo: 60 });
  await page.click('.metro-play');
  await expect(page.locator('.sqb.now b')).toHaveText('3/4', { timeout: 9000 });
  // Another tempo: still on 3/4 right after.
  await page.click('[data-step="1"]');
  await page.waitForTimeout(250);
  await expect(page.locator('.sqb.now b')).toHaveText('3/4');
  await page.locator('.mdial [data-mbar="1"] text').click();
  await page.click('.metro-play');
  await page.waitForTimeout(300);
  const m = await saved(page);
  expect(m.levels).toEqual([4, 3, 3, 3]);
  expect(m.seq.more[0].levels[1]).toBeLessThan(0);
  expect(errors).toEqual([]);
});

test('mini-bar, preset of a series, preset without one', async ({ page }) => {
  const errors = collectErrors(page);
  await openWith(page, { ...SHORT, tempo: 60 });
  const save = async (name) => {
    await page.click('[data-m="presets"]');
    await page.fill('#mpSave input', name);
    await page.press('#mpSave input', 'Enter');
    await expect(page.locator('.mp-load span', { hasText: name })).toBeVisible();
  };
  await save('Alternance');
  await expect(page.locator('.mp-load', { hasText: 'Alternance' })).toContainText('1 × 4/4, 1 × 3/4');
  await page.click('[data-m="back"]');
  await page.click('.metro-play');
  await page.goBack();
  const mini = page.locator('#metroMini');
  await expect(mini.locator('.mm-seq .sqc')).toHaveCount(2);
  await expect(mini.locator('.mm-meter')).toHaveText('4/4 puis 3/4');
  await expect(mini.locator('.mm-meter')).toHaveText('3/4 puis 4/4', { timeout: 9000 });
  await expect(mini.locator('.mm-seq .done')).toHaveCount(1);
  await mini.locator('[data-m="open"]').click();
  await page.click('.metro-play');
  await page.click('.mtile[data-page="meter"]');
  await page.click('[data-series="off"]');
  await page.click('[data-m="back"]');
  await expect(page.locator('.sqb')).toHaveCount(0);
  await page.click('[data-m="presets"]');
  await page.locator('.mp-load', { hasText: 'Alternance' }).click();
  await expect.poll(async () => (await saved(page)).seq.on).toBe(true);
  expect(errors).toEqual([]);
});

test('switched off on its second line: the lights go on', async ({ page }) => {
  const errors = collectErrors(page);
  await openWith(page, { ...SHORT, tempo: 240 });
  // The settings change to a single bar while the second line sounds.
  await page.click('.metro-play');
  await page.click('.mtile[data-page="meter"]');
  await expect(page.locator('.sqbars').nth(1)).toHaveClass(/live/, { timeout: 5000 });
  await page.click('[data-series="off"]');
  await page.click('[data-m="back"]');
  for (const i of [3, 0])
    await expect(page.locator(`.mdial [data-mbar="${i}"]`)).toHaveClass(/\bon\b/, { timeout: 4000 });
  expect(errors).toEqual([]);
});

for (const [name, size] of [
  ['small phone', { width: 360, height: 640 }],
  ['phone', { width: 390, height: 844 }],
  ['tablet', { width: 1024, height: 768 }],
])
  test(`${name}: Start and the tempo without scrolling, targets of 44 px, nothing too wide`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const more = [THREE, { num: 7, den: 8, groups: [2, 2, 3] }, THREE, THREE, THREE].map((l) => ({
      bars: 4,
      ...l,
    }));
    await openWith(page, {
      tempo: 90,
      subdiv: '8',
      ramp: { on: true, to: 120, step: 2, every: 4, end: 'stay' },
      seq: { on: true, unit: 4, bars: 4, more },
    });
    const check = async () => {
      await expect(page.locator('.metro-play')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#mTempoVal')).toBeInViewport({ ratio: 1 });
      const bad = await sheet(page).evaluate((el) => {
        const out = [];
        const w = el.getBoundingClientRect().width;
        for (const b of el.querySelectorAll(
          '.sq, .sqb, .sqhead, .sqtools button, .sqtools select, .sqadd button, .eqs label, [data-series], [data-k="eqA"], [data-k="eqB"]',
        )) {
          const r = b.getBoundingClientRect();
          if (r.height < 43.5) out.push(`${b.className || b.dataset.k || b.dataset.series}: ${r.height}`);
          if (!b.matches('.sqb') && r.right > el.getBoundingClientRect().left + w + 1)
            out.push(`${b.outerHTML.slice(0, 90)}: too wide`);
        }
        return out;
      });
      expect(bad).toEqual([]);
    };
    await check();
    await page.click('[data-sline="1"]');
    await expect(page.locator('.sql.open b')).toHaveText('3/4');
    await check();
  });
