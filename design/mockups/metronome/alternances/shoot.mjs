// Metronome, series of time signatures: mockups drawn over the real app, which is not changed.
//   node design/mockups/metronome/alternances/shoot.mjs [scene…]
// The app plays the time signature of the current line, then the proposed pieces are put in the page and captured.
/* global document, window, console, process, setTimeout */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../../..');
const PORT = 5622;
const URL_APP = `http://localhost:${PORT}/`;
const FORMATS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  petit: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 },
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

// ---------- Pieces ----------

const range = (n) => Array.from({ length: n }, (_, i) => i);
const svg = (d) =>
  `<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
const UP = svg('M5 15l7-7 7 7');
const DOWN = svg('M5 9l7 7 7-7');
const CROSS = svg('M6 6l12 12M18 6L6 18');
const RIGHT = svg('M9 5l7 7-7 7');
const sig = (l) => `${l.num}/${l.den}`;
const uneven = (l) => (l.groups && l.groups.some((g) => g !== l.groups[0]) ? l.groups.join('+') : '');
const barsN = (n) => `${n} mesure${n > 1 ? 's' : ''}`;
/** One cell a bar; past eight bars, a plain progress. */
const cells = (n, done) =>
  n > 8
    ? `<span class="sqc"><i class="part" style="--p:${(100 * done) / n}%"></i></span>`
    : `<span class="sqc">${range(n)
        .map((b) => `<i${b < done ? ' class="done"' : ''}></i>`)
        .join('')}</span>`;

/** A: the lines side by side. */
function strip({ lines, at, bar }) {
  const last = bar === lines[at].bars - 1;
  const next = (at + 1) % lines.length;
  return `<div class="sq">${lines
    .map(
      (l, i) =>
        `<button type="button" class="sqb${i === at ? ' now' : ''}${last && i === next ? ' next' : ''}"><b>${sig(l)}${uneven(l) ? ` <small>${uneven(l)}</small>` : ''}</b>${cells(l.bars, i === at ? bar + 1 : 0)}</button>`,
    )
    .join('')}</div>`;
}
/** B: a row a line, a cell a bar, as wide as the bar is long. */
function grid({ lines, at, bar }) {
  const len = (l) => l.num / l.den;
  const max = Math.max(...lines.map((l) => len(l) * l.bars));
  const rows = lines
    .map(
      (l, i) =>
        `<div class="sqr${i === at ? ' now' : ''}"><b>${sig(l)}</b><span class="sqg">${range(l.bars)
          .map(
            (b) =>
              `<i${i === at && b <= bar ? ` class="${b === bar ? 'on' : 'done'}"` : ''} style="width:${(100 * len(l)) / max}%"></i>`,
          )
          .join('')}</span></div>`,
    )
    .join('');
  return `<button type="button" class="mctx sqmap">${rows}</button>`;
}

const seg = (on) =>
  `<div class="seg mtabs"><button type="button" aria-selected="${!on}">Une mesure</button><button type="button" aria-selected="${on}">Alternance</button></div>`;
/** The lines of the page; the chosen one is open. */
function editor({ lines, at, bar, sel = at, keep }) {
  const rows = lines
    .map((l, i) => {
      const open = i === sel;
      const icon = (d, label, off) =>
        `<button type="button" class="btn ghost icon-btn" aria-label="${label}"${off ? ' disabled' : ''}>${d}</button>`;
      const tools = open
        ? `<div class="sqtools"><button type="button" class="btn">&minus;</button><select aria-label="Nombre de mesures"><option>${l.bars}</option></select><button type="button" class="btn">+</button><span class="grow"></span>${icon(UP, 'Monter', !i)}${icon(DOWN, 'Descendre', i === lines.length - 1)}${icon(CROSS, 'Retirer', lines.length < 3)}</div>`
        : '';
      return `<li class="sql${open ? ' open' : ''}"><button type="button" class="sqhead"><b>${sig(l)}</b><small>${uneven(l)}</small><span class="grow"></span>${i === at ? `<span class="sqlive">${bar + 1} sur ${l.bars}</span>` : `<span class="sqbars">${barsN(l.bars)}</span>`}${open ? '' : RIGHT}</button>${tools}</li>`;
    })
    .join('');
  const same = keep
    ? `<div class="mblk"><div class="mblk-top"><span>Reste égal</span><span class="mblk-val">${keep === 'note' ? 'une croche = une croche' : 'un temps = un temps'}</span></div><div class="mseg"><label><input type="radio" name="keep"${keep === 'note' ? ' checked' : ''}><span>La note</span></label><label><input type="radio" name="keep"${keep === 'beat' ? ' checked' : ''}><span>Le temps</span></label></div></div>`
    : '';
  return `${seg(true)}<div class="mcard"><ol class="sqlist">${rows}</ol><div class="sqadd"><button type="button" class="btn wide">+ Ajouter une mesure</button></div>${same}</div>`;
}

const CSS = `
.sq{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.sqb{flex:1 0 76px;min-height:56px;padding:6px 8px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;border:1px solid var(--rule);border-radius:var(--r-l);background:var(--surface);color:var(--muted);font:inherit;text-align:left}
.sqb b{font-size:var(--t-l);line-height:1.2;white-space:nowrap}.sqb small{font-size:var(--t-xs);font-weight:500}
.sqb.now{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}
.sqb.next{border-color:var(--ink);color:var(--ink)}
.sqc{display:flex;gap:3px}.sqc i{flex:1;height:6px;border-radius:2px;background:var(--rule)}.sqc i.done{background:var(--accent)}
.sqc i.part{background:linear-gradient(90deg,var(--accent) var(--p),var(--rule) 0)}
.sqmap{display:flex;flex-direction:column;gap:5px;width:100%;padding:9px 12px;font:inherit;color:var(--muted)}
.sqr{display:flex;align-items:center;gap:8px}.sqr b{width:42px;text-align:left;font-size:var(--t-s)}.sqr.now b{color:var(--accent)}
.sqg{flex:1;display:flex}.sqg i{height:18px;border-right:3px solid var(--surface);background:var(--rule)}
.sqg i.done{background:var(--line)}.sqg i.on{background:var(--accent)}
.sqlist{list-style:none;margin:0;padding:0}.sql+.sql{border-top:1px solid var(--rule)}
.sql.open{background:var(--accent-soft)}
.sql:first-child.open{border-radius:var(--r-l) var(--r-l) 0 0}
.sqhead{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;padding:0 12px 0 14px;border:0;background:none;color:var(--ink);font:inherit;text-align:left}
.sqhead b{font-size:var(--t-l)}.sqhead small,.sqbars{color:var(--muted);font-size:var(--t-s)}.sqhead svg{color:var(--muted)}
.sql.open b,.sqlive{color:var(--accent)}.sqlive{font-weight:600;font-size:var(--t-s)}
.sqhead .grow,.sqtools .grow{flex:1}
.sqtools{display:flex;align-items:center;gap:4px;padding:0 6px 8px 12px}
.sqtools .btn:not(.icon-btn){flex:none;width:44px;min-height:44px;padding:0;justify-content:center;font-size:var(--g-m)}
.sqtools .icon-btn{flex:none;width:44px;min-width:44px;min-height:44px;padding:0;justify-content:center}
.sqtools select{width:68px;min-height:44px;font-weight:600}
.sqtools .btn:disabled{opacity:.3}
.sqadd{padding:8px 10px}.sqadd .btn{width:100%;margin:0;min-height:44px}
.mm-seq{max-width:720px;margin:3px auto 0;display:flex;gap:8px;height:5px}.mm-seq .sqc{flex:1}.mm-seq .sqc i{height:5px;border-radius:0}
`;

// ---------- Scenes ----------

const m = (bars, num, den, groups) => ({ bars, num, den, groups });
const TWO = [m(4, 4, 4), m(4, 3, 4)];
const MIX = [m(2, 4, 4), m(1, 7, 8, [2, 2, 3]), m(2, 5, 4), m(1, 6, 8, [3, 3])];
const WORK = {
  ramp: { on: true, to: 140, step: 4, every: 8, end: 'stay' },
  gap: { mode: 'bars', on: 2, off: 2 },
};
const SCENES = {
  'a-4-4': { q: { lines: TWO, at: 0, bar: 1 }, beat: 2, all: true },
  'a-avant': { q: { lines: TWO, at: 0, bar: 3 }, beat: 3 },
  'a-3-4': { q: { lines: TWO, at: 1, bar: 0 }, beat: 0 },
  'a-melange': { q: { lines: MIX, at: 1, bar: 0, keep: 'note' }, beat: 4, all: true },
  'a-travail': { q: { lines: TWO, at: 1, bar: 2 }, beat: 1, m: WORK, small: true },
  'b-4-4': { q: { lines: TWO, at: 0, bar: 1 }, beat: 2, map: true, small: true },
  'b-melange': { q: { lines: MIX, at: 1, bar: 0 }, beat: 4, map: true, small: true },
  'reglage-depart': { q: { lines: [TWO[0]], at: 0, bar: 0 }, single: true, page: true, stop: true },
  reglage: { q: { lines: TWO, at: 1, bar: 1 }, beat: 1, page: true, small: true },
  'reglage-melange': { q: { lines: MIX, at: 1, bar: 0, keep: 'note' }, beat: 4, page: true, all: true },
  'reglage-bas': {
    q: { lines: MIX, at: 1, bar: 0, keep: 'note' },
    beat: 4,
    page: true,
    down: '.sqadd',
  },
  mini: { q: { lines: TWO, at: 0, bar: 1 }, beat: 2, mini: true, all: true },
  'mini-melange': { q: { lines: MIX, at: 1, bar: 0 }, beat: 4, mini: true, small: true },
};

async function shoot(page, name, sc, file) {
  const line = sc.q.lines[sc.q.at];
  // The eighth lasts the same on every line: the tempo keeps counting the quarter.
  const metro = { tempo: 100, num: line.num, den: line.den, ...sc.m };
  if (line.groups) metro.groups = line.groups;
  await page.evaluate(async (v) => (await import('/js/storage.js')).setMeta({ metro: v }), metro);
  await page.waitForTimeout(300);
  await page.reload();
  await page.locator('#newNote').waitFor();
  await page.addStyleTag({ content: CSS });
  await page.click('[data-metro-open]');
  if (sc.page) await page.click('.mtile[data-page=meter]');
  if (!sc.stop) await page.click('.metro-play');
  if (sc.mini) await page.click('[data-m="close"]');
  await page.waitForTimeout(300);
  const next = sc.q.lines[(sc.q.at + 1) % sc.q.lines.length];
  await page.evaluate(
    async ({ sc, show, edit, mini, label }) => {
      // The lights stop where the mockup puts them.
      window.requestAnimationFrame = () => 0;
      await new Promise((r) => setTimeout(r, 80)); // a frame already asked for
      const make = (html, cls = '') =>
        Object.assign(document.createElement('div'), { innerHTML: html, className: cls });
      const stage = document.querySelector('.metro-stage');
      if (stage && !sc.single) {
        const el = make(show).firstElementChild;
        const tools = stage.querySelector('.mtoolrow');
        if (tools) tools.before(el);
        else stage.append(el);
        document.querySelector('.mtile[data-page=meter]').classList.add('act');
      }
      // The tempo counts quarters on every line.
      document.querySelectorAll('.un, .mtempo .mglyph').forEach((e) => (e.textContent = '♩'));
      const box = document.querySelector('.mscroll');
      if (box) {
        box.prepend(...make(edit).children);
        const title = box.querySelector('.mcard .mblk .mfrac');
        if (title && !sc.single)
          title.closest('.mblk').querySelector('.mblk-top span').textContent = `Mesure choisie : ${label}`;
        if (sc.down) {
          const to = box.querySelector(sc.down);
          box.scrollTop += to.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
        }
      }
      if (sc.mini) {
        document.querySelector('#mmBeats').after(make(mini, 'mm-seq'));
        document.querySelector('.mm-tempo').textContent = '♩ 100';
        document.querySelector('.mm-txt small').textContent = sc.text;
      }
      if (sc.beat !== undefined)
        document
          .querySelectorAll('.metro-main #mBeats, #mmBeats')
          .forEach((b) =>
            b
              .querySelectorAll('[data-mbar], .mlight, .mm-dot')
              .forEach((el, i) => el.classList.toggle('on', i === sc.beat)),
          );
    },
    {
      sc: { ...sc, text: `${sig(line)} puis ${sig(next)}` },
      show: sc.map ? grid(sc.q) : strip(sc.q),
      edit: sc.single ? seg(false) : editor(sc.q),
      mini: sc.q.lines.map((l, i) => cells(l.bars, i === sc.q.at ? sc.q.bar + 1 : 0)).join(''),
      label: sig(line),
    },
  );
  await page.waitForTimeout(250);
  const bad = await page.evaluate(() => {
    const at = (e) => `${e.className || e.tagName}: ${e.textContent.trim().slice(0, 30)}`;
    const all = [...document.querySelectorAll('.metro-sheet *, .metro-mini *')];
    const cut = all.filter(
      (e) =>
        e.clientWidth &&
        e.scrollWidth > e.clientWidth + 1 &&
        window.getComputedStyle(e).overflowX !== 'visible',
    );
    const small = [
      ...document.querySelectorAll('.mpanel button, .mpanel label, .mpanel select, .sq button, .sqmap'),
    ].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.height && (r.height < 44 || r.width < 44);
    });
    const play = document.querySelector('.metro-play, .mm-stop')?.getBoundingClientRect();
    const out = !play || play.bottom > window.innerHeight ? ['Start out of the screen'] : [];
    const dial = document.querySelector('.dial')?.getBoundingClientRect();
    return [...cut.map((e) => 'cut ' + at(e)), ...small.map((e) => 'small ' + at(e)), ...out].concat(
      dial && dial.height < 200 ? [`dial ${Math.round(dial.height)}px`] : [],
    );
  });
  if (bad.length) console.log(`${name}-${file}: ${bad.join(' | ')}`);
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
          ([name, sc]) =>
            (format === 'phone' || sc.all || (format === 'petit' && sc.small)) &&
            (!only.length || only.includes(name)),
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
