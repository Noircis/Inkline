// The three directions: tokens, scales and component styles. Read by build.mjs.

/** Writes the tokens of a direction for both themes. */
const theme = (light, dark) => {
  const vars = (o) =>
    Object.entries(o)
      .map(([k, v]) => `--${k}:${v};`)
      .join('');
  return `:root:root{${vars(light)}color-scheme:light}
@media (prefers-color-scheme:dark){:root:root{${vars(dark)}color-scheme:dark}}`;
};

/** Structure shared by the three directions: every control is at least 44 px high. */
export const BASE = `
main{max-width:720px;margin:0 auto;padding:0 16px 32px;min-height:100vh}
button{border:0;background:none;padding:0;min-height:44px;font:inherit;color:inherit;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-align:left}
.i{width:22px;height:22px;flex:none}
small{font-size:var(--t-small);color:var(--muted);font-weight:400}
h1,h2,p{margin:0}
h1{font-family:var(--f-display);font-weight:700;letter-spacing:-.015em;line-height:1.15;font-size:var(--t-title)}
.body{font-size:var(--t-body);line-height:1.5}
.bar{display:flex;align-items:center;min-height:56px}
.bar i,.ctl i,.meta i{flex:1}
.icon{min-width:44px}
.live{color:var(--accent)}
.dot{width:9px;height:9px;border-radius:50%;background:var(--fc-blue);flex:none}
.meta,.ctl,.vals,.wrapr{display:flex;align-items:center;flex-wrap:wrap}
.row{display:flex;width:100%;justify-content:space-between;align-items:center;gap:12px}
.rt{display:flex;flex-direction:column;min-width:0;flex:1}
.rt b,.line b{font-weight:500;font-size:var(--t-body)}
.re{display:flex;align-items:center;gap:6px;color:var(--muted)}
.re em{font-style:normal;color:var(--ink)}
.re .i{width:18px;height:18px}
.tog .i,.opt .i{width:16px;height:16px;stroke-width:2.4}
.opts{display:flex;flex-wrap:wrap}
.circle{position:relative;width:300px;height:300px;margin:0 auto}
.circle .opt{position:absolute;transform:translate(-50%,-50%);width:48px;height:48px;min-height:0;padding:0;border-radius:50%}
.circle .mid{left:50%;top:50%;width:92px;height:92px;font-size:var(--t-small)}
.stepper{display:inline-flex;align-items:center}
.stepper output{font-weight:600;min-width:52px;text-align:center;font-variant-numeric:tabular-nums}
.score{overflow:hidden}
.score svg{display:block;max-width:100%;height:auto}
.score .grid{padding-bottom:6px;row-gap:12px}
.score .gm{min-height:52px;justify-content:flex-start;gap:0}
.score .gm.add{justify-content:center}
.seg{display:flex}
.seg button{flex:1;justify-content:center;white-space:nowrap}
.types>div{display:flex;justify-content:space-between;align-items:baseline;padding:4px 0}
.spaces,.radii{display:flex;gap:16px;align-items:flex-end;margin-bottom:12px}
.spaces>div,.radii>div,.sws>div{display:flex;flex-direction:column;align-items:center;gap:4px}
.spaces span{background:var(--accent);display:block}
.radii span{width:56px;height:40px;background:var(--fill);border:1.5px solid var(--muted);display:block}
.sws{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.sw{width:100%;height:44px;border-radius:8px;border:1px solid var(--rule)}
.wrapr{gap:8px;margin-bottom:8px}
.wrapr+.seg,.seg+.wrapr{margin-top:8px}
button:disabled{opacity:.45}
.danger{color:var(--danger)}
.field{display:flex;flex-direction:column}
.sh{display:flex;justify-content:space-between;align-items:center}
.pieces main{padding-top:24px}
`;

export const STYLES = {
  // ---------- A ----------
  a: {
    name: 'A · La page',
    idea: "L'interface s'efface : pas de cadres, la hiérarchie vient du texte et du blanc. La portée occupe toute la largeur.",
    type: [
      ['Grand titre', 30, 'font-family:var(--f-display);font-weight:700'],
      ['Titre de section', 19, 'font-family:var(--f-display);font-weight:700'],
      ['Texte et boutons', 16, ''],
      ['Précision et réglages', 14, 'color:var(--muted)'],
    ],
    space: [4, 8, 16, 24, 40],
    radius: [
      ['Commande 8', 8],
      ['Feuille 20', 20],
    ],
    css:
      theme(
        {
          bg: '#ffffff',
          surface: '#ffffff',
          fill: '#eef0f5',
          ink: '#12151c',
          muted: '#5a6172',
          line: '#8b92a1',
          rule: '#e0e3ea',
          accent: '#2b47c9',
          'accent-soft': '#e6eafb',
          on: '#ffffff',
          danger: '#b52f25',
          't-title': '30px',
          't-body': '16px',
          't-small': '14px',
        },
        {
          bg: '#0e1014',
          surface: '#0e1014',
          fill: '#1e222b',
          ink: '#eceef3',
          muted: '#9ca4b4',
          line: '#6d7585',
          rule: '#282d37',
          accent: '#9dafff',
          'accent-soft': '#232b4b',
          on: '#0e1014',
          danger: '#ff8478',
          't-title': '30px',
          't-body': '16px',
          't-small': '14px',
        },
      ) +
      `
.bar .text:first-child{margin-left:-6px}
.text{padding:0 6px;font-weight:500}
.bar .text .i{width:20px;height:20px}
.strong{color:var(--accent);font-weight:600}
h1{margin:4px 0 4px}
.meta{margin:0 -6px 8px;color:var(--muted)}
.meta .text{font-size:14px;font-weight:500}
.meta .i{width:16px;height:16px}
.st{font-family:var(--f-display);font-weight:700;font-size:19px;line-height:1.25;margin:40px 0 8px}
.blk{margin-top:24px;padding-top:4px;border-top:1px solid var(--rule)}
.ctl{gap:2px;margin:0 -6px}
.tog{min-width:44px;padding:0 8px;color:var(--muted);font-size:14px;gap:4px}
.tog.on{color:var(--ink);font-weight:600}
.tog.on .i{color:var(--accent)}
.vals{margin:-6px -6px 4px;color:var(--muted)}
.vals button{min-width:44px;padding:0 6px;font-size:14px;text-decoration:underline;text-decoration-color:var(--line);text-decoration-thickness:1px;text-underline-offset:4px}
.opts{gap:0 4px;margin:0 -10px}
.opt{padding:0 10px;border-radius:8px;gap:4px}
.opt.on{background:var(--accent-soft);color:var(--accent);font-weight:600}
.circle .opt{font-weight:500}
.circle .mid{color:var(--muted)}
.circle::before{content:'';position:absolute;inset:10%;border:1px solid var(--rule);border-radius:50%}
.circle .opt:not(.on){background:var(--bg)}
.row{min-height:60px;border-bottom:1px solid var(--rule);padding:8px 0}
.list .row:last-child{border-bottom:0}
.gammes .list{margin-top:24px}
.primary{background:var(--accent);color:var(--on);font-weight:600;border-radius:8px;padding:0 20px;min-height:48px}
.go{margin-top:24px}.go .primary{width:100%}
.tonal{padding:0 12px;border-radius:8px;background:var(--fill);font-weight:500}
.danger{padding:0 6px;font-weight:500}
.seg{background:var(--fill);border-radius:8px;padding:2px}
.seg .on{background:var(--bg);border-radius:6px;font-weight:600;box-shadow:0 0 0 1px var(--line)}
.field{border-bottom:1.5px solid var(--muted);padding:4px 0 8px}
.sheet{border-radius:20px 20px 0 0;box-shadow:0 -8px 32px rgb(0 0 0/.16);padding:16px 16px 8px;margin:0 -16px;background:var(--surface);border-top:1px solid var(--rule)}
.sh b{font-family:var(--f-display);font-size:19px}
`,
  },
  // ---------- B ----------
  b: {
    name: 'B · Le pupitre',
    idea: "Tout tombe sous le pouce : grandes zones pleines, actions en bas de l'écran, l'état choisi se voit de loin, téléphone posé sur un pupitre.",
    type: [
      ['Grand titre', 28, 'font-family:var(--f-display);font-weight:700'],
      ['Titre de carte, de feuille', 20, 'font-family:var(--f-display);font-weight:700'],
      ['Titre de section', 17, 'font-weight:600'],
      ['Texte et boutons', 16, 'font-weight:500'],
      ['Précision', 14, 'color:var(--muted)'],
    ],
    space: [4, 8, 12, 20, 32],
    radius: [
      ['Commande 14', 14],
      ['Carte 22', 22],
      ['Rond', 99],
    ],
    css:
      theme(
        {
          bg: '#e9efed',
          surface: '#fbfdfc',
          fill: '#d5e2de',
          ink: '#10201c',
          muted: '#475a54',
          line: '#84958f',
          rule: '#cfdbd7',
          accent: '#0a6152',
          'accent-soft': '#c6e6dd',
          on: '#ffffff',
          danger: '#a8322a',
          't-title': '28px',
          't-body': '16px',
          't-small': '14px',
        },
        {
          bg: '#0c1412',
          surface: '#17211e',
          fill: '#26342f',
          ink: '#e6efec',
          muted: '#a1b3ad',
          line: '#6f827b',
          rule: '#2a3833',
          accent: '#7cd8c1',
          'accent-soft': '#1d463c',
          on: '#06231c',
          danger: '#ff8d80',
          't-title': '28px',
          't-body': '16px',
          't-small': '14px',
        },
      ) +
      `
main{padding-bottom:112px}
.bar{min-height:64px;gap:8px;margin:0 -4px}
.bar .icon{width:48px;height:48px;border-radius:50%;background:var(--surface)}
h1{margin:4px 0 12px}
.st{font-weight:600;font-size:17px;margin:32px 0 12px}
.primary{background:var(--accent);color:var(--on);font-weight:600;border-radius:99px;padding:0 24px;min-height:56px}
.tonal{background:var(--fill);border-radius:99px;padding:0 18px;min-height:48px;font-weight:500}
.tonal.small{min-height:44px;padding:0 14px;font-size:14px}
.tonal.small .i{width:16px;height:16px}
.round{width:56px;padding:0}
.tonal.round{width:52px;height:52px}
.meta{margin-bottom:16px}
.blk{background:var(--surface);border-radius:22px;padding:14px 16px 12px;margin-top:20px}
.ctl{gap:6px;flex-wrap:nowrap;margin-top:8px}
.ctl .primary.round{min-height:52px;width:52px}
.ctl .tonal{padding:0 12px;gap:4px}
.stepper output{min-width:46px}
.stepper{background:var(--fill);border-radius:99px;height:48px}
.dock{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:space-around;align-items:center;background:var(--surface);padding:8px 12px 12px;border-radius:22px 22px 0 0;box-shadow:0 -1px 0 var(--rule)}
.dk{flex-direction:column;gap:2px;font-size:14px;font-weight:500;min-width:96px;min-height:56px}
.dk.main{background:var(--accent);color:var(--on);border-radius:20px;font-weight:600}
.opts{display:grid;gap:8px}.two{grid-template-columns:1fr 1fr}.three{grid-template-columns:1fr 1fr}
.opt{background:var(--surface);border-radius:14px;min-height:52px;padding:0 8px;font-weight:500;text-align:center}
.opt.on{background:var(--accent);color:var(--on);font-weight:600}
.circle{width:336px;height:336px}
.circle .opt{width:54px;height:54px}.circle .mid{width:104px;height:104px}
.list{background:var(--surface);border-radius:22px;padding:4px 0;margin-top:12px}
.row{min-height:68px;padding:8px 18px}
.gammes .list{margin-top:24px}
.gammes main{padding-bottom:104px}
.go{position:fixed;left:0;right:0;bottom:0;padding:12px 16px 16px;background:var(--bg)}
.go .primary{width:100%}
.hero{background:var(--accent-soft);border-radius:22px;padding:18px;display:flex;align-items:center;gap:12px}
.hero b{font-family:var(--f-display);font-size:20px;font-weight:700}
.hero small{color:var(--ink)}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tile{background:var(--surface);border-radius:22px;padding:16px;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:4px;min-height:112px}
.tile b{font-weight:600}
.travail main{padding-bottom:32px}
.tog{background:var(--fill);border-radius:99px;padding:0 18px;min-height:48px;font-weight:500}
.tog.on{background:var(--accent);color:var(--on)}
.text{padding:0 16px;min-height:48px;font-weight:600;color:var(--accent)}
.wrapr .icon{width:48px;height:48px;border-radius:50%;background:var(--fill)}
.stepper .icon{background:none!important}
.danger{padding:0 18px;font-weight:600;min-height:48px}
.seg{background:var(--fill);border-radius:99px;padding:4px}
.seg button{border-radius:99px;font-weight:500}.seg .on{background:var(--accent);color:var(--on)}
.field{background:var(--surface);border-radius:14px;padding:10px 16px;border-bottom:2px solid var(--accent)}
.sheet{background:var(--surface);border-radius:28px 28px 0 0;padding:16px 0 8px;margin:0 -16px;box-shadow:0 0 0 1px var(--rule)}
.sheet .list{margin:0}.sh{padding:0 12px 0 18px}.sh b{font-family:var(--f-display);font-size:20px}
.pieces main{padding-bottom:0}
`,
  },
  // ---------- C ----------
  c: {
    name: "C · L'atelier",
    idea: "Un outil précis : les réglages tiennent sur une ligne qui montre leur valeur, le détail s'ouvre au toucher. Un maximum de musique à l'écran.",
    type: [
      ['Titre', 17, 'font-weight:600'],
      ['Texte et boutons', 15, ''],
      ['Titre de section', 13, 'font-weight:600'],
      ['Étiquette', 12, 'color:var(--muted)'],
    ],
    space: [4, 8, 12, 16, 24],
    radius: [
      ['Commande 8', 8],
      ['Groupe 12', 12],
    ],
    css:
      theme(
        {
          bg: '#eef0f1',
          surface: '#ffffff',
          fill: '#e3e6e8',
          ink: '#16191c',
          muted: '#565e66',
          line: '#8a929a',
          rule: '#d3d8dc',
          accent: '#a0296f',
          'accent-soft': '#f8e4ef',
          on: '#ffffff',
          danger: '#ad3024',
          't-title': '22px',
          't-body': '15px',
          't-small': '12px',
        },
        {
          bg: '#101214',
          surface: '#1a1d20',
          fill: '#2a2e33',
          ink: '#e9ecee',
          muted: '#a0a8b0',
          line: '#717981',
          rule: '#32373c',
          accent: '#f493c6',
          'accent-soft': '#46203a',
          on: '#16191c',
          danger: '#ff8a7c',
          't-title': '22px',
          't-body': '15px',
          't-small': '12px',
        },
      ) +
      `
main{padding:0 12px 24px}
.bar{min-height:52px;margin:0 -12px 12px;padding:0 4px;background:var(--surface);border-bottom:1px solid var(--rule)}
.ht{flex:1;min-width:0;display:flex;flex-direction:column}
.ht b{font-weight:600;font-size:17px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ht small{display:flex;align-items:center;gap:6px}
button.ht{align-items:flex-start;gap:0}
.note .ht{padding:4px 0}
.body{padding:0 4px}
.st{font-weight:600;font-size:13px;color:var(--muted);margin:24px 4px 8px}
.bar+.st{margin-top:16px}
.blk{background:var(--surface);border:1px solid var(--rule);border-radius:12px;padding:0 0 4px;margin-top:12px;overflow:hidden}
.score{padding:0 14px}
.strip{display:flex;border-bottom:1px solid var(--rule)}
.cell{flex:1 1 auto;min-width:44px;min-height:48px;padding:0 8px;flex-direction:column;gap:0;font-weight:600;font-size:15px;line-height:1.25;white-space:nowrap}
.cell+.cell{border-left:1px solid var(--rule)}
.cell small{font-size:12px}
.cell.play{background:var(--ink);color:var(--bg);min-width:52px}
.list{background:var(--surface);border:1px solid var(--rule);border-radius:12px;overflow:hidden}
.list+.list{margin-top:12px}
.row{min-height:56px;padding:6px 14px}
.tight .row,.gammes .row{min-height:48px}
.row+.row,.line+.line{border-top:1px solid var(--rule)}
.prog{padding-right:4px}
.icon.strong{color:var(--ink)}
.line{padding:10px 14px 12px}
.line b{display:block;margin-bottom:6px}
.seg{background:var(--fill);border-radius:8px;padding:2px}
.seg button{border-radius:6px;color:var(--muted)}
.seg .on{background:var(--surface);color:var(--accent);font-weight:600;box-shadow:0 0 0 1.5px var(--accent)}
.primary{background:var(--ink);color:var(--bg);font-weight:600;border-radius:8px;padding:0 18px;min-height:48px}
.gammes .go{margin-top:16px}.go .primary{width:100%}
.tonal,.wrapr .icon{border:1px solid var(--line);border-radius:8px;padding:0 14px;background:var(--surface);font-weight:500}
.wrapr .icon{padding:0}
.text{padding:0 12px;font-weight:500}
.danger{padding:0 12px;font-weight:500}
.tog{border:1px solid var(--line);border-radius:8px;padding:0 12px;background:var(--surface);font-weight:500}
.tog.on{border-color:var(--accent);color:var(--accent);background:var(--accent-soft);font-weight:600}
.stepper{border:1px solid var(--line);border-radius:8px;background:var(--surface)}
.stepper .icon{border:0;background:none}
.field{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:6px 12px}
.sheet{background:var(--bg);border-radius:14px 14px 0 0;padding:4px 12px 12px;margin:0 -12px;border:1px solid var(--rule);box-shadow:0 -4px 20px rgb(0 0 0/.14)}
.sh b{font-size:17px;font-weight:600}
`,
  },
};

// ---------- D: C with the large titles of A (second round) ----------
STYLES.d = {
  ...STYLES.c,
  name: "D · L'atelier, tour 2",
  idea: 'Avec une portée : barre compacte, la musique commence tout de suite. Sans portée : un grand titre dit où on est.',
  type: [['Grand titre', 30, 'font-family:var(--f-display);font-weight:700'], ...STYLES.c.type],
  css:
    STYLES.c.css +
    `
h1{font-size:30px;margin:4px 4px 8px}
.d:not(.note):not(.reglages) .bar{background:none;border:0;margin-bottom:0}
.bar .text{padding:0 10px 0 6px;gap:4px}
.bar .text .i{width:20px;height:20px}
h1+.st{margin-top:20px}
.reglages .ht{padding:4px 0}
.reglages{overflow:hidden}
.veil{z-index:5;position:fixed;inset:0;background:rgb(8 10 12/.5)}
.d .go{position:sticky;bottom:0;margin:8px -12px 0;padding:8px 12px 12px;background:var(--bg)}
.gammes main{padding-bottom:0}
.over{z-index:6;position:fixed;left:0;right:0;bottom:0;margin:0;padding-bottom:20px}
.over .row{min-height:52px}
.flat .seg{width:150px}
.flat{padding-right:8px}
.flat .stepper{border:0;background:none}
.switch{width:46px;height:28px;border-radius:99px;background:var(--fill);box-shadow:inset 0 0 0 1.5px var(--line);position:relative;flex:none}
.switch::after{content:'';position:absolute;left:5px;top:5px;width:18px;height:18px;border-radius:50%;background:var(--muted)}
.switch.on{background:var(--accent);box-shadow:none}
.switch.on::after{left:23px;background:var(--on)}
.pieces .bar{display:none}
`,
};
