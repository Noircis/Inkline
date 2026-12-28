// Axiom A36 on the screen: a hostile text typed in every field of the app is shown as a text, everywhere it
// comes back, and runs nothing.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors, seedStorage } from './helpers.js';

const EVIL = `"'><img src=x onerror="window.hit=1"><svg onload="window.hit=2"><a href="javascript:window.hit=3">z</a>\${7*7}</textarea><script>window.hit=4</script>`;

/** Nothing of the text became an element, ran, or was stopped by the policy at the last moment. */
async function clean(page, where) {
  const found = await page.evaluate(() => ({
    hit: window.hit ?? null,
    blocked: window.blocked,
    made: [
      ...document.querySelectorAll('img[src="x"], [onerror], [onload], a[href^="javascript"], body script'),
    ].filter((el) => !el.matches('script[src^="js/"]')).length,
  }));
  expect(found, where).toEqual({ hit: null, blocked: [], made: 0 });
}

/** Types the text in every field shown. */
async function fillAll(page) {
  return page.evaluate((text) => {
    const all = [...document.querySelectorAll('input, textarea')].filter(
      (el) => /^(text|search|url|password|textarea)$/.test(el.type) && el.offsetParent,
    );
    all.forEach((el) => {
      if (!el.isConnected) return;
      el.focus();
      el.value = text.slice(0, el.maxLength > 0 ? el.maxLength : undefined);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    return all.length;
  }, EVIL);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.blocked = [];
    document.addEventListener('securitypolicyviolation', (e) => window.blocked.push(e.violatedDirective));
  });
});

test('typed in a note, its sheets and its exports', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#newNote');
  expect(await fillAll(page)).toBeGreaterThanOrEqual(2);
  for (const kind of ['staff', 'grid']) {
    await page.click(`[data-add=${kind}]`);
    await fillAll(page);
    await clean(page, kind);
  }
  // Chords of the chart, letter by letter as a keyboard does.
  await page.locator('[data-gm]').first().click();
  if (await page.locator('#gKb').isVisible()) await page.click('#gKb');
  await fillAll(page);
  await page.keyboard.press('Enter');
  await clean(page, 'chords');

  await page.click('[data-add=transcription]');
  await page.fill('#trLink', EVIL);
  await page.keyboard.press('Enter');
  await clean(page, 'link');
  await page.click('.psheet [data-a=close]');

  await page.click('#shareBtn');
  const file = page.waitForEvent('download');
  await page.click('[data-share=png]');
  expect((await file).suggestedFilename()).toMatch(/^[a-z0-9-]+\.png$/);
  await clean(page, 'export');
  await page.click('#back');
  await clean(page, 'home');
  await page.fill('#q', '<img');
  await clean(page, 'search');
  await page.reload();
  await page.locator('.card').first().waitFor();
  await clean(page, 'reload');
  expect(errors).toEqual([]);
});

test('stored everywhere: every screen shows it as a text', async ({ page, context }) => {
  const errors = collectErrors(page);
  const text = EVIL;
  await seedStorage(context, {
    'carnet-portees-v1': {
      n1: {
        id: 'n1',
        title: text,
        created: 1,
        updated: 2,
        folder: 'f1',
        cats: ['c1'],
        blocks: [
          { id: 'b1', type: 'text', text },
          {
            id: 'b2',
            type: 'staff',
            clef: 'treble',
            time: '4/4',
            tempo: 100,
            items: [{ d: 'q', s: 4, c: text }],
          },
          {
            id: 'b3',
            type: 'grid',
            key: 'C',
            style: text,
            time: '4/4',
            tempo: 100,
            measures: [{ ch: [text] }],
          },
          {
            id: 'b4',
            type: 'transcription',
            title: text,
            src: { kind: 'audio', file: 'abc123', name: text },
            regions: [{ id: 'g1', a: 0, b: 2000, name: text, text }],
          },
        ],
      },
      n2: {
        id: 'n2',
        title: text,
        created: 1,
        updated: 1,
        sheet: { composer: text, book: text },
        blocks: [{ id: 'b5', type: 'text', text }],
      },
    },
    'inkline-programs': {
      p1: { id: 'p1', name: text, created: 1, updated: 1, items: [{ id: 'i1', kind: 'text', text }] },
    },
    'inkline-folders': { f1: { id: 'f1', name: text, color: 'blue', cats: [{ id: 'c1', name: text }] } },
  });
  await openApp(page);
  await clean(page, 'home');
  const go = (name, id) =>
    page.evaluate(async ([a, b]) => (await import('/js/ui/nav.js')).go(a, b), [name, id ?? null]);
  for (const [name, id] of [
    ['note', 'n1'],
    ['note', 'n2'],
    ['sheets'],
    ['options'],
    ['training'],
    ['program', 'p1'],
    ['history'],
    ['list'],
  ]) {
    await go(name, id);
    await page.waitForTimeout(150);
    await fillAll(page);
    await clean(page, name);
  }
  await go('note', 'n1');
  await page.click('.block.trans [data-a=open]');
  await page.locator('.tr-table').waitFor();
  await clean(page, 'table');
  await page.click('[data-a=list]');
  await clean(page, 'passages');
  expect(errors).toEqual([]);
});

test('a huge paste stops at the limit of its field', async ({ page }) => {
  await openApp(page);
  await page.click('#newNote');
  const title = page.locator('#titleIn');
  await title.focus();
  await page.evaluate(() => document.execCommand('insertText', false, 'x'.repeat(5000)));
  expect((await title.inputValue()).length).toBe(1000);
});

test('a compressed score that inflates to gigabytes is refused, and the app goes on', async ({ page }) => {
  const { deflateRawSync, crc32 } = await import('node:zlib');
  // A score and 60 MB of spaces: 60 KB once compressed. Read whole, it would say "no tune" instead.
  const raw = Buffer.alloc(60 * 1024 * 1024, 32);
  raw.write('<?xml version="1.0"?><score-partwise></score-partwise>');
  const data = deflateRawSync(raw);
  const name = Buffer.from('a.xml');
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0);
  head.writeUInt16LE(8, 8);
  head.writeUInt32LE(data.length, 18);
  head.writeUInt16LE(name.length, 26);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE(8, 10);
  cen.writeUInt32LE(crc32 ? crc32(raw) : 0, 16);
  cen.writeUInt32LE(data.length, 20);
  cen.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(cen.length + name.length, 12);
  end.writeUInt32LE(head.length + name.length + data.length, 16);
  await openApp(page);
  await page.evaluate(async () => (await import('/js/ui/nav.js')).go('sheets'));
  await page.locator('#shImport, [data-a=import]').first().click();
  await page.setInputFiles('#shFile', {
    name: 'a.mxl',
    mimeType: 'application/zip',
    buffer: Buffer.concat([head, name, data, cen, name, end]),
  });
  await expect(page.locator('.psheet [data-msg]')).toHaveText(
    'Ce n’est ni de l’ABC (il faut au moins une ligne K:) ni du MusicXML lisible.',
  );
});
