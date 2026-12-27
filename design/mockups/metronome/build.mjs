// Metronome: writes the static mockups of the three directions (a, b, c) and of the shared pieces.
//   node design/mockups/metronome/build.mjs && node design/shoot.mjs mock metronome
// No script in the pages; the texts are the app's own, or the ones proposed.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS } from './styles.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// ---------- Icons: the family of the foundations ----------

const ico = (d, full) =>
  `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="${full ? 'currentColor' : 'none'}" stroke="${full ? 'none' : 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
const I = {
  down: ico('M6 9.5l6 6 6-6'),
  up: ico('M6 14.5l6-6 6 6'),
  back: ico('M15 5l-7 7 7 7'),
  next: ico('M9 5l7 7-7 7'),
  close: ico('M6 6l12 12M18 6L6 18'),
  play: ico('M7 4.5v15l12.5-7.5z', true),
  stop: ico('M6 6h12v12H6z', true),
  prev: ico('M17 5v14L7 12zM5 5v14'),
  skip: ico('M7 5v14l10-7zM19 5v14'),
  plus: ico('M12 5v14M5 12h14'),
  pen: ico('M4 20l1-4.4L16.2 4.4a2 2 0 012.9 0l.6.6a2 2 0 010 2.9L8.4 19 4 20z'),
  check: ico('M5 12.5l4.5 4.5L19 7.5'),
  tune: ico('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4'),
  book: ico('M4 6h11M4 12h11M4 18h7M18 5v9M18 14a2 2 0 11-4 0 2 2 0 014 0z'),
};

// ---------- Pieces ----------

const Q = '<span class="g">♩</span>';
const E8 = '<span class="g">♪</span>';
const ib = (icon, label) => `<button class="ib" aria-label="${label}">${icon}</button>`;
const sw = (on) => `<span class="sw${on ? ' on' : ''}"></span>`;
const seg = (items, on, eq = true) =>
  `<div class="seg${eq ? ' eq' : ''}">${items.map((x, i) => `<button${i === on ? ' class="on"' : ''}>${x}</button>`).join('')}</div>`;
const chips = (items, on) =>
  `<div class="chips">${items.map((x, i) => `<button class="chip${i === on ? ' on' : ''}">${x}</button>`).join('')}</div>`;
const sel = (v) => `<span class="sel">${v}${I.down}</span>`;
const list = (...rows) => `<div class="list">${rows.join('')}</div>`;
const row = (l, v, act) =>
  `<button class="row${act ? ' act' : ''}"><span class="l">${l}</span><span class="v">${v}</span>${I.next}</button>`;
const field = (l, ctl, hint = '') =>
  `<div class="row"><span class="l">${l}${hint ? `<small>${hint}</small>` : ''}</span>${ctl}</div>`;
const blk = (l, ctl, v = '') => `<div class="blk"><b>${l}<span>${v}</span></b>${ctl}</div>`;
const st = (x) => `<h2 class="st">${x}</h2>`;

/** Beats: `groups` of levels, eight a row at most (a target stays wide enough); `on` = sounding,
 *  `sil` = the bar is silent, `sel` = being edited. */
function beats(groups, { on = -1, sil = false, sel: s = -1, max = 8 } = {}) {
  let k = 0;
  const rows = [[]];
  let inRow = 0;
  for (const g of groups) {
    if (inRow + g.length > max) {
      rows.push([]);
      inRow = 0;
    }
    inRow += g.length;
    rows.at(-1).push(g);
  }
  const bar = (lv) => {
    const i = k++;
    const cls = [lv ? '' : 'off', i === on ? (sil ? 'sil' : 'on') : '', i === s ? 'sel' : ''];
    return `<button class="bt ${cls.join(' ')}" style="--lv:${lv}"><i></i><b>${i + 1}</b></button>`;
  };
  const html = rows
    .map(
      (r) =>
        `<div class="brow">${r.map((g) => `<div class="grp" style="--n:${g.length}">${g.map(bar).join('')}</div>`).join('')}</div>`,
    )
    .join('');
  return `<div class="beats${groups.length > 1 ? ' grouped' : ''}${rows.length > 1 ? ' many' : ''}">${html}</div>`;
}

const FOUR = [[4, 3, 3, 3]];
const SEVEN = [
  [4, 2],
  [4, 2],
  [4, 2, 2],
];

/** What each state shows. */
const STATES = {
  arret: { b: beats(FOUR), u: Q, n: 120, mark: 'Allegro' },
  lecture: { b: beats(FOUR, { on: 1 }), u: Q, n: 120, mark: 'Allegro', run: true },
  compose: {
    b: beats(SEVEN, { on: 2 }),
    u: E8,
    n: 208,
    mark: 'Prestissimo',
    run: true,
    meter: '7/8 · 2+2+3',
    short: '7/8',
    noSub: true,
  },
  seize: {
    b: beats(Array(4).fill([4, 2, 3, 2]), { on: 9 }),
    u: E8,
    n: 184,
    mark: 'Presto',
    run: true,
    short: '16/8',
    noSub: true,
  },
  poly: {
    b:
      beats(FOUR, { on: 1 }) +
      `<div class="poly"><b>3:4</b>${[0, 1, 2].map((i) => `<i${i === 1 ? ' class="on"' : ''}></i>`).join('')}</div>`,
    u: Q,
    n: 100,
    mark: 'Andante',
    run: true,
    poly: true,
  },
  travail: {
    b: beats(FOUR, { on: 2, sil: true }),
    u: Q,
    n: 92,
    mark: 'Andante',
    run: true,
    ramp: true,
    gap: true,
  },
  note: { b: beats([[0, 4, 0, 4]]), u: Q, n: 144, mark: 'Allegro', note: true, jazz: '2 et 4', swing: true },
  liste: { b: beats(FOUR, { on: 0 }), u: Q, n: 80, mark: 'Andante', run: true, list: true },
};

const go = (s) => `<button class="go">${s.run ? I.stop + 'Arrêter' : I.play + 'Démarrer'}</button>`;

const noteCard = () =>
  `<div class="ctx"><div class="cr"><span class="l"><b>Réglé d’après la note</b></span><button class="tb">Annuler</button></div><div class="cr"><span class="l muted">Enregistré dans la note</span><button class="tb">Retirer</button></div></div>`;
const listCard = () =>
  `<div class="ctx"><div class="cr" style="padding-left:4px">${ib(I.prev, 'Étape précédente')}<span class="l"><b>2/4 Gammes</b></span><span class="v">3:20</span>${ib(I.skip, 'Étape suivante')}${ib(I.close, 'Quitter la liste')}</div><span class="pg" style="--p:33%"><i></i></span></div>`;
const rampCard = () =>
  `<div class="ctx"><button class="cr"><span class="l"><b>Montée</b> <span class="muted">+4 toutes les 4 mesures</span></span><span class="v">80 → 120</span>${I.next}</button><span class="pg" style="--p:30%"><i></i></span></div>`;
const gapCard = () =>
  `<div class="ctx"><button class="cr"><span class="l"><b>Silences</b> <span class="muted">mesure sans clic</span></span><span class="v">2 + 2</span>${I.next}</button></div>`;
const cards = (s) =>
  (s.note ? noteCard() : '') +
  (s.list ? listCard() : '') +
  (s.ramp ? rampCard() : '') +
  (s.gap ? gapCard() : '');

// ---------- Bodies of the settings, shared by the directions ----------

const METERS = ['4/4', '3/4', '2/4', '5/4', '6/4', '6/8', '9/8', '12/8', '5/8', '7/8'];
const JAZZ = ['Tous', '2 et 4', 'Un seul'];

const meterChoice = (on) =>
  blk(
    'Mesure',
    `${chips(METERS, on)}<div class="f2" style="margin-top:8px">${sel(on === 9 ? '7' : '4')}<b>/</b>${sel(on === 9 ? '8' : '4')}</div>`,
  );

const levelEditor = (n, lv) =>
  blk(`Volume du temps ${n}`, seg(['Muet', '1', '2', '3', 'Fort'], lv), 'choisis un temps');

const mesure7 = () =>
  list(
    meterChoice(9),
    blk('Groupes', chips(['2+2+3', '2+3+2', '3+2+2'], 0)),
    field('Un groupe commence au temps 5', sw(true)),
  ) +
  `<div style="height:10px"></div>` +
  list(levelEditor(5, 4), blk('Temps joués', seg(['Tous', 'Un seul'], 0)));

const subdivBody = () =>
  list(
    blk('Clics par temps', seg(['1', '2', '3', '4', '5', '6', '7'], 1), 'Croches'),
    blk('Swing', '<div class="sld" style="--p:68%"><i></i></div>', 'ternaire'),
    blk(
      'Volume du clic 2',
      beats(Array(4).fill([4, 2]), { sel: 1, max: 4 }) +
        `<div style="height:8px"></div>` +
        seg(['Muet', '1', '2', '3', 'Fort'], 2),
      'choisis un clic',
    ),
  );

const radio = (l, on) =>
  `<button class="row${on ? ' act' : ''}"><span class="l">${l}</span>${on ? I.check : ''}</button>`;
const sonBody = () =>
  list(...['Clic', 'Bois', 'Cross-stick', 'Charleston', 'Cloche'].map((x, i) => radio(x, i === 0)));

const rampFields = () => [
  field('Montée de tempo', sw(true), 'Part de 80, 44 mesures en tout'),
  field('Arrivée', sel('120')),
  field('Pas', sel('+4')),
  field('Toutes les', sel('4 mesures')),
  field('À la fin', sel('Rester au tempo final')),
];
const gapFields = () => [
  blk('Silences', seg(['Aucun', 'Mesures', 'Hasard', 'Progressif'], 1, false)),
  field('Mesures avec clic', sel('2')),
  field('Mesures sans clic', sel('2')),
];
const optionsBody = () =>
  list(
    field('Vibration', sw(false), 'Le téléphone vibre à chaque temps'),
    field('Flash', sw(false), 'L’écran clignote à chaque temps'),
    field('Écran allumé', sw(true), 'Tant que le métronome joue'),
  );

const preset = (n, d) =>
  `<div class="row" style="padding-right:0;gap:0"><button class="pr">${n}<small>${d}</small></button>${ib(I.pen, 'Renommer')}${ib(I.close, 'Supprimer')}</div>`;
const presetRows = () =>
  list(
    preset('Notes longues', `${Q} 60 · 4/4`),
    preset('Gammes', `${Q} 80 · 4/4 · croches`),
    preset('Blues medium', `${Q} 126 · 4/4 · 2 et 4`),
    preset('Sept temps', `${E8} 208 · 7/8 2+2+3`),
  );
const saveForm = () =>
  `<div class="f2"><span class="field">Nom du preset</span><button class="btn primary">Enregistrer</button></div><p class="hint" style="margin-bottom:10px">Réglage actuel : ${Q} 120 · 4/4</p>`;
const listRow = (n, d) =>
  `<div class="row" style="padding-right:0;gap:0"><button class="pr">${n}<small>${d}</small></button>${ib(I.play, 'Jouer la liste')}${ib(I.close, 'Supprimer')}</div>`;
const listRows = () =>
  list(listRow('Échauffement', '4 étapes · 20 min'), listRow('Concert de samedi', '6 étapes · ∞')) +
  `<button class="btn w">${I.plus}Nouvelle liste</button><p class="hint">Une liste joue tes presets les uns après les autres.</p>`;

// ---------- A: one tidy page ----------

const trow = (s) =>
  `<div class="trow"><button class="stp">−5</button><button class="stp lg">−</button><div class="tnum"><span class="unit">${s.u}</span><span class="num">${s.n}</span><span class="mark">${s.mark}</span></div><button class="stp lg">+</button><button class="stp">+5</button></div>`;
const tapDock = (s) =>
  `<div class="dock"><div class="dk"><button class="tap">TAP</button>${go(s)}</div></div>`;

const rowsA = (s) =>
  st('Le clic') +
  list(
    row('Mesure', s.meter || '4/4'),
    row('Temps joués', s.jazz || 'Tous', !!s.jazz),
    s.noSub ? '' : row('Subdivision et swing', s.swing ? 'Croches · ternaire' : 'Aucune', !!s.swing),
    row('Son', 'Clic'),
  ) +
  st('Pour travailler') +
  list(
    row('Montée', s.ramp ? '80 → 120' : 'Aucune', s.ramp),
    row('Silences', s.gap ? '2 + 2' : 'Aucun', s.gap),
    row('Polyrythme', 'Aucun'),
  );

const headA = `<header class="hd">${ib(I.down, 'Réduire')}<h1>Métronome</h1><button class="tb">${I.book}Presets</button>${ib(I.tune, 'Options')}</header>`;
const pageA = (s) =>
  `<div class="app a wide">${headA}<div class="left">${s.b}${trow(s)}${s.ramp ? rampLine() : cards(s)}</div><div class="scroll">${rowsA(s)}</div>${tapDock(s)}</div>`;
/** A sub-page of A keeps the tempo in its bottom bar. */
const subA = (title, body, s, top = '') =>
  `<div class="app a"><header class="hd">${ib(I.back, 'Retour au métronome')}<h1>${title}</h1></header>${top}<div class="scroll" style="padding-top:12px">${body}</div><div class="dock"><div class="dk"><button class="stp lg" style="flex:0 0 48px;height:60px">−</button><span style="display:flex;align-items:center;justify-content:center;min-width:84px;font-weight:700;font-size:var(--t-l)">${s.u}&nbsp;${s.n}</span><button class="stp lg" style="flex:0 0 48px;height:60px">+</button>${go(s)}</div></div></div>`;

/** The rows already say what is on: the ramp only adds how far it is. */
const rampLine = () => `<div class="ln">Montée<span class="pg" style="--p:30%"><i></i></span>120</div>`;

// ---------- B: three tabs ----------

const tabsB = (on, n) =>
  `<div class="tabs">${seg(['Clic', `Travail${n ? `<span class="badge">${n}</span>` : ''}`, 'Presets'], on)}</div>`;
const clicB = (s) =>
  list(
    s.short
      ? blk(
          'Mesure',
          `<div class="f2">${sel('7/8')}${sel('2+2+3')}<button class="btn sm">Détails</button></div>`,
        )
      : blk('Mesure', `<div class="f2">${sel('4/4')}<button class="btn sm">Détails</button></div>`),
    blk('Temps joués', seg(s.noSub ? ['Tous', 'Un seul'] : JAZZ, s.jazz ? 1 : 0)),
    s.noSub
      ? ''
      : blk(
          'Clics par temps',
          seg(['1', '2', '3', '4', '5', '6', '7'], s.swing ? 1 : 0),
          s.swing ? 'Croches' : 'Pas de subdivision',
        ),
    s.swing ? blk('Swing', '<div class="sld" style="--p:68%"><i></i></div>', 'ternaire') : '',
    blk('Son', chips(['Clic', 'Bois', 'Cross-stick', 'Charleston', 'Cloche'], 0)),
  );
const travailB = () => list(...rampFields()) + list(...gapFields()) + list(field('Polyrythme', sw(false)));
const headB = `<header class="hd">${ib(I.down, 'Réduire')}<h1>Métronome</h1>${ib(I.tune, 'Options')}</header>`;
const pageB = (s, tab, body) =>
  `<div class="app b wide">${headB}<div class="left">${s.b}${trow(s)}${s.note || s.list ? cards(s) : ''}</div><div class="right">${tabsB(tab, s.ramp ? 2 : 0)}<div class="scroll">${body}</div></div>${tapDock(s)}</div>`;

// ---------- C: the play screen ----------

const dockC = (s) =>
  `<div class="dock"><div class="dk"><button class="stp">−5</button><button class="stp lg">−</button><button class="tap">TAP</button><button class="stp lg">+</button><button class="stp">+5</button></div><div class="dk">${go(s)}</div></div>`;
const tilesC = (s, cur = -1) => {
  const tools = [s.ramp, s.gap, s.poly].filter(Boolean).length;
  const t = [
    ['Mesure', s.short || '4/4', false],
    ['Subdivision', s.swing ? 'Swing' : 'Aucune', s.swing],
    ['Son', 'Clic', false],
    ['Travail', tools ? `${tools} actif${tools > 1 ? 's' : ''}` : 'Aucun', tools],
  ];
  return `<div class="tiles">${t.map(([a, b, act], i) => `<button class="tile${act ? ' act' : ''}${i === cur ? ' cur' : ''}"><small>${a}</small><b>${b}</b></button>`).join('')}</div>`;
};
const headC = `<header class="hd">${ib(I.down, 'Réduire')}<h1>Métronome</h1><button class="tb">${I.book}Presets</button>${ib(I.tune, 'Options')}</header>`;
const sideC = (s) =>
  `<div class="side">${tilesC(s, s.ramp ? 3 : 0)}${
    s.ramp
      ? seg(['Montée', 'Silences', 'Polyrythme'], 0) + list(...rampFields())
      : s.short
        ? mesure7()
        : list(meterChoice(0), blk('Temps joués', seg(JAZZ, s.jazz ? 1 : 0)), levelEditor(1, 4))
  }</div>`;
const pageC = (s) =>
  `<div class="app c wide">${headC}<div class="left">${s.b}<div class="stage"><div class="tn"><span class="unit">${s.u}</span><span class="num">${s.n}</span></div><div class="mark">${s.mark}</div></div>${cards(s)}${tilesC(s)}</div>${sideC(s)}${dockC(s)}</div>`;
/** A sheet of C slides between the beats and the bottom bar: both stay in reach. */
const sheetC = (s, title, body, bts = s.b) =>
  `<div class="app c s">${bts}<div class="mini-t"><span><span class="unit">${s.u}</span> <span class="num">${s.n}</span></span></div><div class="sheet"><div class="sh"><h2>${title}</h2>${ib(I.close, 'Fermer')}</div><div class="scroll">${body}</div></div>${dockC(s)}</div>`;

// ---------- Shared: mini-bar, list editor ----------

const lights = (n, on, heads) =>
  `<div class="lts">${Array.from({ length: n }, (_, i) => `<i class="${i === on ? 'on' : heads.includes(i) ? 'h' : ''}"></i>`).join('')}</div>`;
const mini = (l, t, d) =>
  `<div class="under"><picture><source media="(min-width:1100px) and (prefers-color-scheme:dark)" srcset="../../after/pc-dark/note.png"><source media="(min-width:1100px)" srcset="../../after/pc-light/note.png"><source media="(min-width:700px) and (prefers-color-scheme:dark)" srcset="../../after/tablet-dark/note.png"><source media="(min-width:700px)" srcset="../../after/tablet-light/note.png"><source media="(prefers-color-scheme:dark)" srcset="../../after/phone-dark/note.png"><img src="../../after/phone-light/note.png" alt=""></picture></div><div class="mm">${l}<div class="in"><button class="open" aria-label="Ouvrir le métronome">${I.up}<span style="min-width:0"><span class="t">${t}</span><small>${d}</small></span></button><button class="stp lg">−</button><button class="stp lg">+</button><button class="stop" aria-label="Arrêter">${I.stop}</button></div></div>`;

const step = (n, name, d, kind, dur) =>
  `<div class="blk"><b><span style="color:var(--ink);font-weight:600">${n}. ${name}</span><span>${d}</span></b><div class="f2">${sel(kind)}${dur ? sel(dur) : ''}${ib(I.up, 'Monter')}${ib(I.down, 'Descendre')}${ib(I.close, 'Retirer')}</div></div>`;
const listEdit = () =>
  list(
    step(1, 'Notes longues', `${Q} 60 · 4/4`, 'Minutes', '5'),
    step(2, 'Gammes', `${Q} 80 · 4/4`, 'Minutes', '5'),
    step(3, 'Sept temps', `${E8} 208 · 7/8`, 'Mesures', '32'),
  ) +
  `<button class="btn w">${I.plus}Ajouter un preset</button><div style="height:10px"></div>` +
  list(field('Pause entre les étapes', sel('5 s')), field('À la fin', sel('S’arrêter')));

// ---------- Files ----------

const S = STATES;
const PAGES = {};
for (const k of Object.keys(S)) {
  PAGES[`c-${k}`] = pageC(S[k]);
  if (k === 'seize' || k === 'poly') continue;
  PAGES[`a-${k}`] = pageA(S[k]);
  PAGES[`b-${k}`] = k === 'travail' ? pageB(S[k], 1, travailB()) : pageB(S[k], 0, clicB(S[k]));
}
const seven = { ...S.compose, b: beats(SEVEN, { sel: 4 }) };
const stop = S.arret;
PAGES['a-mesure'] = subA('Mesure', mesure7(), seven, seven.b);
PAGES['b-mesure'] = subA('Mesure', mesure7(), seven, seven.b);
PAGES['c-mesure'] = sheetC(seven, 'Mesure', mesure7());
PAGES['a-presets'] = subA(
  'Presets',
  seg(['Presets', 'Listes'], 0) + '<div style="height:10px"></div>' + saveForm() + presetRows(),
  stop,
);
PAGES['a-listes'] = subA(
  'Presets',
  seg(['Presets', 'Listes'], 1) + '<div style="height:10px"></div>' + listRows(),
  stop,
);
const libB =
  st('Presets').replace('class="st"', 'class="st" style="margin-top:0"') +
  saveForm() +
  presetRows() +
  st('Listes') +
  listRows();
PAGES['b-presets'] = pageB(stop, 2, libB);
PAGES['b-listes'] = pageB(stop, 2, `<div style="margin-top:-170px">${libB}</div>`);
PAGES['c-presets'] = sheetC(
  stop,
  'Presets',
  seg(['Presets', 'Listes'], 0) + '<div style="height:10px"></div>' + saveForm() + presetRows(),
);
PAGES['c-listes'] = sheetC(
  stop,
  'Presets',
  seg(['Presets', 'Listes'], 1) + '<div style="height:10px"></div>' + listRows(),
);
PAGES['c-outils'] = sheetC(
  S.travail,
  'Travail',
  seg(['Montée', 'Silences', 'Polyrythme'], 0) + list(...rampFields()),
);
PAGES['c-subdivision'] = sheetC(stop, 'Subdivision et swing', subdivBody());
PAGES['c-son'] = sheetC(stop, 'Son', sonBody());
PAGES['c-options'] = sheetC(stop, 'Options', optionsBody());
PAGES['x-liste-edition'] = subA('Échauffement', listEdit(), stop);
PAGES['x-mini-4-4'] = mini(lights(4, 1, [0]), `${Q} 120`, '4/4');
PAGES['x-mini-7-8'] = mini(lights(7, 2, [0, 2, 4]), `${E8} 208`, '7/8 · 2+2+3');
PAGES['x-mini-liste'] = mini(lights(12, 7, [0, 3, 6, 9]), `${E8} 180`, '12/8 · étape 2/4 · montée');

const WIDE = /-(arret|travail|compose)$|^x-mini-4-4$/;
for (const [name, body] of Object.entries(PAGES))
  writeFileSync(
    join(HERE, `${name}.html`),
    `<!doctype html>
<html lang="fr"${WIDE.test(name) ? ' data-wide data-pc' : ''}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Métronome · ${name}</title>
<link rel="stylesheet" href="../../../css/fonts.css" />
<link rel="stylesheet" href="../../../css/base.css" />
<style>${CSS}</style>
</head>
<body>${body}</body>
</html>
`,
  );
