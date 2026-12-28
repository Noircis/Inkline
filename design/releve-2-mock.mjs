// Writes the mockups of the revised editing table (2.48 tried on the phone): design/mockups/releve-2/*.html.
//
//   node design/releve-2-mock.mjs && node design/shoot.mjs mock releve-2
//
// Waveform, one button to mark a passage, deletion out of reach, speed in one line. See the README there.
import { writeFileSync } from 'node:fs';
import * as icons from '../js/ui/icons.js';

const OUT = new URL('./mockups/releve-2/', import.meta.url);
const icon = (d) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="${d}"/></svg>`;
const BACK = icon('M15 5l-7 7 7 7');
const UNDO = icon('M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3');
const DOTS = icon('M6 12h.01M12 12h.01M18 12h.01').replace('1.8', '3');
const MARK = icon('M5 5v14M19 5v14M9 12h6M12 9v6');
const STOP_MARK = icon('M19 4v16M4 12h11M11 8l4 4-4 4');

const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const LENGTH = 332;
const REGIONS = [
  { a: 53, b: 60.6, n: 'Thème A' },
  { a: 62.1, b: 67.4, n: 'Lick mesure 12', c: 'Approche chromatique vers la tierce de Si♭7' },
  { a: 66.2, b: 81, n: 'Pont' },
  { a: 118, b: 131, n: 'Fin du solo' },
];
const LICK = REGIONS[1];

/** Loudness at a time, from 0 to 1: notes that ring, in phrases. The same at each run. */
function loud(s) {
  const n = Math.floor(s * 3.2);
  const hit = 0.45 + 0.55 * Math.abs(Math.sin(n * 12.9898) * Math.cos(n * 4.1));
  const phrase = 0.35 + 0.65 * Math.abs(Math.sin(s * 0.42 + 0.6));
  return Math.max(0.05, hit * phrase * Math.exp(-1.7 * (s * 3.2 - n)));
}

/** Waveform between two places of the screen. */
function wave({ from, to, step, time, mid, h, color }) {
  let d = '';
  for (let x = Math.ceil(from / step) * step; x < to; x += step) {
    const s = time(x);
    if (s < 0 || s > LENGTH) continue;
    const v = loud(s) * h + 1;
    d += `M${x} ${(mid - v).toFixed(1)}V${(mid + v).toFixed(1)}`;
  }
  return `<path d="${d}" stroke="var(${color})" stroke-width="${step * 0.6}" stroke-linecap="round"/>`;
}

const TOP = 26;
const FLAG = 26;
const WAVE = 104;

/** Names in two rows, then the sound itself: the chosen passage is a tinted window on it. */
function timeline({ now, sel = null, from = null, regions = REGIONS }) {
  const px = 24;
  const x = (s) => 195 + (s - now) * px;
  const time = (p) => now + (p - 195) / px;
  const y0 = TOP + FLAG * 2 + 8;
  const H = y0 + WAVE + 6;
  let s = '';
  for (let t = Math.ceil(now - 9); t <= now + 9; t++) {
    const major = t % 5 === 0;
    s += `<path d="M${x(t)} ${major ? 17 : 20}V24" stroke="var(--line)"/>`;
    if (major)
      s += `<text x="${x(t)}" y="13" text-anchor="middle">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</text>`;
  }
  const span = from === null ? sel : { a: from, b: now, n: 'Nouveau passage' };
  const [l, r] = span ? [x(span.a), x(span.b)] : [0, 0];
  if (span) s += `<rect x="${l}" y="${y0}" width="${r - l}" height="${WAVE}" fill="var(--accent-soft)"/>`;
  const line = { step: 4, time, mid: y0 + WAVE / 2, h: WAVE / 2 - 6 };
  s += wave({ ...line, from: 0, to: 390, color: '--line' });
  if (span) s += wave({ ...line, from: l, to: r, color: '--accent' });
  for (const g of from === null ? regions : [...regions.filter((k) => k !== LICK), span]) {
    const [gl, gr] = [x(g.a), x(g.b)];
    if (gr < 0 || gl > 390) continue;
    const on = g === sel || g === span;
    const y = TOP + 4 + (g.n === 'Pont' ? FLAG : 0);
    s += `<rect x="${gl}" y="${y}" width="${gr - gl}" height="${FLAG - 4}" rx="4" fill="var(${on ? '--accent' : '--fill'})"${on ? '' : ' stroke="var(--line)"'}/>`;
    if (gr - Math.max(gl, 0) > 90)
      s += `<text class="rn" x="${Math.max(gl, 0) + 8}" y="${y + 15.5}"${on ? ' style="fill:var(--bg)"' : ''}>${g.n}</text>`;
  }
  if (span) {
    s += `<path d="M${l} ${y0}v${WAVE}" stroke="var(--accent)" stroke-width="2"/>`;
    if (from === null)
      s += `<path d="M${r} ${y0}v${WAVE}" stroke="var(--accent)" stroke-width="2"/>${[l, r]
        .map(
          (h) =>
            `<rect x="${h - 9}" y="${y0 + WAVE / 2 - 22}" width="18" height="44" rx="6" fill="var(--accent)"/><path d="M${h - 3} ${y0 + WAVE / 2 - 7}v14M${h + 3} ${y0 + WAVE / 2 - 7}v14" stroke="var(--bg)" stroke-width="2" stroke-linecap="round"/>`,
        )
        .join('')}`;
  }
  s += `<path d="M195 14V${H}" stroke="var(--ink)" stroke-width="2.5"/><path d="M188 12h14l-7 9z" fill="var(--ink)"/>`;
  return `<div class="tl"><svg viewBox="0 0 390 ${H}" height="${H}">${s}</svg></div>${whole(now, span, regions)}`;
}

/** The whole recording: its waveform, its passages, where we are. */
function whole(now, sel, regions) {
  const x = (s) => 12 + (s / LENGTH) * 366;
  const bars = regions
    .filter((g) => g !== LICK || !sel || sel === LICK)
    .map(
      (g) =>
        `<rect x="${x(g.a)}" y="33" width="${x(g.b) - x(g.a)}" height="5" rx="2.5" fill="var(${g === sel ? '--accent' : '--muted'})"/>`,
    )
    .join('');
  return `<div class="tl over"><svg viewBox="0 0 390 44" height="44">${wave({ from: 12, to: 378, step: 3, time: (p) => ((p - 12) / 366) * LENGTH, mid: 17, h: 12, color: '--line' })}${bars}<path d="M${x(now)} 3V41" stroke="var(--ink)" stroke-width="2.5"/></svg></div>`;
}

const header = (title) =>
  `<header class="hd"><button class="tb">${BACK}Note</button><h1 class="grow">${title}</h1><button class="ib" aria-label="Annuler">${UNDO}</button></header>`;

const PAUSE = icon('M8 5v14M16 5v14');
const transport = (now, rate) => `<div class="tr2">
<div class="time num">${clock(now)}<small>sur 5:32</small></div>
<button class="ib" aria-label="Reculer de 2 s">${icons.BACK}</button><button class="play" aria-label="Pause">${PAUSE}</button>
<div class="speed num"><button aria-label="Plus lentement">−</button><button class="v"><b>${rate} %</b><small>vitesse</small></button><button aria-label="Plus vite">+</button></div></div>`;

/** Always the same three places, whatever is selected. */
const bar = (now, from = null) =>
  from === null
    ? `<nav class="bar"><button class="side">${icons.LIST}<span>Passages</span></button><button class="mark">${MARK}<span>Marquer un passage</span></button><button class="side">${icons.PENCIL}<span>Écrire</span></button></nav>`
    : `<nav class="bar"><button class="side">${icons.CROSS}<span>Abandonner</span></button><button class="mark on">${STOP_MARK}<span>Finir ici<small class="num">${(now - from).toFixed(1).replace('.', ',')} s</small></span></button><button class="side" disabled>${icons.PENCIL}<span>Écrire</span></button></nav>`;

const edge = (label, v) =>
  `<div class="edge"><button aria-label="${label}, 0,1 s plus tôt">−</button><div><small>${label}</small>${clock(v)}</div><button aria-label="${label}, 0,1 s plus tard">+</button></div>`;

/** The passage chosen: its own settings, and its menu. */
const card = (g, menu = '') =>
  `<div class="pc"><div class="ph"><div class="grow"><b>${g.n}</b></div><button class="chip on">${icons.LOOP}Boucle</button><button class="ib${menu ? ' down' : ''}" aria-label="Autres actions">${DOTS}</button></div><div class="edges num">${edge('Début', g.a)}${edge('Fin', g.b)}</div><button class="cmt">${icons.COMMENT}<span class="grow">${g.c}</span></button>${menu}</div>`;

const hint = (title, text) => `<div class="pc plain"><b>${title}</b><p class="cm">${text}</p></div>`;

const page = (name, title, body) =>
  writeFileSync(
    new URL(`${name}.html`, OUT),
    `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Relevé, révision · ${title}</title>
<link rel="stylesheet" href="../../../css/fonts.css" />
<link rel="stylesheet" href="../../../css/base.css" />
<link rel="stylesheet" href="../releve/releve.css" />
<link rel="stylesheet" href="revision.css" />
</head>
<body><div class="app">${body}</div></body>
</html>
`,
  );

const screen = ({ now = 64.2, rate = 70, panel, over = '', from = null, ...tl }) =>
  header('Solo de Parker') +
  transport(now, rate) +
  timeline({ now, from, ...tl }) +
  `<div class="room">${panel}</div>${over}` +
  bar(now, from);

page(
  '1-ecoute',
  'on écoute',
  screen({
    now: 61.4,
    rate: 100,
    panel: hint('4 passages', 'Touche un passage de la frise pour le régler et le mettre en boucle.'),
  }),
);
page(
  '2-marquer',
  'on marque un passage',
  screen({
    now: 65.6,
    rate: 100,
    from: 62.1,
    panel: hint(
      `Commencé à ${clock(62.1)}`,
      'Laisse jouer, ou fais glisser la frise jusqu’à la fin du passage. Il tournera en boucle.',
    ),
  }),
);
page('3-passage', 'un passage choisi', screen({ sel: LICK, panel: card(LICK) }));
page(
  '4-menu',
  'le menu du passage',
  screen({
    sel: LICK,
    panel: card(
      LICK,
      `<div class="menu"><button>${icons.PENCIL}Renommer</button><button class="bad">${icons.TRASH}Supprimer ce passage</button></div>`,
    ),
  }),
);
page(
  '5-annuler',
  'supprimé, on peut revenir',
  screen({
    regions: REGIONS.filter((g) => g !== LICK),
    panel: hint('3 passages', 'Touche un passage de la frise pour le régler et le mettre en boucle.'),
    over: `<div class="snack"><span class="grow">« Lick mesure 12 » supprimé</span><button>Annuler</button></div>`,
  }),
);
page(
  '6-vitesse',
  'la vitesse en détail',
  screen({
    sel: LICK,
    panel: card(LICK),
    over: `<div class="veil"></div><div class="sheet"><div class="shead"><h2 class="grow">Vitesse</h2><button class="ib" aria-label="Fermer">${icons.CROSS}</button></div><div class="rates num">${[50, 60, 70, 80, 90, 100].map((r) => `<button class="chip${r === 70 ? ' on' : ''}">${r}</button>`).join('')}</div><div class="slide"><span>25</span><i><u></u></i><span>200</span></div><p class="muted">La hauteur du son ne change pas.</p></div>`,
  }),
);
