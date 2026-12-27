// Foundations: writes the static mockups of the three directions (a, b, c), four screens each.
//   node design/mockups/fondations/build.mjs && node design/shoot.mjs mock fondations
// The staves are drawn once by the app's own engine and frozen as SVG; no script in the pages.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { staffSvg } from '../../../js/render-staff.js';
import { gridHtml } from '../../../js/grid.js';
import { sampleBackup, IDS } from '../../sample.mjs';
import { BASE, STYLES } from './styles.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const NOTE = sampleBackup(Date.UTC(2026, 11, 27)).notes[IDS.note];
const block = (id) => NOTE.blocks.find((b) => b.id === id);
const staff = (w) => `<div class="score">${staffSvg(block(IDS.staff), w).svg}</div>`;
const grid = () => `<div class="score">${gridHtml(block(IDS.grid), null, null)}</div>`;

// ---------- Icons: one family, 24 units, 1.8 stroke ----------

const ico = (d, fill = '') =>
  `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="${fill || 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
const I = {
  back: ico('M15 5l-7 7 7 7'),
  next: ico('M9 5l7 7-7 7'),
  down: ico('M6 9.5l6 6 6-6'),
  play: ico('M7 4.5v15l12.5-7.5z', 'currentColor'),
  plus: ico('M12 5v14M5 12h14'),
  minus: ico('M5 12h14'),
  check: ico('M5 12.5l4.5 4.5L19 7.5'),
  close: ico('M6 6l12 12M18 6L6 18'),
  more: ico(
    'M5 10.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6zM12 10.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6zM19 10.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z',
    'currentColor',
  ),
  share: ico('M12 15V4M8 7.5L12 3.5l4 4M5 12.5V20h14v-7.5'),
  pin: ico('M9 4h6l-1 6 3 3.5H7L10 10zM12 13.5V20'),
  metro: ico('M9.2 3.5h5.6L19 20.5H5zM6.6 15h10.8M12 15l5.5-9'),
  tune: ico('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4'),
  zoom: ico('M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.4 15.4L20 20'),
};

const btn = (cls, icon, label = '', name = '') =>
  `<button class="${cls}"${name ? ` aria-label="${name}"` : ''}>${icon ? I[icon] : ''}${label ? `<span>${label}</span>` : ''}</button>`;
const tog = (label, on) =>
  `<button class="tog${on ? ' on' : ''}" aria-pressed="${on}">${on ? I.check : ''}<span>${label}</span></button>`;
const opts = (list, sel, cls = '') =>
  `<div class="opts ${cls}">${list.map((x) => `<button class="opt${x === sel ? ' on' : ''}" aria-pressed="${x === sel}">${x === sel ? I.check : ''}<span>${x}</span></button>`).join('')}</div>`;
const seg = (list, sel) =>
  `<div class="seg">${list.map((x) => `<button class="${x === sel ? 'on' : ''}" aria-pressed="${x === sel}">${x}</button>`).join('')}</div>`;
const head = (text) => `<h2 class="st">${text}</h2>`;
const row = (name, hint, end = I.next, cls = '') =>
  `<button class="row ${cls}"><span class="rt"><b>${name}</b>${hint ? `<small>${hint}</small>` : ''}</span><span class="re">${end}</span></button>`;
const stepper = (v) =>
  `<div class="stepper">${btn('icon', 'minus', '', 'Moins')}<output>${v}</output>${btn('icon', 'plus', '', 'Plus')}</div>`;

// ---------- Screens ----------

const FOLDER = '<span class="dot"></span><span>Jazz › Standards</span>';
const TEXT = NOTE.blocks[0].text;

const note = {
  a: () => `<header class="bar">${btn('text', 'back', 'Notes')}<i></i>${btn('icon', 'metro', '', 'Métronome')}${btn('icon live', 'pin', '', 'Épinglée')}${btn('text', 'share', 'Partager')}</header>
<h1>${NOTE.title}</h1>
<div class="meta"><button class="text">${FOLDER}${I.down}</button><i></i><button class="text">${I.zoom}<span>100 %</span></button></div>
<p class="body">${TEXT}</p>
<section class="blk"><div class="ctl">${btn('text strong', 'play', 'Écouter')}<i></i>${tog('Swing', true)}${tog('Accords', true)}${tog('Clic', false)}</div>
<div class="vals"><button>Sol</button><button>1♭ · Fa</button><button>En ut</button><button>4/4</button><button>♩ = 132</button></div>${staff(358)}</section>
<section class="blk"><div class="ctl">${btn('text strong', 'play', 'Écouter')}<i></i>${tog('Clic', false)}</div>
<div class="vals"><button>Fa majeur</button><button>4/4</button><button>Medium Swing</button><button>♩ = 132</button><button>iReal</button></div>${grid()}</section>`,
  b: () => `<header class="bar">${btn('icon', 'back', '', 'Notes')}<i></i>${btn('icon live', 'pin', '', 'Épinglée')}</header>
<h1>${NOTE.title}</h1>
<div class="meta"><button class="tonal small">${FOLDER}${I.down}</button><i></i><button class="tonal small">100 %</button></div>
<p class="body">${TEXT}</p>
<section class="blk">${staff(326)}<div class="ctl">${btn('primary round', 'play', '', 'Écouter')}${stepper('♩ 132')}<i></i>${btn('tonal', 'tune', 'Réglages')}</div></section>
<section class="blk">${grid()}<div class="ctl">${btn('primary round', 'play', '', 'Écouter')}${stepper('♩ 132')}<i></i>${btn('tonal', 'tune', 'Réglages')}</div></section>
<nav class="dock">${btn('dk', 'metro', 'Métronome')}${btn('dk main', 'plus', 'Ajouter')}${btn('dk', 'share', 'Partager')}</nav>`,
  c: () => `<header class="bar">${btn('icon', 'back', '', 'Notes')}<button class="ht"><b>${NOTE.title}</b><small>${FOLDER}</small></button>${btn('icon', 'metro', '', 'Métronome')}${btn('icon', 'share', '', 'Partager')}${btn('icon', 'more', '', 'Épingler, zoom')}</header>
<p class="body">${TEXT}</p>
<section class="blk"><div class="strip">${btn('cell play', 'play', '', 'Écouter')}<button class="cell"><small>Tempo</small>132</button><button class="cell"><small>Mesure</small>4/4</button><button class="cell"><small>Clé</small>Sol 1♭</button><button class="cell"><small>Jeu</small>Swing</button>${btn('cell', 'tune', '', 'Instrument, accords, clic')}</div>${staff(334)}</section>
<section class="blk"><div class="strip">${btn('cell play', 'play', '', 'Écouter')}<button class="cell"><small>Tempo</small>132</button><button class="cell"><small>Mesure</small>4/4</button><button class="cell"><small>Tonalité</small>Fa</button><button class="cell"><small>Style</small>Swing</button>${btn('cell', 'tune', '', 'iReal, clic')}</div>${grid()}</section>`,
};

// D: the structure of C, the large titles of A where there is no staff.
const sw = (label, on, hint = '') =>
  `<button class="row" role="switch" aria-checked="${on}"><span class="rt"><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><span class="switch${on ? ' on' : ''}"></span></button>`;
const val = (v) => `<em>${v}</em>${I.next}`;
const line = (label, list, sel) => `<div class="line"><b>${label}</b>${seg(list, sel)}</div>`;
note.d = note.c;
/** The settings of a staff, opened from the last cell of its strip: everything the header holds today. */
const reglages = () =>
  `${note.c()}<div class="veil"></div><div class="sheet over"><div class="sh"><b>Réglages de la portée</b>${btn('icon', 'close', '', 'Fermer')}</div><div class="list"><div class="row flat"><span class="rt"><b>Tempo</b></span>${stepper('♩ 132')}</div>${row('Mesure', '', val('4/4'))}</div><div class="list"><div class="row flat"><span class="rt"><b>Clé</b></span>${seg(['Sol', 'Fa'], 'Sol')}</div>${row('Armure', '', val('1♭ · Fa / Ré m'))}${row('Instrument', '', val('En ut'))}</div><div class="list">${sw('Swing', true)}${sw('Accords', true)}${sw('Clic pendant l’écoute', false)}${row('Métronome du bloc', '')}</div></div>`;

const FAMILIES = [
  'Majeure',
  'Mineure mélodique',
  'Mineure harmonique',
  'Majeure harmonique',
  'Diminuée',
  'Par tons',
  'Augmentée',
  'Bebop',
  'Au hasard',
];
const MODES = ['Ionien', 'Dorien', 'Phrygien', 'Lydien', 'Mixolydien', 'Éolien', 'Locrien', 'Au hasard'];
const TONICS = ['Do', 'Sol', 'Ré', 'La', 'Mi', 'Si', 'Fa♯', 'Ré♭', 'La♭', 'Mi♭', 'Si♭', 'Fa'];
const circle = () =>
  `<div class="circle">${TONICS.map((x, k) => {
    const a = (k * Math.PI) / 6;
    return `<button class="opt${k ? '' : ' on'}" aria-pressed="${!k}" style="left:${(50 + 40 * Math.sin(a)).toFixed(1)}%;top:${(50 - 40 * Math.cos(a)).toFixed(1)}%">${x}</button>`;
  }).join('')}<button class="opt mid">Au hasard</button></div>`;

const top = {
  a: (back, title) =>
    `<header class="bar">${btn('text', 'back', back)}<i></i>${btn('icon', 'metro', '', 'Métronome')}</header><h1>${title}</h1>`,
  b: (back, title) =>
    `<header class="bar">${btn('icon', 'back', '', back)}<i></i>${btn('icon', 'metro', '', 'Métronome')}</header><h1>${title}</h1>`,
  c: (back, title) =>
    `<header class="bar">${btn('icon', 'back', '', back)}<div class="ht"><b>${title}</b></div>${btn('icon', 'metro', '', 'Métronome')}</header>`,
};
top.d = top.a;
const OPTIONS = '1 octave · Médium · Aller-retour · Croches';
const openGammes = (d) =>
  `${top[d]('Travail', 'Gammes')}${head('Gamme')}${opts(FAMILIES, 'Majeure', 'two')}${head('Mode')}${opts(MODES, 'Ionien', 'three')}${head('Tonique')}${circle()}<div class="list">${row('Instrument', 'En ut')}${row('Options', OPTIONS)}</div><div class="go">${btn('primary', '', 'Écrire la gamme')}</div>`;
const gammes = {
  a: () => openGammes('a'),
  b: () => openGammes('b'),
  c: () => {
    return `${top.c('Travail', 'Gammes')}${head('Quelle gamme')}<div class="list">${row('Gamme', '', val('Majeure'))}${row('Mode', '', val('Ionien'))}${row('Tonique', '', val('Do'))}${row('Instrument', '', val('En ut'))}</div>${head('Comment la jouer')}<div class="list">${line('Étendue', ['1 octave', '2 octaves'], '1 octave')}${line('Hauteur', ['Grave', 'Médium', 'Aigu'], 'Médium')}${line('Sens', ['Montant', 'Descendant', 'Aller-retour'], 'Aller-retour')}${line('Rythme', ['Noires', 'Croches', 'Triolets'], 'Croches')}</div><div class="go">${btn('primary', '', 'Écrire la gamme')}</div>`;
  },
};

const EXERCISES = [
  ['Placements', 'Toutes les façons de placer des notes dans une mesure'],
  ['Exercices aléatoires', '1, 2 ou 4 mesures à lire, tirées au hasard'],
  ['Gammes', 'Tous les modes, sur toutes les toniques'],
  ['Grilles aléatoires', 'Des accords au hasard, toutes qualités'],
];
const EAR = [
  ['Intervalles', "Reconnaître un intervalle à l'oreille"],
  ['Basse fixe', "Trouver la fondamentale au-dessus d'une basse"],
  ['Accords', "Reconnaître la qualité d'un accord"],
  ['Relevé de grille', "Écrire la grille d'une suite d'accords entendue"],
  ['Cadences', 'Écouter, boucler dans les 12 tons'],
];
const go = (cls) => btn(cls, 'play', '', 'Commencer');
const rows = (list) => `<div class="list">${list.map(([n, h]) => row(n, h)).join('')}</div>`;
const tiles = (list) =>
  `<div class="tiles">${list.map(([n, h]) => `<button class="tile"><b>${n}</b><small>${h}</small></button>`).join('')}</div>`;
const prog = (name, hint, cls) =>
  `<div class="row prog"><span class="rt"><b>${name}</b><small>${hint}</small></span>${go(cls)}</div>`;
const programs = (cls) =>
  `<div class="list">${prog('Routine du matin', '4 éléments · joué hier', cls)}${prog('Lecture à vue', '2 éléments', cls)}${row('Nouveau programme', '', I.plus)}</div>`;
const travail = {
  a: () =>
    `${top.a('Notes', 'Travail')}${head('Mes programmes')}${programs('icon strong')}${head('Exercices')}${rows(EXERCISES)}${head('Oreille')}${rows(EAR)}${head('Historique')}<div class="list">${row('8 séances', 'Dernière hier')}</div>`,
  b: () =>
    `${top.b('Notes', 'Travail')}${head('Mes programmes')}<section class="hero"><span class="rt"><b>Routine du matin</b><small>4 éléments · joué hier</small></span>${btn('primary', 'play', 'Commencer')}</section><div class="list">${prog('Lecture à vue', '2 éléments', 'tonal round')}${row('Nouveau programme', '', I.plus)}</div>${head('Exercices')}${tiles(EXERCISES)}${head('Oreille')}${tiles(EAR)}<div class="list">${row('Historique', '8 séances')}</div>`,
  c: () =>
    `${top.c('Notes', 'Travail')}${head('Mes programmes')}${programs('icon strong')}${head('Exercices')}<div class="list tight">${EXERCISES.map(([n]) => row(n, '')).join('')}</div>${head('Oreille')}<div class="list tight">${EAR.map(([n]) => row(n, '')).join('')}</div><div class="list tight">${row('Historique', '', `<em>8 séances</em>${I.next}`)}</div>`,
};

// Same content as C, under the large title.
gammes.d = () => gammes.c().replace(top.c('Travail', 'Gammes'), top.d('Travail', 'Gammes'));
travail.d = () => travail.c().replace(top.c('Notes', 'Travail'), top.d('Notes', 'Travail'));

/** The component board: what the first version would really put in the stylesheets. */
const pieces = (d) => {
  const s = STYLES[d];
  const swatch = (v, n) => `<span class="sw" style="background:var(${v})"></span><small>${n}</small>`;
  return `<h1>${s.name}</h1><p class="body">${s.idea}</p>
${head('Textes')}<div class="types">${s.type.map(([n, px, w]) => `<div><span style="font-size:${px}px;${w}">${n}</span><small>${px} px</small></div>`).join('')}</div>
${head('Espacements et rayons')}<div class="spaces">${s.space.map((v) => `<div><span style="width:${v}px;height:${v}px"></span><small>${v}</small></div>`).join('')}</div><div class="radii">${s.radius.map(([n, v]) => `<div><span style="border-radius:${v}px"></span><small>${n}</small></div>`).join('')}</div>
${head('Couleurs')}<div class="sws"><div>${swatch('--bg', 'Fond')}</div><div>${swatch('--surface', 'Surface')}</div><div>${swatch('--fill', 'Creux')}</div><div>${swatch('--muted', 'Second')}</div><div>${swatch('--ink', 'Encre')}</div><div>${swatch('--accent', 'Accent')}</div></div>
${head('Boutons')}<div class="wrapr">${btn('primary', '', 'Commencer')}${btn('tonal', 'plus', 'Ajouter')}${btn('text', '', 'Annuler')}${btn('icon', 'metro', '', 'Métronome')}</div><div class="wrapr">${btn('danger', '', 'Supprimer la note')}<button class="tonal" disabled><span>Indisponible</span></button></div>
${head('Bascules et choix')}<div class="wrapr">${tog('Swing', true)}${tog('Boucle', false)}${tog('Décompte', true)}</div>${seg(['Écrire', 'Modifier'], 'Écrire')}<div class="wrapr">${stepper('♩ 132')}</div>
${head('Champ')}<label class="field"><small>Nom du dossier</small><span>Harmonie</span></label>
${head('Feuille')}<div class="sheet"><div class="sh"><b>Ajouter</b>${btn('icon', 'close', '', 'Fermer')}</div><div class="list">${row('Texte libre', 'Gammes, impro, ce que tu veux')}${row('Une note', 'Toute la note, à lire pendant la séance')}${row("Un bloc d'une note", 'Une portée, une grille, un texte')}</div></div>`;
};

// ---------- Pages ----------

const page = (d, name, body) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Fondations ${d.toUpperCase()} · ${name}</title>
<link rel="stylesheet" href="../../../css/fonts.css" />
<link rel="stylesheet" href="../../../css/base.css" />
<link rel="stylesheet" href="../../../css/staff.css" />
<link rel="stylesheet" href="../../../css/grid.css" />
<style>${BASE}${STYLES[d].css}</style>
</head>
<body class="${d} ${name}"><main>${body}</main></body>
</html>
`;

for (const d of ['a', 'b', 'c', 'd']) {
  const screens = { note: note[d](), gammes: gammes[d](), travail: travail[d](), pieces: pieces(d) };
  if (d === 'd') screens.reglages = reglages();
  for (const [name, body] of Object.entries(screens))
    writeFileSync(join(HERE, `${d}-${name}.html`), page(d, name, body));
}
