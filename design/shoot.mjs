// Captures of the interface, for the redesign (briefs/refonte-interface.md).
//
//   node design/shoot.mjs now               every screen of the app → design/now/
//   node design/shoot.mjs now home note     only the screens whose name starts so
//   node design/shoot.mjs after home        same, in design/after/
//   node design/shoot.mjs mock [folder]     the static mockups → next to each .html
//
// The app is served as in production (scripts/dev.mjs --static), filled with design/sample.mjs.
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { sampleBackup, IDS } from './sample.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5620;
const URL_APP = `http://localhost:${PORT}/`;

const FORMATS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 },
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const THEMES = ['light', 'dark'];

// ---------- How to reach each screen ----------

/** Shows a screen through the app's own navigation, from home. */
const go = (page, name, id = null) =>
  page.evaluate(
    async ([n, i]) => {
      const nav = await import('/js/ui/nav.js');
      if (n === 'note') nav.openNote(i);
      else nav.go(n, i);
    },
    [name, id],
  );

const openBlock = async (page, block, tap) => {
  await go(page, 'note', IDS.note);
  await page.evaluate(async (b) => {
    const { setActive } = await import('/js/ui/blocks.js');
    setActive(b);
  }, block);
  await page.waitForTimeout(150);
  await page.locator(`[data-block="${block}"]`).evaluate((el) => {
    window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70);
  });
  if (tap) await tap(page);
};

const metro = async (page, sub) => {
  await page.click('[data-metro-open]');
  if (sub) await page.click(sub);
};

/** The metronome with given settings (`metro` of the metadata), opened, or playing in the mini-bar. */
const metroWith = async (page, settings, { play = false, mini = false, sub = '' } = {}) => {
  await page.evaluate(async (m) => {
    const s = await import('/js/storage.js');
    s.setMeta({ metro: m });
  }, settings);
  await page.waitForTimeout(300);
  await page.reload();
  await page.locator('#newNote').waitFor();
  await page.click('[data-metro-open]');
  if (sub) await page.click(sub);
  if (play) await page.click('.metro-play');
  if (mini) await page.click('[data-m="close"]');
  await page.waitForTimeout(700);
};
const SEVEN = { tempo: 208, num: 7, den: 8, groups: [2, 2, 3] };
const TWELVE = { tempo: 180, num: 12, den: 8, groups: [3, 3, 3, 3] };
const THREE = { num: 3, den: 4, groups: [3], levels: [4, 2, 2] };
/** 4 × 4/4 then 4 × 3/4; the same with ♩ = ♩.; five lines. */
const SERIES = { tempo: 96, seq: { on: true, unit: 4, bars: 4, more: [{ bars: 4, ...THREE }] } };
const SERIES_EQ = {
  tempo: 96,
  seq: { on: true, unit: 4, bars: 4, more: [{ bars: 4, eq: [4, 6], ...THREE }] },
};
const SERIES_LONG = {
  tempo: 132,
  seq: {
    on: true,
    unit: 4,
    bars: 4,
    more: [
      { bars: 2, num: 7, den: 8, groups: [2, 2, 3] },
      { bars: 4, eq: [4, 6], ...THREE },
      { bars: 12, num: 5, den: 4 },
      { bars: 1, num: 6, den: 8, groups: [3, 3] },
    ],
  },
};
const RAMP = { on: true, to: 120, step: 4, every: 4, end: 'stay' };
const WORK = { tempo: 80, ramp: RAMP, gap: { mode: 'bars', on: 2, off: 2 } };
const FIVE = { on: true, value: 'e', n: 5, heard: [true, true, true, false, false], bars: 8 };
const GROUPING = { tempo: 100, grouping: FIVE };
const POLY = { tempo: 100, poly: { on: true, n: 3, bars: 1 } };

/** The program of the sample with a grouping first. */
const programGrouping = async (page, written = false) => {
  await page.evaluate(
    async ([id, metro, w]) => {
      const { state } = await import('/js/ui/state.js');
      const { newItem } = await import('/js/practice.js');
      const { saveProgram } = await import('/js/ui/practice/shared.js');
      const { metroNow } = await import('/js/ui/metronome/index.js');
      metroNow().settings.written = w;
      const p = state.programs[id];
      p.items = [newItem({ kind: 'grouping', metro }), ...p.items.filter((x) => x.kind !== 'grouping')];
      saveProgram(state.programs[id]);
    },
    [IDS.program, GROUPING, written],
  );
  await go(page, 'program', IDS.program);
};
const sessionGrouping = async (page, written) => {
  await programGrouping(page, written);
  await page.click('#pStart');
  await page.click('[data-s=toggle]');
  await page.waitForTimeout(900);
};

/** name → how to open it. `full`: the whole page, on top of the first screenful. */
const SCREENS = {
  home: { open: () => {}, full: true },
  'home-folder': { open: (p) => p.locator('#chips [data-sel]', { hasText: 'Jazz' }).click() },
  'home-search': { open: (p) => p.fill('#q', 'blues') },
  'home-folder-sheet': { open: (p) => p.click('#addFolder') },
  note: { open: (p) => go(p, 'note', IDS.note), full: true },
  'note-text': { open: (p) => go(p, 'note', IDS.text) },
  'note-share': {
    open: async (p) => {
      await go(p, 'note', IDS.note);
      await p.click('#shareBtn');
    },
  },
  'pal-staff': { open: (p) => openBlock(p, IDS.staff) },
  'pal-staff-bars': {
    open: (p) => openBlock(p, IDS.staff, () => p.click('#palette [data-act=bar]')),
  },
  'pal-staff-chord': {
    open: (p) => openBlock(p, IDS.staff, () => p.click('#palette [data-act=chord]')),
  },
  'pal-rhythm': { open: (p) => openBlock(p, IDS.rhythm) },
  'pal-grid': { open: (p) => openBlock(p, IDS.grid) },
  'pal-grid-structure': { open: (p) => openBlock(p, IDS.grid, () => p.click('#gTabStruct')) },
  'pal-grid-analysis': { open: (p) => openBlock(p, IDS.grid, () => p.click('#gTabAn')) },
  sheets: { open: (p) => p.click('#sheetsBtn') },
  'sheets-import': {
    open: async (p) => {
      await p.click('#sheetsBtn');
      await p.click('#shImport');
    },
  },
  'sheet-score': {
    open: async (p) => {
      await p.click('#sheetsBtn');
      await p.locator('.sh-row', { hasText: 'The Entertainer' }).first().click();
    },
  },
  options: { open: (p) => p.click('#optBtn'), full: true },
  training: { open: (p) => p.click('#trainBtn'), full: true },
  program: { open: (p) => go(p, 'program', IDS.program) },
  'program-add': {
    open: async (p) => {
      await go(p, 'program', IDS.program);
      await p.click('#pAdd');
    },
  },
  session: {
    open: async (p) => {
      await go(p, 'program', IDS.program);
      await p.locator('[data-play-item]').nth(2).click();
    },
  },
  history: { open: (p) => go(p, 'history') },
  curve: { open: (p) => go(p, 'curve', IDS.item) },
  rhythm: { open: (p) => go(p, 'rhythm') },
  gen: { open: (p) => go(p, 'gen'), full: true },
  'gen-play': {
    open: async (p) => {
      await go(p, 'gen');
      await p.click('#genGo');
    },
  },
  rgrid: { open: (p) => go(p, 'rgrid'), full: true },
  'rgrid-play': {
    open: async (p) => {
      await go(p, 'rgrid');
      await p.click('#rgGo');
    },
  },
  scales: { open: (p) => go(p, 'scales'), full: true },
  'scales-play': {
    open: async (p) => {
      await go(p, 'scales');
      await p.click('#scGo');
    },
  },
  ear: { open: (p) => go(p, 'ear', 'iv'), full: true },
  'ear-play': {
    open: async (p) => {
      await go(p, 'ear', 'iv');
      await p.click('#earGo');
    },
  },
  bass: { open: (p) => go(p, 'bass'), full: true },
  dict: { open: (p) => go(p, 'dict'), full: true },
  'dict-play': {
    open: async (p) => {
      await go(p, 'dict');
      await p.click('#dictGo');
    },
  },
  cad: { open: (p) => go(p, 'cad'), full: true },
  'cad-card': {
    open: async (p) => {
      await go(p, 'cad');
      await p.locator('[data-cad]').first().click();
    },
  },
  mini: { open: (p) => metroWith(p, {}, { play: true, mini: true }) },
  'mini-series': { open: (p) => metroWith(p, SERIES, { play: true, mini: true }) },
  'mini-7-8': { open: (p) => metroWith(p, SEVEN, { play: true, mini: true }) },
  'mini-12-8': { open: (p) => metroWith(p, TWELVE, { play: true, mini: true }) },
  metronome: { open: (p) => metroWith(p, {}) },
  'metronome-play': { open: (p) => metroWith(p, {}, { play: true }) },
  'metronome-7-8': { open: (p) => metroWith(p, SEVEN, { play: true }) },
  'metronome-16-8': { open: (p) => metroWith(p, { tempo: 184, num: 16, den: 8 }, { play: true }) },
  'metronome-swing': { open: (p) => metroWith(p, { subdiv: '8', swing: 67 }, { play: true }) },
  'metronome-work': { open: (p) => metroWith(p, WORK, { play: true }) },
  'metronome-poly': { open: (p) => metroWith(p, POLY, { play: true }) },
  'metronome-grouping': { open: (p) => metroWith(p, GROUPING, { play: true }) },
  'metronome-grouping-triplets': {
    open: (p) => metroWith(p, { tempo: 100, grouping: { ...FIVE, value: 'et' } }, { play: true }),
  },
  'metronome-grouping-7-8': { open: (p) => metroWith(p, { ...SEVEN, grouping: FIVE }, { play: true }) },
  'metronome-grouping-work': { open: (p) => metroWith(p, { ...WORK, grouping: FIVE }, { play: true }) },
  'metronome-grouping-written': {
    open: (p) => metroWith(p, { ...GROUPING, written: true }, { play: true }),
  },
  'metronome-grouping-written-triplets': {
    open: (p) =>
      metroWith(p, { tempo: 100, written: true, grouping: { ...FIVE, value: 'et' } }, { play: true }),
  },
  'metronome-grouping-written-7-8': {
    open: (p) => metroWith(p, { ...SEVEN, written: true, grouping: { ...FIVE, value: 's' } }, { play: true }),
  },
  'metronome-grouping-written-page': {
    open: async (p) => {
      await metroWith(p, { ...GROUPING, written: true }, { sub: '[data-page=work]' });
      await p.click('[data-wtab=grouping]');
    },
  },
  'session-grouping': { open: (p) => sessionGrouping(p, false) },
  'session-grouping-written': { open: (p) => sessionGrouping(p, true) },
  'program-grouping': { open: (p) => programGrouping(p) },
  'metronome-grouping-page': {
    open: async (p) => {
      await metroWith(p, GROUPING, { sub: '[data-page=work]' });
      await p.click('[data-wtab=grouping]');
    },
  },
  'metronome-grouping-page-end': {
    open: async (p) => {
      await metroWith(p, GROUPING, { sub: '[data-page=work]' });
      await p.click('[data-wtab=grouping]');
      await p.locator('.mscroll').evaluate((el) => el.scrollTo(0, 9999));
    },
  },
  'mini-grouping': { open: (p) => metroWith(p, GROUPING, { play: true, mini: true }) },
  'metronome-meter': { open: (p) => metro(p, '[data-page=meter]') },
  'metronome-meter-7-8': { open: (p) => metroWith(p, SEVEN, { sub: '[data-page=meter]' }) },
  'metronome-subdiv': {
    open: (p) => metroWith(p, { subdiv: '8', swing: 67 }, { sub: '[data-page=subdiv]' }),
  },
  'metronome-series': { open: (p) => metroWith(p, SERIES, { play: true }) },
  'metronome-series-eq': { open: (p) => metroWith(p, SERIES_EQ) },
  'metronome-series-long': { open: (p) => metroWith(p, { ...WORK, ...SERIES_LONG }, { play: true }) },
  'metronome-series-page': {
    open: async (p) => {
      await metroWith(p, SERIES_EQ);
      await p.click('[data-sline="1"]');
      await p.waitForTimeout(400);
    },
  },
  'metronome-series-grouping': {
    open: (p) => metroWith(p, { ...SERIES, grouping: FIVE }, { play: true }),
  },
  'metronome-sound': { open: (p) => metro(p, '[data-page=sound]') },
  'metronome-options': { open: (p) => metro(p, '[data-page=options]') },
  'metronome-practice': { open: (p) => metroWith(p, WORK, { sub: '[data-page=work]' }) },
  'metronome-presets': { open: (p) => metro(p, '[data-m=presets]') },
};

// ---------- Captures ----------

async function startServer() {
  const server = spawn(process.execPath, ['scripts/dev.mjs', '--static', `--port=${PORT}`], {
    cwd: join(HERE, '..'),
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(URL_APP).then(
        (r) => r.ok,
        () => false,
      )
    )
      return server;
    await new Promise((r) => setTimeout(r, 100));
  }
  server.kill();
  throw new Error('the dev server does not answer');
}

/** Opens the app, imports the sample notebook, adds the public-domain book. */
async function seed(page) {
  await page.goto(URL_APP);
  await page.locator('#newNote').waitFor();
  await page.evaluate(async (json) => {
    const { state } = await import('/js/ui/state.js');
    const s = await import('/js/storage.js');
    s.importFile(state.notes, json, state.folders, state);
    s.flushSave(state.notes);
    await s.saveFolders(state.folders);
    await s.savePrograms(state.programs);
    await s.saveSessions(state.sessions);
    // A backup was made today: no reminder dot on the gear.
    s.setMeta({ firstUse: Date.now(), lastExport: Date.now() });
  }, JSON.stringify(sampleBackup()));
  await page.waitForTimeout(400);
  await page.reload();
  await page.locator('#newNote').waitFor();
  await page.click('#sheetsBtn');
  await page.locator('.sh-row').first().waitFor();
  await page.waitForTimeout(400);
}

async function shootApp(outDir, only) {
  const server = await startServer();
  const browser = await chromium.launch();
  const names = Object.keys(SCREENS).filter((n) => !only.length || only.some((o) => n.startsWith(o)));
  const failed = [];
  try {
    await Promise.all(
      Object.entries(FORMATS).flatMap(([format, opts]) =>
        THEMES.map(async (theme) => {
          const context = await browser.newContext({
            ...opts,
            locale: 'fr-FR',
            colorScheme: theme,
            reducedMotion: 'reduce',
            serviceWorkers: 'block',
          });
          const page = await context.newPage();
          await seed(page);
          const dir = join(outDir, `${format}-${theme}`);
          mkdirSync(dir, { recursive: true });
          for (const name of names) {
            try {
              await page.goto(URL_APP);
              await page.locator('#newNote').waitFor();
              await page.evaluate(async () => {
                (await import('/js/storage.js')).setMeta({ folder: 'all' });
                await document.fonts.ready;
              });
              page.setDefaultTimeout(5000);
              await SCREENS[name].open(page);
              await page.waitForTimeout(450);
              await page.screenshot({ path: join(dir, `${name}.png`) });
              if (SCREENS[name].full && format === 'phone' && theme === 'light')
                await page.screenshot({ path: join(dir, `${name}-full.png`), fullPage: true });
            } catch (e) {
              failed.push(`${format}-${theme}/${name}: ${String(e).split('\n')[0]}`);
            }
          }
          await context.close();
        }),
      ),
    );
  } finally {
    await browser.close();
    server.kill();
  }
  if (!only.length) writeGallery(outDir, names);
  console.log(`${names.length} screens, ${failed.length} failed`);
  failed.forEach((f) => console.log('  ' + f));
  if (failed.length) process.exitCode = 1;
}

/** A page GitHub shows with every capture, to go through them on a phone. */
function writeGallery(outDir, names) {
  const dirs = Object.keys(FORMATS).flatMap((f) => THEMES.map((t) => `${f}-${t}`));
  const rows = names.map(
    (n) =>
      `## ${n}\n\n` +
      `<img src="phone-light/${n}.png" width="48%" alt="${n}, phone, light"> ` +
      `<img src="phone-dark/${n}.png" width="48%" alt="${n}, phone, dark">\n\n` +
      dirs
        .slice(2)
        .map((d) => `[${d}](${d}/${n}.png)`)
        .join(' · '),
  );
  writeFileSync(join(outDir, 'README.md'), `# Captures\n\n${rows.join('\n\n')}\n`);
}

/** Every mockup, on a phone, light and dark; wider when the page asks for it (`data-wide`, `data-pc`). */
async function shootMockups(only) {
  const root = join(HERE, 'mockups');
  const files = readdirSync(root, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.html') && (!only.length || only.some((o) => f.startsWith(o))));
  const browser = await chromium.launch();
  const jobs = files.flatMap((f) => THEMES.map((theme) => [f, theme]));
  // Four pages at a time.
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [f, theme] = job;
      const page = await browser.newPage({ ...FORMATS.phone, colorScheme: theme });
      await page.goto(pathToFileURL(join(root, f)).href);
      await page.evaluate(() => document.fonts.ready);
      const base = join(root, f.replace(/\.html$/, `-${theme}`));
      // First the screenful as held in the hand, then everything (fixed bars stay at the bottom).
      await page.screenshot({ path: `${base}.png` });
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      if (height > FORMATS.phone.viewport.height || !f.startsWith('metronome')) {
        await page.setViewportSize({ ...FORMATS.phone.viewport, height });
        await page.screenshot({ path: `${base}-full.png` });
      }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) console.log(`${f} (${theme}): ${over}px too wide`);
      if (await page.locator('html[data-wide]').count()) {
        await page.setViewportSize(FORMATS.tablet.viewport);
        await page.screenshot({ path: `${base}-tablet.png`, fullPage: true });
      }
      if (await page.locator('html[data-pc]').count()) {
        await page.setViewportSize(FORMATS.pc.viewport);
        await page.screenshot({ path: `${base}-pc.png` });
      }
      console.log(relative(HERE, `${base}.png`));
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
}

const [what = 'now', ...only] = process.argv.slice(2);
if (what === 'mock') await shootMockups(only);
else await shootApp(join(HERE, what), only);
