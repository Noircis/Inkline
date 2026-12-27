// Metronome, grouping: mockups drawn over the real app, which is not changed.
//   node design/mockups/metronome/grouping/shoot.mjs [scene…]
// The app is opened with real settings, then the proposed pieces are put in the page and captured.
/* global document, window, console, process, setTimeout */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../../..');
const PORT = 5621;
const URL_APP = `http://localhost:${PORT}/`;
const FORMATS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 },
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

// ---------- Rhythm, in twelfths of a quarter note: whole numbers for the eight values ----------

const VALUES = {
  2: { u: 24, name: 'Blanches' },
  '2t': { u: 16, name: 'Triolets de blanches' },
  4: { u: 12, name: 'Noires' },
  '4t': { u: 8, name: 'Triolets de noires' },
  8: { u: 6, name: 'Croches' },
  '8t': { u: 4, name: 'Triolets de croches' },
  16: { u: 3, name: 'Doubles croches' },
  '16t': { u: 2, name: 'Triolets de doubles croches' },
};
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Bars before a group starts on beat one again. */
const cycle = (g) => (VALUES[g.v].u * g.n) / gcd(VALUES[g.v].u * g.n, g.bar);

/** Notes heard or silent in a bar, the one held over the barline included. */
function notes(g, bar) {
  const u = VALUES[g.v].u;
  const from = bar * g.bar;
  const out = [];
  for (let k = Math.floor(from / u); k * u < from + g.bar; k++) {
    const i = k % g.n;
    out.push({
      a: Math.max(0, k * u - from) / g.bar,
      b: Math.min(g.bar, (k + 1) * u - from) / g.bar,
      held: k * u < from,
      cut: (k + 1) * u > from + g.bar,
      i,
      cls: g.play.includes(i) ? (i === g.play[0] ? 'first' : 'yes') : 'no',
    });
  }
  return out;
}
const isOn = (n, g) => n.a * g.bar <= g.at && g.at < n.b * g.bar;

// ---------- Pieces ----------

const pt = (r, a) => `${(180 + r * Math.sin(a)).toFixed(1)} ${(180 - r * Math.cos(a)).toFixed(1)}`;
function arc(r0, r1, a0, a1) {
  const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${pt(r0, a0)}Z`;
}
/** The ring inside the dial: the notes of the bar being played. */
function ring(g) {
  const turn = 2 * Math.PI;
  const start = -Math.PI / g.num;
  // The beats stop a little higher, as they do with a subdivision.
  const gap = '<circle cx="180" cy="180" r="127" fill="none" stroke="var(--bg)" stroke-width="7"/>';
  const html = notes(g, g.now)
    .map((n) => {
      const a0 = start + n.a * turn + (n.held ? 0.004 : n.i ? 0.008 : 0.028);
      const a1 = start + n.b * turn - (n.cut ? 0.004 : n.i === g.n - 1 ? 0.028 : 0.008);
      return `<path class="gn ${n.cls}${isOn(n, g) ? ' on' : ''}" d="${arc(107, 123, a0, a1)}"/>`;
    })
    .join('');
  return gap + html;
}
/** One bar on a line. */
const strip = (g, bar) =>
  `<span class="gstrip" style="--beats:${g.num}">${notes(g, bar)
    .map(
      (n) =>
        `<i class="gb ${n.cls}${bar === g.now && isOn(n, g) ? ' on' : ''}${n.held ? ' held' : ''}" style="left:${n.a * 100}%;width:${(n.b - n.a) * 100}%"></i>`,
    )
    .join('')}</span>`;
/** The whole way back to beat one, a bar a line; at most `max` lines, around the bar being played. */
const map = (g, max = 9) =>
  `<div class="gmap">${Array.from(
    { length: Math.min(max, cycle(g)) },
    (_, k) => k + Math.max(0, Math.min(g.now - 2, cycle(g) - max)),
  )
    .map((b) => `<div class="gline${b === g.now ? ' now' : ''}"><b>${b + 1}</b>${strip(g, b)}</div>`)
    .join('')}</div>`;

const CHEV =
  '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>';
/** The line under the dial. */
const line = (g, withMap) =>
  `<div class="mctx"><button type="button" class="mctx-row"><span class="mctx-lbl">Grouping <small>mesure ${g.now + 1} sur ${cycle(g)}</small></span><span class="mitem-val">${g.play.length} sur ${g.n}</span>${glyph(g.v)}${CHEV}</button>${withMap ? `<div class="gcard">${map(g, 5)}</div>` : `<div class="gsteps">${Array.from({ length: cycle(g) }, (_, b) => `<i${b <= g.now ? ' class="done"' : ''}></i>`).join('')}</div>`}</div>`;

/** A value as notes: one, or three under a 3. */
function glyph(v) {
  const trip = v.endsWith('t');
  const base = parseInt(v, 10);
  const xs = trip ? [9, 25, 41] : [25];
  const stem = (x) => `<path d="M${x + 4.4} 30V13" stroke="currentColor" stroke-width="1.6"/>`;
  const head = (x) =>
    `<ellipse cx="${x}" cy="30.5" rx="4.6" ry="3.4" transform="rotate(-20 ${x} 30.5)" fill="${base === 2 ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="1.6"/>`;
  let html = xs.map((x) => head(x) + stem(x)).join('');
  const flags = base === 16 ? 2 : base === 8 ? 1 : 0;
  for (let f = 0; f < flags; f++)
    html += trip
      ? `<path d="M${xs[0] + 3.6} ${14 + f * 5}H${xs[2] + 5.2}" stroke="currentColor" stroke-width="3"/>`
      : `<path d="M29.4 ${13 + f * 5}c1 4 6 4.500 5 10" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
  if (trip) {
    html +=
      '<text x="29.4" y="9" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3</text>';
    if (!flags)
      html +=
        '<path d="M13.400 10V6.500H23M36 6.500h9.400V10" fill="none" stroke="currentColor" stroke-width="1.2"/>';
  }
  return `<svg class="gval" viewBox="${trip ? '0 0 54 36' : '0 5 54 36'}" aria-hidden="true">${html}</svg>`;
}

const radios = (cls, name, items) =>
  `<div class="${cls}">${items.map((x) => `<label><input type="radio" name="${name}"${x.on ? ' checked' : ''}><span>${x.label}</span></label>`).join('')}</div>`;
const block = (label, body, value = '') =>
  `<div class="mblk"><div class="mblk-top"><span>${label}</span><span class="mblk-val">${value}</span></div>${body}</div>`;
const field = (label, control, hint = '') =>
  `<label class="mfield"><span class="mfield-lbl">${label}${hint ? `<small>${hint}</small>` : ''}</span>${control}</label>`;
const toggle = '<input type="checkbox" class="switch" checked>';

/** The settings page. */
function settings(g) {
  const pads = Array.from(
    { length: g.n },
    (_, i) =>
      `<button type="button" class="gpad${g.play.includes(i) ? '' : ' no'}${i === g.play[0] ? ' first' : ''}">${i + 1}</button>`,
  ).join('');
  return `<div class="seg mtabs gtabs">${['Montée', 'Silences', 'Polyrythme', 'Grouping'].map((x, i) => `<button type="button" aria-selected="${i === 3}">${x}${i === 3 ? '<i class="mon"></i>' : ''}</button>`).join('')}</div>
<div class="mcard">${field('Grouping', toggle, 'Un groupe répété par-dessus la mesure')}
${block(`Retour sur le 1 après ${cycle(g)} mesures`, map(g))}</div>
<div class="mcard">${block(
    'Valeur',
    radios(
      'mchips gvals',
      'gv',
      Object.keys(VALUES)
        .sort((a, b) => a.endsWith('t') - b.endsWith('t') || parseInt(a, 10) - parseInt(b, 10))
        .map((v) => ({ label: glyph(v), on: v === g.v })),
    ),
    VALUES[g.v].name,
  )}
${block(
  'Notes par groupe',
  radios(
    'mseg',
    'gn',
    [2, 3, 4, 5, 6, 7, 9].map((n) => ({ label: n, on: n === g.n })),
  ),
)}
${block(
  'Notes jouées',
  radios(
    'mseg',
    'gc',
    Array.from({ length: g.n }, (_, i) => ({ label: i + 1, on: i + 1 === g.play.length })),
  ) + `<div class="gpads">${pads}</div>`,
  'touche une note pour la couper',
)}</div>
<div class="mcard">${field('Accent sur la première note', toggle)}
${block('Swing', '<input type="range" min="50" max="75" value="50">', 'droit')}
${field('Reprise sur le 1', '<select><option>Cycle complet</option></select>', 'Ou toutes les 2, 4 ou 8 mesures')}
${field('Son', '<select><option>Bois</option></select>')}
${field('Clic des temps', toggle)}</div>`;
}

const CSS = `
.gn{stroke:none}.gn.first{fill:var(--ink)}.gn.yes{fill:var(--line)}.gn.no{fill:none;stroke:var(--rule);stroke-width:1.5}
.gn.on{fill:var(--accent)}.gn.no.on{fill:none;stroke:var(--accent)}
.gsteps{display:flex;gap:3px;height:5px}.gsteps i{flex:1;background:var(--rule)}.gsteps i.done{background:var(--accent)}
.gcard{padding:2px 12px 12px}
.gmap{display:flex;flex-direction:column;gap:4px}
.gline{display:flex;align-items:center;gap:8px}
.gline b{width:10px;font-size:var(--t-xs);font-weight:500;color:var(--muted);text-align:center}
.gline.now b{color:var(--accent);font-weight:700}
.gstrip{position:relative;flex:1;height:14px;border-radius:2px;background:linear-gradient(90deg,var(--line) 1px,transparent 1px) 0 0/calc(100%/var(--beats)) 100%}
.gb{position:absolute;top:2px;bottom:2px;border-left:1.5px solid transparent;border-right:1.5px solid transparent;background-clip:padding-box;border-radius:3px}
.gb.first{background-color:var(--ink)}.gb.yes{background-color:var(--line)}
.gb.no::after{content:'';position:absolute;left:0;right:0;top:calc(50% - 1px);height:2px;background:var(--rule)}
.gb.on{background-color:var(--accent)}.gb.no.on{background:none}.gb.no.on::after{background:var(--accent)}
.gtabs{grid-template-columns:repeat(4,auto)}.gtabs button{flex-direction:row;padding-inline:4px}
.gvals{display:grid;grid-template-columns:repeat(4,1fr)}.gvals label{min-height:50px;padding:0}.gvals span{display:flex}
.metro-main svg.gval:not(.dial){width:54px;height:36px}.metro-main .mctx svg.gval:not(.dial){width:48px;height:32px;color:var(--accent)}.many .mctx-row svg.gval{display:none}
.gpads{display:flex;justify-content:center;gap:8px;margin-top:10px}
.gpad{flex:0 1 52px;min-width:0;height:48px;border:1.5px solid var(--line);border-radius:var(--r);background:var(--line);color:var(--bg);font:inherit;font-weight:700}
.gpad.first{background:var(--ink);border-color:var(--ink)}
.gpad.no{background:none;border-style:dashed;color:var(--muted)}
.mm-group{max-width:720px;margin:3px auto 0;display:flex}.mm-group .gstrip{height:9px;background:none}.mm-group .gb{top:0;bottom:0}
`;

// ---------- Scenes ----------

const FIVE = { v: '8', n: 5, play: [0, 1, 2], bar: 48, num: 4, now: 1, at: 14 };
const QT = { v: '4t', n: 3, play: [0], bar: 48, num: 4, now: 0, at: 1 };
const HALF = { v: '2t', n: 5, play: [0, 1], bar: 48, num: 4, now: 1, at: 34 };
const SEVEN = { v: '8', n: 5, play: [0, 1, 2, 3], bar: 42, num: 7, now: 2, at: 19 };
const M78 = { tempo: 208, num: 7, den: 8, groups: [2, 2, 3] };
const RAMP = { on: true, to: 140, step: 4, every: 5, end: 'stay' };
const SCENES = {
  'a-5-croches': { g: FIVE, wide: true },
  'a-triolets-noires': { g: { ...QT, n: 5, play: [0, 1], now: 2, at: 30 } },
  'a-triolets-blanches': { g: HALF },
  'a-7-8': { g: SEVEN, m: M78 },
  'a-montee': { g: FIVE, m: { ramp: RAMP } },
  'b-5-croches': { g: FIVE, map: true, wide: true },
  'b-cycle-long': { g: { ...FIVE, n: 7, play: [0, 1, 2, 3], now: 4, at: 26 }, map: true },
  'b-7-8': { g: SEVEN, m: M78, map: true },
  reglage: { g: FIVE, page: true, wide: true },
  'reglage-choix': { g: { ...FIVE, play: [0, 3] }, page: true },
  'reglage-bas': { g: FIVE, page: true, bottom: true },
  mini: { g: FIVE, mini: true, wide: true },
};

async function shoot(page, name, sc, file) {
  await page.evaluate(
    async (m) => (await import('/js/storage.js')).setMeta({ metro: m }),
    sc.m && sc.m.num ? sc.m : { tempo: 100, ...sc.m },
  );
  await page.waitForTimeout(300);
  await page.reload();
  await page.locator('#newNote').waitFor();
  await page.addStyleTag({ content: CSS });
  await page.click('[data-metro-open]');
  if (sc.page) await page.click('[data-page=work]');
  await page.click('.metro-play');
  if (sc.mini) await page.click('[data-m="close"]');
  await page.waitForTimeout(300);
  await page.evaluate(
    ({ sc, ring, line, settings, strip, beat }) => {
      // The lights stop where the mockup puts them.
      window.requestAnimationFrame = () => 0;
      const wrap = (html, ns) => {
        const el = ns
          ? document.createElementNS('http://www.w3.org/2000/svg', 'g')
          : document.createElement('div');
        el.innerHTML = html;
        return el;
      };
      const paint = () => {
        document
          .querySelectorAll('.metro-main #mBeats, #mmBeats')
          .forEach((box) =>
            box
              .querySelectorAll('[data-mbar], .mlight, .mm-dot')
              .forEach((el, i) => el.classList.toggle('on', i === beat)),
          );
      };
      const dial = document.querySelector('.dial');
      if (dial) {
        dial.querySelector('#mBeats').after(wrap(ring, true));
        const stage = document.querySelector('.metro-stage');
        let row = stage.querySelector('.mtoolrow');
        if (!row)
          stage.append((row = Object.assign(document.createElement('div'), { className: 'mtoolrow' })));
        if (row.children.length) row.classList.add('many');
        row.append(...wrap(line).children);
        if (!sc.m || !sc.m.ramp) {
          const tile = document.querySelector('.mtile[data-page=work]');
          tile.classList.add('act');
          tile.querySelector('.mitem-val').textContent = '1 actif';
        } else document.querySelector('.mtile[data-page=work] .mitem-val').textContent = '2 actifs';
      }
      if (sc.page) {
        const box = document.querySelector('.mscroll');
        box.innerHTML = settings;
        if (sc.bottom) box.scrollTop = 9999;
      }
      if (sc.mini) {
        const el = Object.assign(document.createElement('div'), { className: 'mm-group', innerHTML: strip });
        document.querySelector('#mmBeats').after(el);
        document.querySelector('.mm-meter').textContent = '4/4 · Grouping 3 sur 5';
      }
      paint();
    },
    {
      sc,
      ring: ring(sc.g),
      line: line(sc.g, sc.map),
      settings: settings(sc.g),
      strip: strip(sc.g, sc.g.now),
      beat: Math.floor((sc.g.at / sc.g.bar) * sc.g.num),
    },
  );
  await page.waitForTimeout(250);
  const over = await page.evaluate(() => {
    const cut = [...document.querySelectorAll('.metro-sheet *, .metro-mini *')].filter(
      (e) =>
        e.scrollWidth > e.clientWidth + 1 &&
        e.clientWidth &&
        window.getComputedStyle(e).overflow === 'hidden',
    );
    const small = [...document.querySelectorAll('.mpanel button, .mpanel label')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.height && (r.height < 44 || r.width < 44);
    });
    return [...cut, ...small].map((e) => `${e.className || e.tagName}: ${e.textContent.slice(0, 30)}`);
  });
  if (over.length) console.log(`${file}: ${over.join(' | ')}`);
  await page.screenshot({ path: join(HERE, `${name}-${file}.png`) });
}

const only = process.argv.slice(2);
const server = spawn(process.execPath, ['scripts/dev.mjs', '--static', `--port=${PORT}`], {
  cwd: ROOT,
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
try {
  // Every format and theme at the same time, each in its own context.
  await Promise.all(
    Object.entries(FORMATS).flatMap(([format, opts]) =>
      ['light', 'dark'].map(async (theme) => {
        const scenes = Object.entries(SCENES).filter(
          ([name, sc]) => (format === 'phone' || sc.wide) && (!only.length || only.includes(name)),
        );
        if (!scenes.length) return;
        const context = await browser.newContext({
          ...opts,
          locale: 'fr-FR',
          colorScheme: theme,
          serviceWorkers: 'block',
          bypassCSP: true,
        });
        const page = await context.newPage();
        page.on('pageerror', (e) => console.log('page error', String(e)));
        await page.goto(URL_APP);
        await page.locator('#newNote').waitFor();
        for (const [name, sc] of scenes)
          await shoot(page, name, sc, format === 'phone' ? theme : `${theme}-${format}`);
        await context.close();
      }),
    ),
  );
} finally {
  await browser.close();
  server.kill();
}
