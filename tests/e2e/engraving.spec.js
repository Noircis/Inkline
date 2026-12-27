// Axioms A25 and A26: the signs of a staff as the browser really draws them, measured on their ink.
// See AXIOMS.md. DRAWS and FIRST_SEED widen the search by hand.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';
import { touching } from './ink.js';
import { Rng, staff } from '../axioms/gen.js';

const DRAWS = Number(process.env.DRAWS || 240);
const FIRST_SEED = Number(process.env.FIRST_SEED || 1);

test('A25: the clefs sit on their line', async ({ page }) => {
  await openApp(page);
  const ink = await page.evaluate(async () => {
    const { staffSvg } = await import('/js/render-staff.js');
    const { layout, geom } = await import('/js/layout.js');
    await Promise.all([...document.fonts].map((f) => f.load()));
    const host = document.createElement('div');
    document.body.append(host);
    const K = 10; // pixels per unit
    const canvas = Object.assign(document.createElement('canvas'), { width: 40 * K, height: 200 * K });
    const cx = canvas.getContext('2d', { willReadFrequently: true });
    const out = {};
    for (const clef of ['treble', 'bass']) {
      const b = { type: 'staff', clef, time: '4/4', items: [{ d: 'q', s: 4 }] };
      host.innerHTML = staffSvg(b, 366).svg;
      const el = host.querySelector('.clef');
      const s = getComputedStyle(el);
      cx.setTransform(K, 0, 0, K, 0, 0);
      cx.clearRect(0, 0, 40, 200);
      cx.font = `${s.fontSize} ${s.fontFamily}`;
      const x = +el.getAttribute('x');
      cx.fillText(el.textContent, x, +el.getAttribute('y'));
      const { data, width, height } = cx.getImageData(0, 0, canvas.width, canvas.height);
      const { staffTop } = geom(layout(b, 366), 0);
      /** Heights of the ink from the top line, from `x0` on: first, last, middle. */
      const rows = (x0) => {
        const ys = [];
        for (let y = 0; y < height; y++)
          for (let px = Math.round(x0 * K); px < width; px++)
            if (data[(y * width + px) * 4 + 3] > 127) {
              ys.push(y / K - staffTop);
              break;
            }
        return { top: ys[0], bottom: ys.at(-1), middle: (ys[0] + ys.at(-1)) / 2 };
      };
      out[clef] = { all: rows(0), dots: rows(x + 24.5) };
    }
    host.remove();
    return out;
  });
  // The curl turns around the G line (2nd from the bottom) when the clef goes past the staff by
  // one space above and one and a half below. One line too high (before 2.40.8): 2 and 0.5.
  expect(ink.treble.all.top).toBeGreaterThan(-13);
  expect(ink.treble.all.top).toBeLessThan(-9);
  expect(ink.treble.all.bottom).toBeGreaterThan(53);
  expect(ink.treble.all.bottom).toBeLessThan(57);
  // The dots are on either side of the F line (2nd from the top), the head hangs from the top line.
  expect(Math.abs(ink.bass.dots.middle - 10)).toBeLessThan(0.6);
  expect(Math.abs(ink.bass.all.top)).toBeLessThan(1);
});

/**
 * Pairs that may touch: a beam and its notes; a tie, which crosses barlines, and passes over the
 * accidental or under the beam of its own notes.
 */
const MAY_TOUCH = ['beam / note', 'bar / tie', 'tie / note', 'beam / tie'];

test('A26: on random staves, no sign is drawn over another one', async ({ page }) => {
  test.setTimeout(30_000 + DRAWS * 100);
  await openApp(page);
  const scenes = Array.from({ length: DRAWS }, (_, k) => {
    const r = new Rng(FIRST_SEED + k);
    return {
      b: staff(r, { max: r.pick([6, 24]) }),
      W: r.pick([261, 366, 523, 732]), // a phone, from 140 % to 50 %
      opt: {
        cursor: r.chance(0.3),
        fmt: { spacing: r.pick([1.25, 1, 1, 0.8, 0.6]), perLine: r.pick([0, 0, 2, 4]) },
      },
    };
  });
  // Every key signature, in both clefs, with the widest time signature.
  for (let ks = -7; ks <= 7; ks++)
    for (const clef of ['treble', 'bass'])
      scenes.push({
        b: { type: 'staff', clef, ks, time: '12/8', items: [{ d: 'q', s: 4, a: 1 }] },
        W: 366,
        opt: {},
      });
  // A three-digit measure number next to the clef.
  const bars = Array.from({ length: 130 }, () => ({ d: 'w', s: 4 }));
  scenes.push({ b: { type: 'staff', clef: 'treble', time: '4/4', items: bars }, W: 261, opt: {} });

  const found = await page.evaluate(touching, { scenes });
  const report = found.flatMap((pairs, k) =>
    pairs
      .filter((p) => !MAY_TOUCH.includes(`${p.a} / ${p.b}`))
      .map((p) => {
        const what = k < DRAWS ? `seed ${FIRST_SEED + k}` : `case ${k - DRAWS}`;
        return `${what}: ${p.a} / ${p.b} at ${p.x.toFixed()}, ${p.y.toFixed()}, ${p.n} px`;
      }),
  );
  expect(report).toEqual([]);
});
