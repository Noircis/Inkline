// Axioms A11 and A13 in a real browser: on random staves, at three zooms, a tap on a note finds
// that note and changes nothing. The same rule on many more staves, without a browser:
// tests/axioms/drawing.test.js. See AXIOMS.md.
import { test, expect } from '@playwright/test';
import { seedStorage, openApp, staffPoint, collectErrors } from './helpers.js';
import { Rng, staff } from '../axioms/gen.js';

// Tall enough to tap every line without scrolling, above the palette.
test.use({ viewport: { width: 390, height: 6000 } });

/** Index of the first piece of a note split at barlines. */
function firstPiece(items, i) {
  while (i > 0 && items[i - 1].auto) i--;
  return i;
}

for (const zoom of [50, 100, 140])
  test(`A11 A13: taps on random staves at ${zoom} %`, async ({ page, context }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    const blocks = [1, 2, 3].map((seed) => {
      const b = staff(new Rng(zoom * 100 + seed), { max: 14 });
      return { ...b, fold: 'open', id: `block${seed}` };
    });
    const note = { id: 'random', title: 'Random', created: 1, updated: 1, blocks };
    await seedStorage(context, {
      'carnet-portees-v1': { random: note },
      'inkline-meta': { zoom, firstUse: Date.now() },
    });
    await openApp(page);
    await page.locator('.card').first().click();
    const state = () =>
      page.evaluate(async () => {
        const s = (await import('/js/ui/state.js')).state;
        return { id: s.activeId, part: s.part, cursor: s.cursor, sel: s.sel };
      });
    const items = () =>
      page.evaluate(async () => {
        const { curNote } = await import('/js/ui/state.js');
        return curNote().blocks.map((b) => [b, ...(b.more || [])].map((p) => p.items));
      });
    const before = await items();
    let taps = 0;
    for (const [n, b] of blocks.entries()) {
      if (!b.items.length) continue;
      await page.locator(`[data-staff="${b.id}"]`).click({ position: { x: 60, y: 4 } });
      expect((await state()).id).toBe(b.id);
      const list = before[n][0];
      for (const mode of ['write', 'edit']) {
        await page.click(`[data-mode=${mode}]`);
        for (let i = 0; i < list.length; i++) {
          const p = await staffPoint(page, { t: 'item', i, s: list[i].s ?? 4 });
          await page.mouse.click(p.x, p.y);
          const s = await state();
          expect([s.part, mode === 'edit' ? s.sel : s.cursor], `${mode}, note ${i} of ${b.id}`).toEqual([
            0,
            firstPiece(list, i),
          ]);
          taps++;
        }
      }
    }
    expect(taps).toBeGreaterThan(20);
    expect(await items()).toEqual(before);
    expect(errors).toEqual([]);
  });
