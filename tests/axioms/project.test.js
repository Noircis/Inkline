// Axioms A17 to A21 (and the static half of A5): what must be true of the code itself, whatever it
// does. See AXIOMS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, posix } from 'node:path';
import { MODULES, ROOT, filesIn, read, textOf, where } from './code.js';
import { omit } from './gen.js';
import { HtmlFlow } from './html-flow.js';
import { DICTIONARIES, keysOf } from '../../js/i18n.js';

const HTML = read('index.html');
const APP = [...MODULES.values()].filter((m) => !m.path.includes('/locales/'));
const UI = APP.filter((m) => m.path.startsWith('js/ui/') || m.path === 'js/main.js');

/** Every node of some modules that passes a test, as `[module, node]`. */
const nodes = (modules, keep) => modules.flatMap((m) => m.nodes.filter(keep).map((n) => [m, n]));
const isCall = (n, name) => n.type === 'CallExpression' && n.callee.name === name;
const method = (n) => (n.type === 'CallExpression' && n.callee.property?.name) || '';

// ---------- A5: sheets stay out of the notebook ----------

test('A5: the interface lists the notes through notebookNotes()', () => {
  const allowed = [
    'js/ui/folder-sheet.js', // notes of a folder: a sheet is never filed (tested in data.test.js)
    'js/main.js', // repairs what was loaded
    'js/ui/tabs.js', // is there anything at all to back up?
  ];
  const bad = nodes(UI, (n) => /^(values|keys|entries)$/.test(method(n)))
    .filter(([m, n]) => textOf(m, n).includes('(state.notes)') && !allowed.includes(m.path))
    .map(([m, n]) => where(m, n));
  assert.deepEqual(bad, []);
});

// ---------- A17: languages ----------

const entry = (lang, key) => key.split('.').reduce((o, k) => o?.[k], DICTIONARIES[lang]);
const params = (v) =>
  [
    ...new Set((typeof v === 'string' ? [v] : Object.values(v)).flatMap((s) => s.match(/\{\w+\}/g) || [])),
  ].sort();

test('A17: a text has the same parameters in both languages', () => {
  const keys = keysOf(DICTIONARIES.en);
  assert.deepEqual(keys.toSorted(), keysOf(DICTIONARIES.fr).sort());
  for (const k of keys) assert.deepEqual(params(entry('en', k)), params(entry('fr', k)), k);
});

test('A17: t() is given a key that exists, with the parameters of its text', () => {
  const known = new Set(keysOf(DICTIONARIES.en));
  let checked = 0;
  for (const [m, n] of nodes(APP, (x) => isCall(x, 't') && x.arguments.length > 0)) {
    // `t(x ? 'a' : 'b')`: both keys.
    const [first, given] = n.arguments;
    const keys = first.type === 'ConditionalExpression' ? [first.consequent, first.alternate] : [first];
    for (const k of keys) {
      if (k.type !== 'Literal') continue;
      assert.ok(known.has(k.value), `${where(m, n)}: ${k.value}`);
      const want = params(entry('en', k.value)).map((p) => p.slice(1, -1));
      if (!want.length || (given && given.type !== 'ObjectExpression')) continue;
      const has = (given?.properties || []).map((p) => p.key?.name);
      for (const p of want) assert.ok(has.includes(p), `${where(m, n)}: ${k.value} without {${p}}`);
      checked++;
    }
  }
  assert.ok(checked > 100);
});

/** Words that are the same in both languages: names, formats, musical terms. */
const SAME = /\b(Inkline|PNG|PDF|A4|BPM|iReal( Pro)?|irealb|Swing|Tempo|Style|GABc|CDEF)\b/g;
const words = (s) =>
  s
    .replace(/&#?\w+;/g, ' ')
    .replace(SAME, ' ')
    .match(/\p{L}{2,}/gu) || [];

test('A17: no text written in the code of the interface', () => {
  const bad = [];
  for (const [m, n] of nodes(APP, (x) => x.type === 'TemplateLiteral' || x.type === 'Literal')) {
    const s =
      n.type === 'Literal' ? String(n.value ?? '') : n.quasis.map((q) => q.value.cooked).join('\u0001');
    if (n.type === 'Literal' && /\p{L}\p{M}*[\u00e0-\u00ff]|[\u00c0-\u00ff]\p{L}{2}/u.test(s)) {
      // An accent: French. Names of languages and of notes are the same everywhere.
      if (!['Français', 'Ré', 'iiø'].includes(s) && m.path !== 'js/pdf.js') bad.push(`${where(m, n)}: ${s}`);
    }
    if (!/<[a-z]/.test(s)) continue;
    for (const a of s.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*)"/g))
      if (words(a[1]).length) bad.push(`${where(m, n)}: ${a[0]}`);
    // What is left between the tags (a tag may hold an expression with anything in it).
    const shown = s
      .replace(/<(style|text class="foot")[\s\S]*?<\/\w+>/g, ' ')
      .replace(/<(?:"[^"]*"|[^>"])*(>|$)/g, ' ');
    if (words(shown).length) bad.push(`${where(m, n)}: ${shown.trim().slice(0, 80)}`);
  }
  assert.deepEqual(bad, []);
});

test('A17: every text of index.html is translated', () => {
  const page = HTML.slice(HTML.indexOf('<body>')).replace(/<!--[\s\S]*?-->/g, '');
  const bad = [];
  for (const [, tag, attrs, text] of page.matchAll(
    /<([a-z]\w*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>([^<]*)/g,
  )) {
    if (words(text).length && !/data-i18n="/.test(attrs)) bad.push(`<${tag}> ${text.trim()}`);
    for (const [, name, value] of attrs.matchAll(/\s(aria-label|title|placeholder|alt)="([^"]*)"/g))
      if (words(value).length && !new RegExp(`data-i18n-attr="[^"]*${name}:`).test(attrs))
        bad.push(`<${tag} ${name}="${value}">`);
  }
  assert.deepEqual(bad, []);
});

// ---------- A18: nothing reaches the page unescaped ----------

/** What the analysis takes as safe, and why. See html-flow.js. */
const TRUSTED = {
  id: 'ids are letters and digits (util.isId, checked on everything loaded); ABC voice ids stay in abc.js',
  s: 'staff position, a number bounded by sanitize.js; elsewhere, settings that are validated',
  tempo: 'number, bounded by sanitize.js',
  d: 'duration code, one of DUR (sanitize.js)',
  time: 'meter, one of STAFF_TIMES or TIME_SIGNATURES (sanitize.js), or chosen in a list',
  end: 'ending 1 or 2, or a place in a list',
  on: 'boolean, or a number of bars',
  gap: 'number (layout), or settings of the metronome, validated by sanitizeMetro',
  step: 'number: cursor, tempo steps',
  key: 'key of a chart (KEY_RE) or of a constant table; that of a sheet comes from a file, see below',
  min: 'number',
  max: 'number',
  to: 'number: tempo, measure',
  bars: 'number of measures',
  n: 'number: ending, count',
  unit: 'beat unit of the metronome, chosen in a list and validated by sanitizeMetro',
  'embeddedFontCss()': "the app's own css/fonts.css",
  'js/ui/random-grid.js g.measures': 'number of measures (elsewhere `measures` holds chords)',
};

const FLOW = new HtmlFlow(TRUSTED);
const holdsHtml = (n) => n.quasis.some((q) => /<\/?[a-z]|\s[\w-]+="[^"]*$/i.test(q.value.raw));
const report = (unsafe) => [...unsafe].map(([n, why]) => `${where(FLOW.moduleOf(n), n)}: ${why}`);

/** Expressions put in HTML or SVG by a module. */
const shownBy = (m) =>
  m.nodes.flatMap((n) => {
    if (n.type === 'TemplateLiteral' && holdsHtml(n)) return n.expressions;
    if (n.type === 'AssignmentExpression' && /^(inner|outer)HTML$/.test(n.left.property?.name))
      return [n.right];
    return method(n) === 'insertAdjacentHTML' ? [n.arguments[1]] : [];
  });

test('A18: every value put in HTML or SVG is escaped, or cannot hold a text from outside', () => {
  const parts = APP.flatMap(shownBy);
  assert.ok(parts.length > 1500);
  assert.deepEqual(report(FLOW.run(parts)), []);
});

test('A18: the analysis does see texts from outside (it doubts what esc() receives)', () => {
  const given = APP.flatMap((m) => m.nodes.filter((n) => isCall(n, 'esc')).map((n) => n.arguments[0]));
  const doubted = [...FLOW.run(given).keys()].map((n) => textOf(FLOW.moduleOf(n), n));
  for (const x of ['n.title', 'b.text', 'f.name', 'n.sheet.composer'])
    assert.ok(
      doubted.some((s) => s.startsWith(x)),
      x,
    );
});

test('A18: the key of a sheet, read from a file, is escaped', () => {
  const others = omit(TRUSTED, 'key');
  const sheets = APP.filter((m) => /^js\/ui\/sheet/.test(m.path));
  assert.equal(sheets.length, 2);
  assert.deepEqual(report(new HtmlFlow(others).run(sheets.flatMap(shownBy))), []);
});

test('A18: values in built selectors go through CSS.escape(), or are safe', () => {
  const parts = APP.flatMap((m) =>
    m.nodes
      .filter((n) => /^(querySelector(All)?|closest|matches)$/.test(method(n)))
      .flatMap((n) => (n.arguments[0].type === 'TemplateLiteral' ? n.arguments[0].expressions : []))
      .filter((x) => textOf(m, x).startsWith('CSS.escape(') === false),
  );
  assert.ok(parts.length > 10);
  assert.deepEqual(report(FLOW.run(parts)), []);
});

test('A18: no inline script, no code from a text, no other origin', () => {
  const page = HTML.replace(/<!--[\s\S]*?-->/g, '');
  assert.match(page, /Content-Security-Policy"\s+content="default-src 'self'; script-src 'self';/);
  // The only other origin of the policy: the frame of the YouTube player.
  const policy = /Content-Security-Policy"\s+content="([^"]*)/.exec(page)[1];
  assert.deepEqual(
    policy.split('; ').filter((x) => /https?:|\*/.test(x)),
    ["connect-src 'self' https://www.googleapis.com", 'frame-src https://www.youtube-nocookie.com'],
  );
  for (const [, attrs, code] of page.matchAll(/<script([^>]*)>([^<]*)/g))
    assert.ok(/src="js\//.test(attrs) && !code.trim(), 'inline script');
  assert.doesNotMatch(page, /\son[a-z]+\s*=\s*"|javascript:/);
  for (const [, url] of page.matchAll(/\s(?:src|href)="([^"]*)"/g)) assert.doesNotMatch(url, /^(\w+:|\/\/)/);
  for (const f of filesIn('css'))
    for (const [, url] of read(f).matchAll(/(?:url\(|@import)\s*["']?([^"')]+)/g))
      assert.doesNotMatch(url, /^(https?:|\/\/)/, f);
  const links = [
    'http://www.w3.org/2000/svg', // names, not addresses
    'https://github.com/Noircis/Inkline/blob/main/CHANGELOG.md', // a link to follow
    // YouTube (A35): its player, in a frame, after the user accepted; the rest are links to follow.
    'https://www.youtube-nocookie.com',
    'https://www.youtube.com/watch?v=',
    'https://www.youtube.com/results?search_query=',
    'https://www.googleapis.com/youtube/v3/search', // the search, with the user's key
    'https://console.cloud.google.com/apis/library/youtube.googleapis.com',
    'https://www.youtube.com/t/terms',
    'https://policies.google.com/privacy',
  ];
  for (const [m, n] of nodes(APP, () => true)) {
    const s = n.type === 'TemplateElement' ? n.value.raw : n.type === 'Literal' ? String(n.value) : '';
    for (const [url] of s.matchAll(/(https?:)?\/\/[a-z][\w-]*\.[^\s"'<`]*/g))
      assert.ok(links.includes(url), `${where(m, n)}: ${url}`);
    assert.doesNotMatch(s, /<script|\son(click|error|load|input|change|focus)=|javascript:/i, where(m, n));
    const made = n.type === 'NewExpression' || n.type === 'CallExpression' ? n.callee.name : '';
    assert.ok(!['eval', 'Function'].includes(made), where(m, n));
  }
});

// ---------- A19: offline ----------

const local = (from, url) => posix.normalize(posix.join(posix.dirname(from), url));

/** Every file the page needs, starting from index.html. */
function reachable() {
  const seen = new Set(['index.html']);
  const todo = ['index.html'];
  const add = (from, url) => {
    if (/^(\w+:|#)/.test(url)) return;
    const f = local(from, url.replace(/[?#].*$/, ''));
    if (!seen.has(f)) todo.push(f);
    seen.add(f);
  };
  while (todo.length) {
    const f = todo.pop();
    if (f === 'index.html')
      for (const [, url] of HTML.replace(/<!--[\s\S]*?-->/g, '').matchAll(/\s(?:src|href)="([^"]+)"/g))
        add(f, url);
    else if (f.endsWith('.css'))
      for (const [, url] of read(f).matchAll(/url\(\s*["']?([^"')]+)/g)) add(f, url);
    else if (f.endsWith('.webmanifest')) JSON.parse(read(f)).icons.forEach((i) => add(f, i.src));
    else if (f.endsWith('.js')) {
      const m = MODULES.get(f);
      m.imports.forEach((i) => add('index.html', i.from));
      for (const n of m.nodes) {
        if (n.type === 'ImportExpression') add(f, n.source.value);
        // Files read by the code: `fetch('./data/…')`, `new URL('../css/…', import.meta.url)`.
        if (n.type === 'Literal' && /^\.{0,2}\/?(data|css|fonts)\/[\w./-]+$/.test(n.value))
          add('index.html', n.value.replace(/^(\.\.?\/)+/, ''));
      }
    }
  }
  return [...seen].sort();
}

test('A19: the offline cache holds every file the page needs, and nothing missing', () => {
  const core = /const CORE = \[([\s\S]*?)\];/.exec(read('sw.js'))[1];
  const cached = [...core.matchAll(/'([^']+)'/g)].map((x) => posix.normalize(x[1])).filter((f) => f !== './');
  assert.deepEqual(new Set(cached).size, cached.length, 'a file is listed twice');
  for (const f of cached) assert.ok(existsSync(join(ROOT, f)), f);
  const needed = reachable();
  assert.ok(needed.length > 130);
  assert.deepEqual(
    needed.filter((f) => !cached.includes(f)),
    [],
  );
  assert.deepEqual(
    cached.filter((f) => !needed.includes(f)),
    [],
  );
});

test('A19: one version everywhere', () => {
  const { version } = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  assert.ok(read('js/ui/common.js').includes(`APP_VERSION = '${version}'`));
  assert.ok(read('sw.js').includes(`CACHE = 'inkline-${version}'`));
  assert.equal(/^## \[?([\d.]+)/m.exec(read('CHANGELOG.md'))[1], version);
});

// ---------- A20: layers ----------

/** The modules of `js/` that talk to the browser (see CLAUDE.md); all the others are pure. */
const BROWSER = 'audio player sounds yt-search mic metro-engine storage db export pdf main lang-init'
  .split(' ')
  .map((x) => `js/${x}.js`);
const PURE = [...MODULES.values()].filter((m) => !m.path.startsWith('js/ui/') && !BROWSER.includes(m.path));

test('A20: pure modules import only pure modules, and touch nothing of the browser', () => {
  assert.ok(PURE.length > 45);
  const pure = new Set(PURE.map((m) => m.path));
  for (const m of PURE) {
    for (const i of m.imports) assert.ok(pure.has(i.from), `${m.path} imports ${i.from}`);
    const globals = m.scopes.globalScope.through.map((r) => r.identifier);
    for (const g of globals) {
      // i18n sets the language of the page, when there is a page.
      if (m.path === 'js/i18n.js' && g.name === 'document') continue;
      assert.ok(
        !/^(document|window|localStorage|sessionStorage|navigator|indexedDB|location|history|fetch|requestAnimationFrame|AudioContext)$/.test(
          g.name,
        ),
        `${where(m, g)}: ${g.name}`,
      );
    }
  }
});

test('A20: the base of the interface imports no screen and no block', () => {
  const base = ['nav', 'blocks', 'common', 'state'].map((x) => `js/ui/${x}.js`);
  // A screen or a block registers itself.
  const registers = (m) => m.nodes.some((n) => isCall(n, 'registerScreen') || isCall(n, 'registerBlockKind'));
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    assert.ok(!registers(MODULES.get(path)), `${path} is reached from ${base.join(', ')}`);
    MODULES.get(path).imports.forEach((i) => visit(i.from));
  };
  base.forEach(visit);
  assert.ok(APP.filter(registers).length > 10);
});

test('A20: every import exists, without a cycle', () => {
  const done = new Set();
  const visit = (path, trail) => {
    assert.ok(MODULES.has(path), `${trail.at(-1)} imports ${path}`);
    assert.ok(!trail.includes(path), [...trail, path].join(' -> '));
    if (done.has(path)) return;
    MODULES.get(path).imports.forEach((i) => visit(i.from, [...trail, path]));
    done.add(path);
  };
  for (const path of MODULES.keys()) visit(path, []);
});

test('A20: main.js sets the language first, and imports every screen and block', () => {
  const main = MODULES.get('js/main.js');
  assert.equal(main.imports[0].from, 'js/lang-init.js');
  const reached = new Set();
  const visit = (path) => {
    if (reached.has(path)) return;
    reached.add(path);
    MODULES.get(path).imports.forEach((i) => visit(i.from));
  };
  visit('js/main.js');
  assert.deepEqual(
    [...MODULES.keys()].filter((p) => !reached.has(p)),
    [],
  );
});

// ---------- A21: documentation ----------

test('A21: every module and every exported function is documented', () => {
  const bad = [];
  for (const m of MODULES.values()) {
    if (!/^\/\*\*\s*\n \* @module \S+\s*\n \* @description/.test(m.code)) bad.push(`${m.path}: header`);
    // JSDoc block just before a node.
    const documented = (n) => {
      const c = m.comments.filter((x) => x.range[1] <= n.range[0]).at(-1);
      return !!c && c.type === 'Block' && c.value[0] === '*' && !m.code.slice(c.range[1], n.range[0]).trim();
    };
    const top = m.ast.body.map((n) =>
      n.type === 'ExportNamedDeclaration' && n.declaration ? n.declaration : n,
    );
    const exported = new Set(
      m.ast.body
        .flatMap((n) => (n.type === 'ExportNamedDeclaration' && !n.source ? n.specifiers : []))
        .map((s) => s.local.name),
    );
    for (const d of top) {
      const names = d.id ? [d.id.name] : (d.declarations || []).map((x) => x.id.name);
      if (d.parent.type !== 'ExportNamedDeclaration' && !names.some((x) => exported.has(x))) continue;
      const init = d.declarations?.[0].init;
      const isCode = /^(Function|Class)Declaration$/.test(d.type) || /Function/.test(init?.type || '');
      if (isCode && !documented(d.parent.type === 'ExportNamedDeclaration' ? d.parent : d))
        bad.push(`${where(m, d)}: ${names}`);
    }
  }
  assert.deepEqual(bad, []);
});
