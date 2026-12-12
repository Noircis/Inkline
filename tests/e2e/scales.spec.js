// Scales (2.19): settings, written scale, playback, "Add to…" a note and a program.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors, storedNotes, storedPractice } from './helpers.js';

test('scales: C♯ dorian with five sharps, played, added to a note and a program', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goScales');
  await page.click('[data-sc=mode][data-v="1"]');
  await page.click('[data-sc=tonic][data-v="1"]'); // the D♭ chip: dorian is spelled C♯
  // Options folded (2.35.2): their values in one line; opened to change them.
  await expect(page.locator('#scMoreSum')).toHaveText('1 octave · Médium · Aller-retour · Croches · Sol');
  await expect(page.locator('[data-sc=dir][data-v=up]')).toBeHidden();
  await page.click('#scMore summary');
  await page.click('[data-sc=dir][data-v=up]');
  await page.click('[data-sc=rhythm][data-v=q]');
  await page.selectOption('#scTr', 'Bb');
  await page.click('#scGo');

  await expect(page.locator('.top-title')).toHaveText('Do♯ dorien');
  await expect(page.locator('#scNotes .sc-note-names td')).toHaveText([
    'Do♯',
    'Ré♯',
    'Mi',
    'Fa♯',
    'Sol♯',
    'La♯',
    'Si',
  ]);
  await expect(page.locator('#scNotes .sc-degrees td')).toHaveText(['1', '2', '♭3', '4', '5', '6', '♭7']);
  await expect(page.locator('#scChords')).toHaveText('Sur : C♯−7');
  await expect(page.locator('#scStaff .it')).toHaveCount(8);
  await expect(page.locator('#reroll')).toHaveCount(0); // nothing at random

  await page.click('[data-play=scale]');
  await expect(page.locator('#scStaff .it.play')).toHaveCount(1);
  await page.click('[data-play=scale]');

  await page.click('#addTo');
  await page.click('[data-a=newNote]');
  await expect(page.locator('.ptoast')).toContainText('Gamme · Do♯ dorien');
  await page.click('#addTo');
  await page.click('[data-a=newProgram]');
  const { notes } = await storedNotes(page);
  const staff = notes[0].blocks.find((b) => b.type === 'staff');
  expect(staff.ks).toBe(5);
  expect(staff.tr).toBe('Bb');
  expect(staff.items.filter((it) => !it.r)).toHaveLength(8);
  await expect.poll(async () => (await storedPractice(page)).programs[0]?.items[0]?.staff?.ks).toBe(5);

  // Settings kept; at random, ↻ draws another scale.
  await page.click('#back');
  await expect(page.locator('[data-sc=mode][data-v="1"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#scTr')).toHaveValue('Bb');
  await page.click('[data-sc=mode][data-v="-1"]');
  await page.click('[data-sc=tonic][data-v="-1"]');
  await page.click('#scGo');
  await expect(page.locator('#reroll')).toBeVisible();
  const first = await page.locator('.top-title').textContent();
  let other = first;
  for (let k = 0; k < 5 && other === first; k++) {
    await page.click('#reroll');
    other = await page.locator('.top-title').textContent();
  }
  expect(other).not.toBe(first);
  expect(errors).toEqual([]);
});

test('scales: melodic minor modes, degrees, chords, random family', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goScales');
  await page.click('[data-sc=family][data-v=melodic]');
  await expect(page.locator('[data-sc=mode][data-v="2"]')).toHaveText('Lydien ♯5');
  await page.click('[data-sc=mode][data-v="6"]');
  await page.click('.sc-circle [data-sc=tonic][data-v="7"]');
  await page.click('#scMore summary');
  await page.click('[data-sc=dir][data-v=up]');
  await page.click('#scGo');

  await expect(page.locator('.top-title')).toHaveText('Sol altéré');
  await expect(page.locator('#scNotes .sc-note-names td')).toHaveText([
    'Sol',
    'La♭',
    'Si♭',
    'Do♭',
    'Ré♭',
    'Mi♭',
    'Fa',
  ]);
  await expect(page.locator('#scNotes .sc-degrees td')).toHaveText(['1', '♭2', '♭3', '♭4', '♭5', '♭6', '♭7']);
  await expect(page.locator('#scChords b')).toHaveText('G7alt');
  await page.click('#addTo');
  await page.click('[data-a=newNote]');
  await expect(page.locator('.ptoast')).toContainText('Sol altéré');
  await expect.poll(async () => (await storedNotes(page)).notes.length).toBe(1);
  const { notes } = await storedNotes(page);
  const staff = notes[0].blocks.find((b) => b.type === 'staff');
  expect(staff.ks).toBeUndefined(); // parent A♭ minor: seven flats, so none, accidentals written
  expect(staff.items.filter((it) => !it.r).map((it) => it.a ?? null)).toEqual([
    null,
    -1,
    -1,
    -1,
    -1,
    -1,
    null,
    null,
  ]);

  // Random family: the modes are drawn too, their row is hidden.
  await page.click('#back');
  await page.click('[data-sc=family][data-v=any]');
  await expect(page.locator('#scModes')).toBeHidden();
  await page.click('[data-sc=family][data-v=major]');
  await expect(page.locator('[data-sc=mode][data-v="0"]')).toHaveText('Ionien');
  await page.click('[data-sc=family][data-v=any]');
  await page.click('#scGo');
  await expect(page.locator('#reroll')).toBeVisible();
  expect(errors).toEqual([]);
});

test('scales: diminished half-whole, degrees faithful to the letters', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goScales');
  await page.click('[data-sc=family][data-v=melodic]');
  await page.click('[data-sc=mode][data-v="5"]');
  // Diminished: two modes; the Locrian ♮9 chosen before does not exist there.
  await page.click('[data-sc=family][data-v=diminished]');
  await expect(page.locator('#scModes [data-sc=mode]')).toHaveText([
    'Ton / demi-ton',
    'Demi-ton / ton',
    'Au hasard',
  ]);
  await expect(page.locator('[data-sc=mode][data-v="0"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('[data-sc=mode][data-v="1"]');
  await page.click('.sc-circle [data-sc=tonic][data-v="0"]');
  await page.click('#scMore summary');
  await page.click('[data-sc=dir][data-v=up]');
  await page.click('#scGo');

  await expect(page.locator('.top-title')).toHaveText('Do demi-ton / ton');
  await expect(page.locator('.gen-info')).toContainText('Diminuée');
  await expect(page.locator('#scNotes .sc-note-names td')).toHaveText([
    'Do',
    'Ré♭',
    'Ré♯',
    'Mi',
    'Fa♯',
    'Sol',
    'La',
    'Si♭',
  ]);
  await expect(page.locator('#scNotes .sc-degrees td')).toHaveText([
    '1',
    '♭2',
    '♯2',
    '3',
    '♯4',
    '5',
    '6',
    '♭7',
  ]);
  await expect(page.locator('#scChords b')).toHaveText('C7♭9 · C13♭9 · C7♯9');
  await expect(page.locator('#scStaff .it ellipse')).toHaveCount(9); // eight notes and the octave
  await page.click('#addTo');
  await page.click('[data-a=newNote]');
  await expect(page.locator('.ptoast')).toContainText('Gamme · Do diminuée demi-ton / ton');
  expect(errors).toEqual([]);
});

test('scales: diminished note sets shown on the circle', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goScales');
  await expect(page.locator('.sc-squares')).toHaveCount(0); // major: plain circle
  await page.click('[data-sc=family][data-v=diminished]');
  await page.click('[data-sc=mode][data-v="0"]');
  const tonic = (pc) => page.locator(`.sc-circle [data-sc=tonic][data-v="${pc}"]`);
  await expect(page.locator('.sc-squares polygon')).toHaveCount(3);
  // Whole-half: C, E♭, F♯, A share set ①.
  for (const pc of [0, 3, 6, 9]) await expect(tonic(pc)).toHaveClass('sc-set0');
  await expect(tonic(0).locator('.sc-mark')).toHaveText('①');
  await expect(tonic(0)).toHaveAttribute('aria-label', 'Do, réservoir 1');
  await expect(tonic(1)).toHaveClass('sc-set1');
  // Half-whole: the sets turn by one (C half-whole = D♭ whole-half).
  await page.click('[data-sc=mode][data-v="1"]');
  for (const pc of [0, 3, 6, 9]) await expect(tonic(pc)).toHaveClass('sc-set1');
  await expect(tonic(11)).toHaveClass('sc-set0');
  // A mode at random: no sets.
  await page.click('[data-sc=mode][data-v="-1"]');
  await expect(page.locator('.sc-squares')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('new families (2.35): G phrygian dominant, G bebop dominant, whole tone without modes', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.click('#trainBtn');
  await page.click('#goScales');
  await page.click('[data-sc=family][data-v=harmonic]');
  await expect(page.locator('[data-sc=mode]')).toHaveCount(8); // seven modes, at random
  await page.click('[data-sc=mode][data-v="4"]');
  await page.click('[data-sc=tonic][data-v="7"]');
  await page.click('#scGo');
  await expect(page.locator('.top-title')).toHaveText('Sol phrygien dominant');
  await expect(page.locator('#scNotes .sc-degrees td')).toHaveText(['1', '♭2', '3', '4', '5', '♭6', '♭7']);
  await page.click('#back');
  // Bebop: eight notes.
  await page.click('[data-sc=family][data-v=bebop]');
  await page.click('[data-sc=mode][data-v="0"]');
  await page.click('#scGo');
  await expect(page.locator('.top-title')).toHaveText('Sol bebop dominante');
  await expect(page.locator('#scNotes .sc-note-names td')).toHaveText([
    'Sol',
    'La',
    'Si',
    'Do',
    'Ré',
    'Mi',
    'Fa',
    'Fa♯',
  ]);
  await page.click('#back');
  // Whole tone: one scale, no mode to choose.
  await page.click('[data-sc=family][data-v=wholeTone]');
  await expect(page.locator('#scModes')).toBeHidden();
  // Two note sets, as for the diminished scales: two hexagons, two colours.
  await expect(page.locator('.sc-squares polygon')).toHaveCount(2);
  await expect(page.locator('.sc-circle button.sc-set0')).toHaveCount(6);
  await expect(page.locator('.sc-sets-hint')).toContainText('Deux gammes');
  // Augmented: two modes, four sets (triangles).
  await page.click('[data-sc=family][data-v=augmented]');
  await expect(page.locator('[data-sc=mode]')).toHaveCount(3);
  await expect(page.locator('.sc-squares polygon')).toHaveCount(4);
  await expect(page.locator('.sc-circle button.sc-set3')).toHaveCount(3);
  await page.click('[data-sc=family][data-v=wholeTone]');
  await page.click('#scGo');
  await expect(page.locator('.top-title')).toHaveText('Sol par tons');
  await expect(page.locator('#scNotes .sc-note-names td')).toHaveCount(6);
  expect(errors).toEqual([]);
});
