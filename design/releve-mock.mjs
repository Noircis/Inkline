// Writes the mockups of the transcription block, as static pages: design/mockups/releve/*.html.
//
//   node design/releve-mock.mjs && node design/shoot.mjs mock releve
//
// Real tokens and pictograms, real staff (drawn by the app's own engine), no code of the app inside.
import { readFileSync, writeFileSync } from 'node:fs';
import { initLang } from '../js/i18n.js';
import * as icons from '../js/ui/icons.js';
import { staffSvg } from '../js/render-staff.js';
import { esc } from '../js/util.js';
import { sampleBackup, IDS } from './sample.mjs';

initLang('fr');
const OUT = new URL('./mockups/releve/', import.meta.url);

const icon = (d) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="${d}"/></svg>`;
const I = {
  back: icon('M15 5l-7 7 7 7'),
  undo: icon('M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3'),
  start: icon('M6 4v16M20 12H10M14 8l-4 4 4 4'),
  end: icon('M18 4v16M4 12h10M10 8l4 4-4 4'),
  note: icon('M4 5h16v11H11l-4 4v-4H4z'),
  bin: icon('M5 7h14M10 4h4M7 7l1 13h8l1-13'),
  dots: icon('M6 12h.01M12 12h.01M18 12h.01'),
  file: icon(
    'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  ),
  link: icon('M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'),
  list: icon('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'),
  pause: icon('M8 5v14M16 5v14'),
  plus: icon('M12 5v14M5 12h14'),
  back2: icon('M11 6l-6 6 6 6M19 6l-6 6 6 6'),
};

/** Seconds as "1:04,2". */
const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;

const REGIONS = [
  { a: 48, b: 60.6, n: 'Thème A', c: 'Doublé à l’octave par la basse' },
  { a: 62.1, b: 67.4, n: 'Lick mesure 12', c: 'Approche chromatique vers la tierce de Si♭7' },
  { a: 66.2, b: 81, n: 'Pont', c: 'Trois fois la même cellule' },
  { a: 118, b: 131, n: 'Fin du solo', c: '' },
];
const SEL = REGIONS[1];
const NOW = 64.2;
const LENGTH = 332;

// ---------- Pieces ----------

const player = `<div class="player"><svg viewBox="0 0 390 219" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="390" height="219" fill="#16191d"/><circle cx="286" cy="58" r="92" fill="#3a2a34"/><circle cx="286" cy="58" r="52" fill="#5a3a4c"/>
<path d="M0 176 390 150V219H0z" fill="#0c0e10"/><g fill="#d8dcdf">${Array.from({ length: 13 }, (_, k) => `<path d="M${20 + k * 27} ${187 - k * 1.7}l25-1.6 2 26-26 1.6z"/>`).join('')}</g>
<g fill="#0c0e10">${[0, 1, 3, 4, 5, 7, 8, 10, 11].map((k) => `<path d="M${40 + k * 27} ${186 - k * 1.7}l13-.8 1 15-13 .8z"/>`).join('')}</g>
<path d="M120 168c6-44 22-66 46-70 8-22 38-20 40 2 0 12-6 18-10 22 22 10 30 28 34 40z" fill="#060708"/></svg><span>Lecteur YouTube</span></div>`;

const cover = `<div class="cover">${I.file}<div class="grow"><b>solo-parker.mp3</b><span class="muted">Fichier sur ce téléphone · 7,2 Mo</span></div></div>`;

const header = (left, title, right) =>
  `<header class="hd"><button class="tb">${I.back}${left}</button><h1 class="grow">${title}</h1>${right}</header>`;

const transport = ({ loop = true, rate = '70 %', small = false } = {}) => `<div class="tr">
<div class="left"><div class="time num">${clock(NOW)}<small>sur 5:32</small></div>${small ? '' : `<button class="ib" aria-label="Reculer de 2 s">${I.back2}</button>`}</div>
<button class="play${small ? ' s' : ''}" aria-label="Pause">${I.pause}</button>
<div class="right"><button class="chip${loop ? ' on' : ''}" aria-label="Boucle">${icons.LOOP}</button><button class="chip num">${rate}</button></div></div>`;

/** Same waves at each run: a mockup must not change by itself. */
function wave(x0, x1, mid, h) {
  let d = '';
  for (let x = x0; x < x1; x += 3) {
    const v = Math.abs(Math.sin(x * 0.13) * Math.sin(x * 0.031 + 1) + 0.35 * Math.sin(x * 0.71)) * h + 2;
    d += `M${x} ${(mid - v).toFixed(1)}V${(mid + v).toFixed(1)}`;
  }
  return `<path d="${d}" stroke="var(--line)" stroke-width="1.6" stroke-linecap="round"/>`;
}

/**
 * Timeline as in a video editor: the red line of now stays in the middle, time slides under it.
 */
function timeline({ sound = false, selected = SEL, draft = null, px = 24, regions = REGIONS } = {}) {
  const x = (s) => 195 + (s - NOW) * px;
  const top = 30;
  const lane = 46;
  const wt = top + lane * 2 + 8;
  const H = wt + (sound ? 62 : 6);
  let s = '';
  for (let t = Math.ceil(NOW - 9); t <= NOW + 9; t++) {
    const major = t % 5 === 0;
    s += `<path d="M${x(t)} ${major ? 18 : 21}V26" stroke="var(--line)"/>`;
    if (major)
      s += `<text x="${x(t)}" y="13" text-anchor="middle">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</text>`;
  }
  s += `<path d="M0 27H390" stroke="var(--rule)"/>`;
  if (sound) s += wave(0, 390, wt + 28, 22);
  const shown = draft ? [...REGIONS.filter((g) => g !== SEL), draft] : regions;
  for (const g of shown) {
    const y = top + (g.n === 'Pont' ? lane : 0) + 4;
    const [l, r] = [x(g.a), x(g.b)];
    if (r < 0 || l > 390) continue;
    const on = g === selected || g === draft;
    const w = r - l;
    s += `<g class="${on ? 'on' : ''}">`;
    if (on && sound)
      s += `<rect x="${l}" y="${wt}" width="${w}" height="56" fill="var(--accent)" opacity=".14"/>`;
    s += `<rect x="${l}" y="${y}" width="${w}" height="38" rx="6" fill="var(${on ? '--accent-soft' : '--fill'})" stroke="var(${on ? '--accent' : '--line'})" stroke-width="${on ? 2 : 1}"${g === draft ? ' stroke-dasharray="5 4"' : ''}/>`;
    if (on && g !== draft)
      for (const [hx, d] of [
        [l - 16, 'M-3-6v12M2-6v12'],
        [r, 'M-3-6v12M2-6v12'],
      ])
        s += `<rect x="${hx}" y="${y}" width="16" height="38" rx="5" fill="var(--accent)"/><path transform="translate(${hx + 8.5} ${y + 19})" d="${d}" stroke="var(--bg)" stroke-width="2" stroke-linecap="round"/>`;
    s += `<text class="rn" x="${Math.max(l, 0) + 10}" y="${y + 24}">${g === draft ? '' : esc(g.n)}</text></g>`;
  }
  s += `<path d="M195 14V${H}" stroke="var(--ink)" stroke-width="2.5"/><path d="M188 12h14l-7 9z" fill="var(--ink)"/>`;
  return `<div class="tl"><svg viewBox="0 0 390 ${H}" height="${H}">${s}</svg></div><div class="tl over">${strip(36, regions)}</div>`;
}

/** The whole recording in one strip, with its passages. */
function strip(h = 40, regions = REGIONS, playing = true) {
  const x = (s) => 12 + (s / LENGTH) * 366;
  const bars = regions
    .map(
      (g) =>
        `<rect x="${x(g.a)}" y="${h / 2 - 9}" width="${x(g.b) - x(g.a)}" height="18" rx="4" fill="var(${g === SEL && playing ? '--accent' : '--line'})"${g === SEL && playing ? '' : ' opacity=".55"'}/>`,
    )
    .join('');
  return `<svg viewBox="0 0 390 ${h}" height="${h}" width="100%" style="display:block;flex:none"><rect x="12" y="${h / 2 - 3}" width="366" height="6" rx="3" fill="var(--fill)"/>${bars}${playing ? `<path d="M${x(NOW)} 4V${h - 4}" stroke="var(--ink)" stroke-width="2.5"/>` : ''}</svg>`;
}

const tools = (list) =>
  `<nav class="tools2">${list.map(([i, l, on, off]) => `<button class="${on ? 'on' : ''}"${off ? ' disabled' : ''}>${i}<span>${l}</span></button>`).join('')}</nav>`;

const edges = `<div class="edges num">${[
  ['Début', SEL.a],
  ['Fin', SEL.b],
]
  .map(
    ([l, v]) =>
      `<div class="edge"><button aria-label="Moins 0,1 s">−</button><div><small>${l}</small>${clock(v)}</div><button aria-label="Plus 0,1 s">+</button></div>`,
  )
  .join('')}</div>`;

const staffBlock = Object.values(sampleBackup().notes)
  .find((n) => n.id === IDS.note)
  .blocks.find((b) => b.type === 'staff');
const staff = (n, cursor = true) =>
  `<div class="card act"><h2>Portée</h2><div class="sv">${staffSvg({ ...staffBlock, items: staffBlock.items.slice(0, n) }, 340, { cursor }).svg}</div></div>`;

const page0 = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
/** The staff palette as it is in the app, its two sub-menus closed. */
const palette = page0
  .slice(page0.indexOf('<div id="palette"'), page0.indexOf('<div id="', page0.indexOf('data-dur="w"')))
  .replace('id="palette" hidden', 'id="palette"')
  .replace('<div class="pal-hint" id="palInfo" role="status"></div>', '');

const row = (g, { more = false } = {}) =>
  `<div class="ps${g === SEL ? ' on' : ''}">${g === SEL ? icons.LOOP : icons.PLAY}<div class="grow"><b>${esc(g.n)}</b><small><span class="num">${clock(g.a)} à ${clock(g.b)}</span>${g.c && !more ? ' · ' + esc(g.c) : ''}</small></div><button class="ib" aria-label="Options">${I.dots}</button></div>`;

const rates = `<div class="rates num">${[50, 60, 70, 80, 90, 100].map((r) => `<button class="chip${r === 70 ? ' on' : ''}">${r}</button>`).join('')}</div>`;

const page = (name, title, body) =>
  writeFileSync(
    new URL(`${name}.html`, OUT),
    `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Relevé · ${title}</title>
${['fonts', 'base', 'staff', 'staff-modes'].map((c) => `<link rel="stylesheet" href="../../../css/${c}.css" />`).join('\n')}
<link rel="stylesheet" href="releve.css" />
</head>
<body><div class="app">${body}</div></body>
</html>
`,
  );

const TITLE = 'Solo de Parker';
const undo = `<button class="ib" aria-label="Annuler">${I.undo}</button>`;

// ---------- A: editing table ----------

const CHOSEN = [
  [icons.LOOP, 'Boucler', true],
  [I.note, 'Annoter'],
  [icons.PENCIL, 'Écrire'],
  [I.bin, 'Supprimer'],
  [icons.CROSS, 'Fermer'],
];
const NONE = [
  [I.start, 'Début'],
  [I.end, 'Fin'],
  [I.list, 'Passages'],
  [icons.TUNE, 'Vitesse'],
  [icons.PENCIL, 'Écrire'],
];
page(
  'a-passage',
  'A, un passage choisi',
  header('Note', TITLE, undo) +
    player +
    transport() +
    timeline() +
    `<div class="pn"><h2>${SEL.n}</h2>${edges}<p class="cm">${SEL.c}</p><h2>Vitesse</h2>${rates}</div>` +
    tools(CHOSEN),
);
const draft = { a: 62.1, b: NOW, n: 'Nouveau' };
page(
  'a-debut',
  'A, début posé',
  header('Note', TITLE, undo) +
    player +
    transport({ loop: false, rate: '100 %' }) +
    timeline({ draft, selected: null }) +
    `<div class="pn"><h2>Début posé à ${clock(draft.a)}</h2><p class="cm">Appuie sur Fin quand le passage se termine. Il tournera en boucle tout de suite.</p><h2>Vitesse</h2>${rates.replace(' on">70', '">70').replace('">100', ' on">100')}</div>` +
    tools(NONE.map((t) => (t[1] === 'Fin' ? [...t, true] : t))),
);
page(
  'a-audio',
  'A, fichier audio',
  header('Note', TITLE, undo) +
    cover +
    transport({ rate: '50 %' }) +
    timeline({ sound: true }) +
    `<div class="pn"><h2>${SEL.n}</h2>${edges}<p class="cm">${SEL.c}</p><h2>Vitesse</h2>${rates.replace(' on">70', '">70').replace('">50', ' on">50')}</div>` +
    tools(CHOSEN),
);
page(
  'a-ecrire',
  'A, on écrit la musique',
  player +
    `<div class="tl">${strip(34)}</div>` +
    `<div class="tr"><button class="play s" aria-label="Pause">${I.pause}</button><div class="grow"><b>${SEL.n}</b><br><small class="muted num">boucle · 70 %</small></div><button class="ib" aria-label="Reculer de 2 s">${I.back2}</button><button class="chip">Repérer</button></div>` +
    `<div class="note">${staff(8)}</div>` +
    palette,
);

// ---------- B: inside the note ----------

const inNote =
  header(
    'Notes',
    '',
    `<button class="ib" aria-label="Métronome">${icons.METRONOME}</button><button class="chip">Partager</button>`,
  ) +
  player +
  `<div class="tl">${strip()}</div>` +
  transport({ small: true });
page(
  'b-note',
  'B, dans la note',
  inNote +
    `<div class="note"><div class="card"><h2>Relevé · ${TITLE}</h2><div class="flat">${REGIONS.slice(0, 3)
      .map((g) => row(g))
      .join('')}</div></div>${staff(8)}</div>` +
    `<div class="dockb"><button class="chip big">${I.start}Début</button><button class="chip big">${I.end}Fin</button></div>`,
);
page(
  'b-passage',
  'B, régler un passage',
  inNote +
    `<div class="note"><div class="card"><h2>Relevé · ${TITLE}</h2><div class="flat">${REGIONS.slice(0, 2)
      .map((g) => row(g))
      .join('')}</div></div></div>` +
    `<div class="sheet"><div class="shead"><h2 class="grow">Passage</h2><button class="tb"><b>Terminé</b></button></div><div class="fld">${SEL.n}</div>${edges}<div class="fld area">${SEL.c}</div><div class="rates"><button class="chip on">${icons.LOOP}Boucler</button><button class="chip">${I.bin}Supprimer</button></div></div>`,
);

// ---------- C: list of passages ----------

page(
  'c-passages',
  'C, la liste des passages',
  header('Note', TITLE, undo) +
    player +
    `<div class="tl">${strip()}</div>` +
    `<div class="tr"><button class="ib" aria-label="Reculer de 2 s">${I.back2}</button><button class="play s" aria-label="Pause">${I.pause}</button><div class="grow">${rates}</div></div>` +
    `<div class="note">${REGIONS.map((g) => (g === SEL ? `<div class="card act" style="padding:6px 10px 12px"><div class="flat">${row(g, { more: true }).replace('ps on', 'ps').replace('class="ps"', 'class="ps" style="border:0"')}</div>${edges}<p class="cm" style="margin-top:10px">${g.c}</p></div>` : row(g))).join('')}</div>` +
    `<div class="dockb"><button class="chip big ink">${I.plus}Marquer un passage</button></div>`,
);

// ---------- Choosing the recording ----------

const behind = `${header('Notes', '', `<button class="chip">Partager</button>`)}<div class="note"><h1 style="font:700 var(--t-title)/1.15 var(--f-display);padding:4px 5px 12px">Blues en fa, idées de solo</h1>${staff(16, false).replace(' act', '')}</div>`;
page(
  's-source',
  'Choisir la source',
  behind +
    `<div class="veil"></div><div class="sheet"><div class="shead"><h2 class="grow">Nouveau relevé</h2><button class="ib" aria-label="Fermer">${icons.CROSS}</button></div>
<div class="fld">${icons.LOUPE}<span class="muted">Chercher sur YouTube ou coller un lien</span></div>
<div><div class="ch">${I.file}<div class="grow"><b>Fichier audio</b><small>Copié dans Inkline. Marche hors ligne, sans publicité.</small></div>${icons.CHEVRON_RIGHT}</div></div>
<p class="muted" style="font-size:var(--t-s)">Une recherche ou une vidéo contacte YouTube. Rien ne part avant.</p></div>`,
);
const FOUND = [
  ['Charlie Parker, Blues for Alice', 'Jazz Archive · 2:47'],
  ['Blues for Alice, solo ralenti', 'Atelier Bebop · 5:32'],
  ['Blues for Alice, play-along en fa', 'Backing Room · 6:10'],
  ['Analyse du solo de Parker', 'Leçons de sax · 12:04'],
  ['Blues for Alice en trio', 'Petit Club · 4:21'],
];
page(
  's-recherche',
  'Résultats de recherche',
  header('Retour', 'Chercher une vidéo', '<span class="ib"></span>') +
    `<div class="pn"><div class="fld" style="background:var(--surface);flex:none">${icons.LOUPE}<span class="grow">blues for alice</span>${icons.CROSS}</div><div>${FOUND.map(([t, c]) => `<div class="ch"><div class="grow"><b>${esc(t)}</b><small>${esc(c)}</small></div>${I.plus}</div>`).join('')}</div><p class="muted" style="font-size:var(--t-s)">Résultats fournis par YouTube.</p></div>`,
);

// ---------- A, the other states ----------

page(
  'a-vide',
  'A, aucun passage',
  header('Note', TITLE, undo) +
    player +
    transport({ loop: false, rate: '100 %' }) +
    timeline({ regions: [], selected: null }) +
    `<div class="pn"><h2>Aucun passage</h2><p class="cm">Pendant l’écoute, appuie sur Début, puis sur Fin. Le passage tournera en boucle.</p><h2>Vitesse</h2>${rates.replace(' on">70', '">70').replace('">100', ' on">100')}</div>` +
    tools(NONE.map(([i, l]) => [i, l, false, l === 'Fin'])),
);
page(
  'a-annoter',
  'A, annoter un passage',
  header('Note', TITLE, undo) +
    player +
    `<div class="sheet under"><div class="shead"><h2 class="grow">Annoter</h2><button class="tb"><b>Terminé</b></button></div><div class="fld">${SEL.n}</div><div class="fld area on">${SEL.c}<i class="caret"></i></div></div><div class="kb">Clavier du téléphone</div>`,
);
page(
  'a-passages',
  'A, tous les passages',
  header('Note', TITLE, undo) +
    player +
    `<div class="sheet under full"><div class="shead"><h2 class="grow">4 passages</h2><button class="ib" aria-label="Fermer">${icons.CROSS}</button></div><div class="flat">${REGIONS.map((g) => row(g)).join('')}</div></div>`,
);

/** The block as it stays in the note: everything can be read without contacting anyone. */
const block = (source, open, message = '') =>
  `<div class="card"><h2>Relevé</h2><div class="bh"><div class="grow"><b>${TITLE}</b><small class="muted">${source}</small></div>${open}</div>${message}${strip(36, REGIONS, false)}<div class="flat">${REGIONS.slice(
    0,
    3,
  )
    .map((g) => row(g).replace('ps on', 'ps').replace(icons.LOOP, icons.PLAY))
    .join('')}</div><p class="muted" style="padding-top:10px">et 1 autre passage</p></div>`;
const noteHead = `${header('Notes', '', `<button class="chip">Partager</button>`)}`;
const noteTitle = `<h1 style="font:700 var(--t-title)/1.15 var(--f-display);padding:4px 5px 12px">Blues en fa, idées de solo</h1>`;
const ink = (label) => `<button class="chip ink">${label}</button>`;
page(
  'a-bloc',
  'Le bloc dans la note',
  noteHead +
    `<div class="note">${noteTitle}${block('YouTube · 5:32', ink('Ouvrir'))}${staff(16, false).replace(' act', '')}</div>`,
);

// ---------- Consent and errors ----------

page(
  'e-accord',
  'Premier contact avec YouTube',
  noteHead +
    `<div class="note">${noteTitle}${block('YouTube · 5:32', ink('Ouvrir'))}</div>` +
    `<div class="veil"></div><div class="sheet"><div class="shead"><h2>Ouvrir une vidéo YouTube ?</h2></div><p>Inkline va contacter YouTube, un service de Google. Il verra ton adresse internet et la vidéo ouverte, et peut montrer de la publicité.</p><p>Tes notes, tes passages et tes commentaires restent sur ce téléphone.</p><div class="links"><u>Conditions de YouTube</u><u>Confidentialité de Google</u></div><div class="rates"><button class="chip">Pas maintenant</button><button class="chip ink">Accepter et ouvrir</button></div><p class="muted" style="font-size:var(--t-s)">Demandé une seule fois. Se retire dans les Réglages.</p></div>`,
);

/** What stands where the picture would be, when it cannot be there. */
const failure = (title, text, buttons) =>
  `<div class="fail"><b>${title}</b><p>${text}</p><div>${buttons}</div></div>`;
const silent = `${timeline()}<div class="pn"><h2>${SEL.n}</h2>${edges}<p class="cm">${SEL.c}</p></div>${tools(CHOSEN.map(([i, l]) => (l === 'Boucler' ? [i, l, false, true] : [i, l])))}`;
page(
  'e-video',
  'Vidéo refusée',
  header('Note', TITLE, undo) +
    failure(
      'Cette vidéo ne peut pas être lue ici',
      'Son auteur l’interdit, ou elle n’existe plus. Tes passages sont gardés.',
      `<button class="chip">Ouvrir dans YouTube</button><button class="chip">Changer de vidéo</button>`,
    ) +
    silent,
);
page(
  'e-reseau',
  'Pas de réseau',
  header('Note', TITLE, undo) +
    failure(
      'Pas de connexion',
      'La vidéo a besoin d’internet. Tu peux lire et modifier tes passages en attendant.',
      `<button class="chip">Réessayer</button>`,
    ) +
    silent,
);
page(
  'e-fichier',
  'Fichier absent',
  header('Note', TITLE, undo) +
    failure(
      'Le son n’est pas sur ce téléphone',
      'Les partages et les sauvegardes ne contiennent pas les sons. Choisis de nouveau solo-parker.mp3.',
      `<button class="chip ink">Choisir le fichier</button>`,
    ) +
    silent,
);
const wrong = (name, title, value, error, file) =>
  page(
    name,
    title,
    behind +
      `<div class="veil"></div><div class="sheet"><div class="shead"><h2 class="grow">Nouveau relevé</h2><button class="ib" aria-label="Fermer">${icons.CROSS}</button></div>
<div class="fld${file ? '' : ' bad'}">${icons.LOUPE}<span class="${file ? 'muted' : ''}">${value}</span></div>${file ? '' : `<p class="err">${error}</p>`}
<div><div class="ch">${I.file}<div class="grow"><b>Fichier audio</b><small>Copié dans Inkline. Marche hors ligne, sans publicité.</small></div>${icons.CHEVRON_RIGHT}</div></div>${file ? `<p class="err">${error}</p>` : ''}</div>`,
  );
wrong(
  'e-lien',
  'Lien non reconnu',
  'https://vimeo.com/76979871',
  'Ce lien n’est pas une vidéo YouTube. Colle un lien YouTube, ou tape des mots pour chercher.',
  false,
);
wrong(
  'e-place',
  'Plus assez de place',
  'Chercher sur YouTube ou coller un lien',
  'concert-entier.mp3 pèse 84 Mo, il reste 61 Mo pour Inkline. Rien n’a été copié. Libère de la place, ou choisis un fichier plus court.',
  true,
);
