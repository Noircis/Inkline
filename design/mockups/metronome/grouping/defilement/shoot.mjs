// Metronome, grouping: when should the spiral move on? One film strip per answer.
//   node design/mockups/metronome/grouping/defilement/shoot.mjs
// Drawn by the app's own modules and styles: only the moment of the update differs.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import {
  dialSvg,
  groupingNoteAt,
  groupingNotes,
  sanitizeMetro,
  spiralSvg,
} from '../../../../../js/metronome.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS = join(HERE, '../../../../../css');
const css = ['base.css', 'metronome.css'].map((f) => readFileSync(join(CSS, f), 'utf8')).join('\n');

const FIVE = { on: true, value: 'e', n: 5, heard: [true, true, true, false, false] };
const s = sanitizeMetro({ tempo: 100, grouping: FIVE });
const labels = { pulse: () => '', zone: '', poly: '' };

/** Where the spiral starts when `f` (place in bar `bar`) is being played. */
const MOMENTS = {
  mesure: () => 0,
  temps: (_bar, f) => Math.floor(f * s.num) / s.num,
  groupe: (bar, f) => {
    const now = groupingNoteAt(s, bar, f);
    const start = groupingNotes(s, bar).find((n) => n.k === now - (now % s.grouping.n));
    return start ? start.a : 0;
  },
  note: (_bar, f) => f,
};

/** One picture: the dial while `f` of bar `bar` is played. */
function frame(moment, bar, f) {
  const k = groupingNoteAt(s, bar, f);
  const beat = Math.floor(f * s.num);
  return dialSvg(s, labels)
    .replace(spiralSvg(s, 0), spiralSvg(s, bar, MOMENTS[moment](bar, f)))
    .replace(new RegExp(`class="gn ([^"]*)" data-gk="${k}"`), 'class="gn $1 on" data-gk="' + k + '"')
    .replace(new RegExp(`class="sg([^"]*)" data-mbar="${beat}"`), `class="sg$1 on" data-mbar="${beat}"`);
}

const TIMES = [[1, 0], [1, 0.25], [1, 0.5], [1, 0.75], [1, 0.875], [2, 0]]; // prettier-ignore
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 270 }, deviceScaleFactor: 1 });
for (const moment of Object.keys(MOMENTS)) {
  const cells = TIMES.map(([b, f]) => {
    const when = `${Math.floor(f * 4) + 1}${(f * 8) % 2 ? ' et' : ''}`;
    return `<figure><div class="mdial">${frame(moment, b, f)}</div><figcaption>mesure ${b + 1}, temps ${when}</figcaption></figure>`;
  }).join('');
  await page.setContent(
    `<style>${css} body{margin:0;padding:8px;display:flex;gap:6px;background:var(--bg)} figure{margin:0;width:242px;text-align:center;font:600 13px sans-serif;color:var(--muted)} .dial{height:226px}</style>${cells}`,
  );
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(HERE, `${moment}.png`) });
}
await browser.close();
