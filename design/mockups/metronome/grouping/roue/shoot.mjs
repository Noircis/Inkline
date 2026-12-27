// Metronome, grouping inside the wheel (second round): mockups drawn over the real app, which is not changed.
//   node design/mockups/metronome/grouping/roue/shoot.mjs [scene…]
// The app is opened with real settings, then the proposed pieces are put in the page and captured.
/* global document, window, console, process, setTimeout */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../../../..');
const PORT = 5622;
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

/** Bars before the group starts again on beat one: the length chosen, or the whole cycle. */
const length = (g) => g.len || cycle(g);

/** Notes heard or silent in a bar of the phrase, the one held over the barline included. */
function notes(g, bar) {
  const u = VALUES[g.v].u;
  const from = (bar % length(g)) * g.bar;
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
/** Graduation: the value of the group, a quarter note (or its triplet) at most. */
const grain = (g) => Math.min(VALUES[g.v].u, g.v.endsWith('t') ? 8 : 12, g.bar / g.num);
const isOn = (n, g) => n.a * g.bar <= g.at && g.at < n.b * g.bar;

// ---------- Pieces ----------

const pt = (r, a) => `${(180 + r * Math.sin(a)).toFixed(1)} ${(180 - r * Math.cos(a)).toFixed(1)}`;
function arc(r0, r1, a0, a1) {
  const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${pt(r0, a0)}Z`;
}
/** The beats, thinner to leave room inside: `r0` is their inner edge. */
const beats = (g, r0) =>
  Array.from({ length: g.num }, (_, i) => {
    const step = (2 * Math.PI) / g.num;
    const [a0, a1] = [(i - 0.5) * step + 0.014, (i + 0.5) * step - 0.014];
    const lv = g.levels ? g.levels[i] : i ? 3 : 4;
    // On the fill when it is high enough, above it otherwise.
    const low = lv < 3;
    const [x, y] = pt(low ? r0 + (176 - r0) * 0.76 : r0 + 13, i * step).split(' ');
    return {
      sb: arc(r0, 176, a0, a1),
      sf: arc(r0, r0 + ((176 - r0) * lv) / 4, a0, a1),
      x,
      y: Number(y) + 5,
      low,
    };
  });
/** Graduation: a long mark on each beat, a short one on each step of the value. */
function marks(g, r0, r1) {
  const all = new Map();
  for (let u = 0; u < g.bar; u += grain(g)) all.set(u, 'step');
  for (let i = 0; i < g.num; i++) all.set((i * g.bar) / g.num, 'beat');
  return [...all]
    .map(([u, cls]) => {
      const a = -Math.PI / g.num + (u / g.bar) * 2 * Math.PI;
      return `<path class="gt ${cls}" d="M${pt(cls === 'beat' ? r0 : r1 - (r1 - r0) * 0.7, a)}L${pt(r1, a)}"/>`;
    })
    .join('');
}
const TURN = 2 * Math.PI;

/** Wheel 1: a graduated ring, each note as long as it lasts. */
function ringArcs(g) {
  const start = -Math.PI / g.num;
  return (
    marks(g, 121, 133) +
    notes(g, g.now)
      .map((n) => {
        const a0 = start + n.a * TURN + (n.held ? 0 : 0.012);
        const a1 = start + n.b * TURN - (n.cut ? 0 : 0.012);
        const [r0, r1] = n.cls === 'no' ? [111, 113] : [105, 119];
        return `<path class="gn ${n.cls}${isOn(n, g) ? ' on' : ''}" d="${arc(r0, r1, a0, a1)}"/>`;
      })
      .join('')
  );
}
/** Wheel 2: a graduated ring, each note a bead where it starts. */
function ringBeads(g) {
  const start = -Math.PI / g.num;
  const cell = grain(g) / g.bar;
  const fit = Math.min(1, (cell * TURN * 112) / 20);
  return (
    marks(g, 121, 133) +
    notes(g, g.now)
      .filter((n) => !n.held)
      .map((n) => {
        const [x, y] = pt(110, start + (n.a + cell / 2) * TURN).split(' ');
        const r = { first: 9, yes: 6.5, no: 2.5 }[n.cls] * fit;
        return `<circle class="gn ${n.cls} bead${isOn(n, g) ? ' on' : ''}" cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`;
      })
      .join('')
  );
}
/** Wheel 3: a spiral, this bar outside, the next two inside: a group goes over the barline unbroken. */
function spiral(g) {
  const start = -Math.PI / g.num;
  const line = (r, t0, t1) => {
    const n = Math.max(2, Math.ceil((t1 - t0) * 60));
    return Array.from({ length: n + 1 }, (_, k) => {
      const t = t0 + ((t1 - t0) * k) / n;
      return pt(r - 14 * t, start + t * TURN);
    });
  };
  let html = marks(g, 135, 145);
  for (let turn = 2; turn >= 0; turn--)
    html += `<g class="turn t${turn}">${notes(g, g.now + turn)
      .map((n) => {
        const [t0, t1] = [turn + n.a + (n.held ? 0 : 0.002), turn + n.b - (n.cut ? 0 : 0.002)];
        const [r0, r1] = n.cls === 'no' ? [126, 127.5] : [122, 132];
        const pts = [...line(r1, t0, t1), ...line(r0, t0, t1).reverse()];
        return `<path class="gn ${n.cls}${!turn && isOn(n, g) ? ' on' : ''}" d="M${pts.join('L')}Z"/>`;
      })
      .join('')}</g>`;
  return html;
}
const WHEELS = {
  1: { draw: ringArcs, r0: 137 },
  2: { draw: ringBeads, r0: 137 },
  3: { draw: spiral, r0: 148, small: true },
};
/** One bar on a line. */
const strip = (g, bar) =>
  `<span class="gstrip" style="--beats:${g.num}">${notes(g, bar)
    .map(
      (n) =>
        `<i class="gb ${n.cls}${bar === g.now && isOn(n, g) ? ' on' : ''}${n.held ? ' held' : ''}" style="left:${n.a * 100}%;width:${(n.b - n.a) * 100}%"></i>`,
    )
    .join('')}</span>`;
const CHEV =
  '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>';
/** The line under the dial: a mark a bar up to 16 bars, then a plain bar. */
const steps = (g) =>
  length(g) > 16
    ? `<div class="gsteps"><i class="done" style="flex:${g.now + 1}"></i><i style="flex:${length(g) - g.now - 1}"></i></div>`
    : `<div class="gsteps">${Array.from({ length: length(g) }, (_, b) => `<i${b <= g.now ? ' class="done"' : ''}></i>`).join('')}</div>`;
const line = (g) =>
  `<div class="mctx"><button type="button" class="mctx-row"><span class="mctx-lbl">Grouping <small>mesure ${g.now + 1} sur ${length(g)}</small></span><span class="mitem-val">${g.play.length} sur ${g.n}</span>${glyph(g.v)}${CHEV}</button>${steps(g)}</div>`;

/** The wheel alone, for the settings page of a phone. */
const wheel = (g, w) =>
  `<svg class="dial gwheel" viewBox="0 0 360 360">${beats(g, WHEELS[w].r0)
    .map(
      (b, i) =>
        `<g class="sg${i === Math.floor((g.at / g.bar) * g.num) ? ' on' : ''}"><path class="sb" d="${b.sb}"/><path class="sf" d="${b.sf}"/></g>`,
    )
    .join('')}${WHEELS[w].draw(g)}<text x="180" y="196" class="gw-n">${g.now + 1}/${length(g)}</text></svg>`;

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
function settings(g, w) {
  const pads = Array.from(
    { length: g.n },
    (_, i) =>
      `<button type="button" class="gpad${g.play.includes(i) ? '' : ' no'}${i === g.play[0] ? ' first' : ''}">${i + 1}</button>`,
  ).join('');
  return `<div class="seg mtabs gtabs">${['Montée', 'Silences', 'Polyrythme', 'Grouping'].map((x, i) => `<button type="button" aria-selected="${i === 3}">${x}${i === 3 ? '<i class="mon"></i>' : ''}</button>`).join('')}</div>
<div class="mcard">${field('Grouping', toggle, 'Un groupe répété par-dessus la mesure')}
<div class="gsee">${wheel(g, w)}<p><b>${g.n} ${VALUES[g.v].name.toLowerCase()}, ${g.play.length} jouées</b><small>Seul, le groupe revient sur le 1 après ${cycle(g)} mesures.</small></p></div></div>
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
<div class="mcard">${field('Nombre de mesures fixe', g.len ? toggle : toggle.replace(' checked', ''), g.len ? 'Repart sur le 1 toutes les ' + g.len + ' mesures' : 'Sans : cycle complet, ' + cycle(g) + ' mesures')}
${
  g.len
    ? block(
        'Mesures',
        `<div class="glen"><button type="button" class="btn">&minus;</button><select><option>${g.len}</option></select><button type="button" class="btn">+</button></div>` +
          radios(
            'mseg',
            'gl',
            [4, 8, 12, 16, 32, 64].map((n) => ({ label: n, on: n === g.len })),
          ),
        'de 1 à 64',
      )
    : ''
}</div>
<div class="mcard">${field('Accent sur la première note', toggle)}
${block('Swing', '<input type="range" min="50" max="75" value="50">', 'droit')}
${field('Son', '<select><option>Bois</option></select>')}
${field('Clic des temps', toggle)}</div>`;
}

const CSS = `
.gt{stroke:var(--muted);stroke-width:2;fill:none}.gt.beat{stroke:var(--ink);stroke-width:2.5}
.gn.no{fill:var(--rule)}.gn.bead.no{fill:var(--line)}
.small .big{font-size:64px}.small .nb{font-size:22px}
.gsee{display:flex;align-items:center;gap:14px;padding:10px 12px}.gsee p{margin:0}.gsee small{display:block;margin-top:4px;color:var(--muted);font-size:var(--t-s)}
.metro-main .gwheel.dial{width:150px;height:150px;flex:none}.gw-n{font-size:46px;font-weight:700;font-family:var(--f-display)!important;fill:var(--ink)!important}
.wide .gwheel{display:none!important}
.glen{display:flex;gap:8px;margin-bottom:10px}.glen .btn{flex:0 0 64px;height:48px;justify-content:center;font-size:var(--g-m)}.glen select{flex:1;text-align:center;font-weight:700}
.gn{stroke:none}.gn.first{fill:var(--ink)}.gn.yes{fill:var(--line)}
.t1 .gn.first{fill:var(--muted)}.t1 .gn.yes{fill:var(--rule)}.t2 .gn.first{fill:var(--line)}.t2 .gn.yes{fill:var(--fill)}.t1 .gn.no,.t2 .gn.no{fill:var(--fill)}
.gn.on{fill:var(--accent)}
.gsteps{display:flex;gap:3px;height:5px}.gsteps i{flex:1;background:var(--rule)}.gsteps i.done{background:var(--accent)}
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

const FIVE = { v: '8', n: 5, play: [0, 1, 2], bar: 48, num: 4, now: 1, at: 14, len: 8 };
const QUARTERS = { v: '4', n: 3, play: [0, 1], bar: 48, num: 4, now: 1, at: 26, len: 4 };
const TRIPLETS = { v: '8t', n: 5, play: [0, 1, 2], bar: 48, num: 4, now: 1, at: 13, len: 8 };
const SIXTEENTHS = { v: '16', n: 5, play: [0, 1, 2], bar: 48, num: 4, now: 1, at: 13, len: 8 };
const HALVES = { v: '2t', n: 5, play: [0, 1], bar: 48, num: 4, now: 1, at: 34, len: 8 };
const SEVEN = {
  v: '8',
  n: 5,
  play: [0, 1, 2, 3],
  bar: 42,
  num: 7,
  now: 2,
  at: 19,
  len: 16,
  levels: [4, 2, 4, 2, 4, 2, 2],
};
const M78 = { tempo: 208, num: 7, den: 8, groups: [2, 2, 3] };
const RAMP = { on: true, to: 140, step: 4, every: 8, end: 'stay' };
const SCENES = {
  reglage: { g: FIVE, w: 1, page: true, wide: true },
  'reglage-bas': { g: FIVE, w: 1, page: true, bottom: true },
  'reglage-cycle': { g: { ...FIVE, len: 0 }, w: 1, page: true, bottom: true },
  mini: { g: FIVE, w: 1, mini: true },
  '1-montee': { g: FIVE, w: 1, m: { ramp: RAMP } },
};
for (const w of [1, 2, 3])
  Object.assign(SCENES, {
    [`${w}-croches`]: { g: FIVE, w, wide: true },
    [`${w}-noires`]: { g: QUARTERS, w },
    [`${w}-triolets`]: { g: TRIPLETS, w },
    [`${w}-doubles`]: { g: SIXTEENTHS, w },
    [`${w}-triolets-blanches`]: { g: HALVES, w },
    [`${w}-fin`]: { g: { ...FIVE, now: 7, at: 38 }, w },
    [`${w}-64`]: { g: { ...FIVE, n: 7, play: [0, 1, 2, 3], now: 37, at: 26, len: 64 }, w },
    [`${w}-7-8`]: { g: SEVEN, w, m: M78 },
  });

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
    async ({ sc, ring, beats, small, line, settings, strip, beat }) => {
      // The lights stop where the mockup puts them.
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = () => 0;
      await new Promise((done) => frame(() => frame(done)));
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
        dial.classList.toggle('small', !!small);
        dial.querySelectorAll('[data-mbar]').forEach((el, i) => {
          el.querySelector('.sb').setAttribute('d', beats[i].sb);
          el.querySelector('.sf').setAttribute('d', beats[i].sf);
          el.classList.toggle('low', beats[i].low);
          el.querySelector('text').setAttribute('x', beats[i].x);
          el.querySelector('text').setAttribute('y', beats[i].y);
        });
        if (small) {
          dial.querySelector('#mUp').setAttribute('y', 137);
          dial.querySelector('#mDown').setAttribute('y', 240);
          dial.querySelector('.big').setAttribute('y', 203);
          dial.querySelector('.cv').setAttribute('d', 'M172 114l8-7 8 7M172 250l8 7 8-7');
        }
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
      ring: WHEELS[sc.w].draw(sc.g),
      beats: beats(sc.g, WHEELS[sc.w].r0),
      small: WHEELS[sc.w].small,
      line: line(sc.g),
      settings: settings(sc.g, sc.w),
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
  const lit = await page.evaluate(() =>
    [...document.querySelectorAll('.metro-main #mBeats, #mmBeats')]
      .filter((box) => box.getBoundingClientRect().height)
      .map((box) =>
        [...box.querySelectorAll('[data-mbar], .mlight, .mm-dot')].findIndex((el) =>
          el.classList.contains('on'),
        ),
      ),
  );
  if (!lit.length || lit.some((i) => i !== Math.floor((sc.g.at / sc.g.bar) * sc.g.num)))
    throw new Error(`${name}-${file}: wrong beat lit (${lit})`);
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
      // The phone has most of the scenes: three pages share them.
      (format === 'phone' ? [0, 1, 2] : [0])
        .flatMap((k) => [
          ['light', k],
          ['dark', k],
        ])
        .map(async ([theme, k]) => {
          const scenes = Object.entries(SCENES)
            .filter(([name, sc]) => (format === 'phone' || sc.wide) && (!only.length || only.includes(name)))
            .filter((_, i) => format !== 'phone' || i % 3 === k);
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
