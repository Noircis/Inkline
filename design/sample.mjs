// Realistic sample notebook for the captures: folders, notes, a practice program and its history.
// Built as a `.inkline` backup, so the app imports it through its own validation.

const DAY = 86400000;
const id = (s) => ('demo' + s + 'xxxxxxxx').slice(0, 12);

const text = (key, value) => ({ id: id(key), type: 'text', text: value });

/** Chart from "Bb7 Eb7 | F7 | …": one string per measure; `extra` adds marks to a measure. */
const chart = (key, meta, bars, extra = {}) => ({
  id: id(key),
  type: 'grid',
  time: '4/4',
  tempo: 120,
  style: 'Medium Swing',
  key: 'C',
  ...meta,
  measures: bars.map((m, i) => ({ ch: m.split(' ').filter(Boolean), ...extra[i] })),
});

/** Staff items from "q4 84 86b r:q": duration, position, accidental; `c` sets the chord symbols. */
const items = (line, chords = {}) =>
  line.split(' ').map((w, i) => {
    const rest = w.startsWith('r:');
    const [, d, dot, s, a] = w.replace('r:', '').match(/^(16|8|w|h|q)(\.?)(?:,(-?\d+))?([b#n])?$/);
    const it = { d };
    if (dot) it.dot = true;
    if (rest) it.r = true;
    else if (s !== undefined) it.s = +s;
    if (a) it.a = { b: -1, n: 0, '#': 1 }[a];
    if (chords[i]) it.c = chords[i];
    return it;
  });

const staff = (key, meta, line, chords) => ({
  id: id(key),
  type: 'staff',
  clef: 'treble',
  time: '4/4',
  tempo: 120,
  swing: false,
  ...meta,
  items: items(line, chords),
});

/** The backup, dated from `now`. */
export function sampleBackup(now = Date.now()) {
  const ago = (d, h = 0) => now - d * DAY - h * 3600000;
  const folders = [
    {
      id: id('fjazz'),
      name: 'Jazz',
      color: 'blue',
      created: ago(90),
      cats: [
        { id: id('cstd'), name: 'Standards' },
        { id: id('cphr'), name: 'Phrases' },
      ],
    },
    { id: id('fcour'), name: 'Cours de sax', color: 'orange', created: ago(80) },
    { id: id('fcomp'), name: 'Compositions', color: 'green', created: ago(60) },
  ];
  const [jazz, cours, compo] = folders.map((f) => f.id);
  const [std, phr] = folders[0].cats.map((c) => c.id);
  const note = (key, title, updated, blocks, more = {}) => ({
    id: id(key),
    title,
    created: updated - 5 * DAY,
    updated,
    blocks,
    ...more,
  });
  const notes = [
    note(
      'nblues',
      'Blues en fa, idées de solo',
      ago(0, 2),
      [
        text(
          'tblues',
          'Partir de la tierce sur le IV. Laisser respirer la mesure 4, puis relancer avec une levée.',
        ),
        staff(
          'sblues',
          { ks: -1, swing: true, tempo: 132 },
          '8,1 8,3 8,5 8,7b q,6 8,5 8,3 8,4 8,6 8,8 8,6 h,5 q,3 8,1 8,3 8,5 8,3 q,1 h,1 r:h',
          { 0: 'F7', 7: 'Bb7', 12: 'F7' },
        ),
        chart(
          'gblues',
          { key: 'F', tempo: 132 },
          ['F7', 'Bb7', 'F7', 'C-7 F7', 'Bb7', 'Bo7', 'F7', 'A-7 D7', 'G-7', 'C7', 'F7 D7', 'G-7 C7'],
          { 0: { sec: 'A', rs: true }, 11: { re: true } },
        ),
        staff('rblues', { clef: 'rhythm', swing: true, tempo: 132 }, 'q. 8 r:q 8 8 r:8 q 8 h'),
      ],
      { folder: jazz, cats: [std], pinned: true },
    ),
    note(
      'niivi',
      'ii V I dans les 12 tons',
      ago(1, 3),
      [
        staff('siivi', {}, '8,-1 8,1 8,3 8,5 8,4 8,3 8,2 8,1 8,2 8,4 8,6 8,8 8,7b 8,6 8,5 8,3 w,2', {
          0: 'D-7',
          8: 'G7',
          16: 'C^7',
        }),
        text('tiivi', 'Une tonalité par jour, 80 puis 100 à la noire.'),
      ],
      { folder: jazz, cats: [phr] },
    ),
    note(
      'nson',
      'Travail du son, cours du 12',
      ago(3),
      [
        text(
          'tson',
          'Notes filées, 8 temps, du si grave au fa aigu. Garder la gorge ouverte.\nHarmoniques sur si bémol grave : octave, quinte, double octave.\nEmbouchure : moins de pression sur les dents.',
        ),
      ],
      { folder: cours },
    ),
    note(
      'nvalse',
      'Valse pour Lou',
      ago(5),
      [
        staff(
          'svalse',
          { time: '3/4', ks: 1, tempo: 96 },
          'h,4 q,6 h,8 q,7 q,6 q,5 q,4 h.,5 h,6 q,8 h,7 q,6 q,5 q,4 q,3 h.,4',
          { 0: 'G^7', 2: 'E-7', 4: 'A-7', 7: 'D7', 8: 'B-7', 10: 'E-7', 12: 'A-7', 15: 'G^7' },
        ),
        chart(
          'gvalse',
          { time: '3/4', key: 'G', tempo: 96, style: 'Jazz Waltz' },
          ['G^7', 'E-7', 'A-7', 'D7', 'B-7', 'E-7', 'A-7 D7', 'G^7'],
          { 7: { fin: true } },
        ),
      ],
      { folder: compo },
    ),
    note(
      'nanat',
      'Turnaround en si bémol',
      ago(8),
      [chart('ganat', { key: 'Bb' }, ['Bb^7 G7', 'C-7 F7', 'D-7 G7', 'C-7 F7'], { 3: { fin: true } })],
      { folder: jazz, cats: [std] },
    ),
    note('nrepet', 'Répétition de jeudi', ago(12), [
      text(
        'trepet',
        'Intro à reprendre deux fois. Fin en ritardando.\nApporter le pied de micro et les partitions en si bémol.',
      ),
    ]),
    note(
      'ncalyp',
      'Rythme calypso',
      ago(16),
      [staff('rcalyp', { clef: 'rhythm', tempo: 180 }, '8 q 8 q q q. 8 h')],
      { folder: cours },
    ),
  ];

  const pid = IDS.program;
  const prog = {
    id: pid,
    name: 'Routine du matin',
    created: ago(40),
    updated: ago(1),
    items: [
      { id: id('it1'), kind: 'text', text: 'Notes filées', minutes: 5 },
      { id: id('it2'), kind: 'note', note: id('niivi'), minutes: 10 },
      { id: id('it3'), kind: 'block', note: id('nblues'), block: id('gblues'), minutes: 10 },
      { id: id('it4'), kind: 'text', text: 'Impro libre sur un standard' },
    ],
  };
  const prog2 = {
    id: id('prog2'),
    name: 'Lecture à vue',
    created: ago(30),
    updated: ago(6),
    items: [
      { id: id('it5'), kind: 'note', note: id('nvalse'), minutes: 5 },
      { id: id('it6'), kind: 'note', note: id('ncalyp'), minutes: 5 },
    ],
  };
  const tempos = [80, 84, 84, 92, 96, 100, 104, 112];
  const sessions = tempos.map((tempo, i) => {
    const start = ago((tempos.length - i) * 2 - 1, 3);
    return {
      id: id('sess' + i),
      program: pid,
      name: prog.name,
      start,
      end: start + 27 * 60000,
      items: [
        { item: id('it1'), label: 'Notes filées', seconds: 300 },
        { item: id('it2'), label: 'ii V I dans les 12 tons', seconds: 640, tempo },
        { item: id('it3'), label: 'Blues en fa, idées de solo · Grille', seconds: 560, tempo: tempo + 20 },
      ],
    };
  });
  const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
  return {
    app: 'inkline',
    version: 3,
    exported: now,
    notes: byId(notes),
    folders: byId(folders),
    programs: byId([prog, prog2]),
    sessions: byId(sessions),
  };
}

export const IDS = {
  note: id('nblues'),
  text: id('nson'),
  staff: id('sblues'),
  grid: id('gblues'),
  rhythm: id('rblues'),
  program: id('prog1'),
  item: id('it2'),
};
