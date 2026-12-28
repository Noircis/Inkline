// Transcriptions (2.48): choosing a sound file, marking passages, looping, writing under the recording,
// and what happens when the file is refused or missing.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors, storedNotes, seedStorage, tapStaff } from './helpers.js';

/** A WAV file: a note that changes every second. */
function wav(seconds, name = 'solo.wav', base = 220) {
  const rate = 8000;
  const n = rate * seconds;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const f = base * 2 ** (Math.floor(i / rate) / 12);
    b.writeInt16LE(Math.round(6000 * Math.sin((2 * Math.PI * f * i) / rate)), 44 + i * 2);
  }
  return { name, mimeType: 'audio/wav', buffer: b };
}

/** The deck as the app sees it. */
const deck = (page) =>
  page.evaluate(async () => {
    const d = await import('/js/ui/transcription/deck.js');
    const b = d.current();
    return { at: d.position(), playing: d.isPlaying(), status: d.D.status, sel: d.D.sel, block: b };
  });

/** Moves the recording. */
const seek = (page, ms) =>
  page.evaluate(async (x) => (await import('/js/ui/transcription/deck.js')).seek(x), ms);

/** Place of an element, read in one go: the timeline is redrawn when the position moves. */
const rect = (page, selector) =>
  page.evaluate((x) => document.querySelector(x).getBoundingClientRect().toJSON(), selector);

/** A new note with a transcription, its table open. */
async function newTranscription(page, file = wav(30)) {
  await openApp(page);
  await page.click('#newNote');
  await page.click('[data-add=transcription]');
  await page.setInputFiles('#trFile', file);
  await page.locator('.tr-table').waitFor();
  await expect(page.locator('.tr-play')).toBeEnabled();
}

const tool = (page, name) => page.locator('.tr-tools').getByRole('button', { name, exact: true });

/** Marks a passage with Start and End. */
async function mark(page, a, b) {
  await seek(page, a);
  await tool(page, 'Marquer un passage').click();
  await seek(page, b);
  await page.click('.tr-mark');
}

const sounds = (page) =>
  page.evaluate(async () => (await import('/js/storage.js')).listSounds().then((l) => l.map((s) => s.name)));

test('from the file to the loop, then back to the note', async ({ page }) => {
  const errors = collectErrors(page);
  await newTranscription(page);
  await expect(page.locator('.tr-hd h1')).toHaveText('solo');
  await mark(page, 4000, 5000);
  let d = await deck(page);
  expect(d.block.regions).toHaveLength(1);
  expect(d.block.loopId).toBe(d.block.regions[0].id);
  expect(d.sel).toBe(d.block.loopId);

  // It plays, slower, and never leaves the passage.
  for (let i = 0; i < 4; i++) await page.click('[data-a=slower]');
  await expect(page.locator('.tr-rate [data-a=speed]')).toContainText('80');
  await page.click('.tr-play');
  let last = 0;
  let laps = 0;
  for (let i = 0; i < 40; i++) {
    const { at } = await deck(page);
    expect(at).toBeGreaterThan(3950);
    expect(at).toBeLessThan(5150);
    if (at < last - 300) laps++;
    last = at;
    await page.waitForTimeout(100);
  }
  expect(laps).toBeGreaterThan(1);

  await page.click('[data-a=comment]');
  await expect(page.locator('#trText')).toBeFocused();
  await page.fill('#trName', 'Pont');
  await page.fill('#trText', 'Attention au saut <b>');
  await page.click('.tr-form [type=submit]');
  await expect(page.locator('.tr-panel h2').first()).toHaveText('Pont');

  // Speed and loop are settings: undo takes back the comment, then the passage, not the speed.
  await page.click('[data-a=undo]');
  await expect(page.locator('.tr-panel h2').first()).toHaveText('Passage 1');
  d = await deck(page);
  expect(d.block.rate).toBe(0.8);

  await page.click('[data-a=leave]');
  await expect(page.locator('.block.trans')).toContainText('Passage 1');
  await expect(page.locator('.block.trans')).toContainText('0:04,0 à 0:05,0');
  expect((await deck(page)).playing).toBe(false);
  await expect.poll(async () => (await storedNotes(page)).notes[0].blocks.at(-1).regions.length).toBe(1);

  // Everything is there after a reload, without network.
  await page.reload();
  await page.locator('.card').first().click();
  await page.locator('.tr-row').click();
  await expect.poll(async () => (await deck(page)).playing).toBe(true);
  expect(errors).toEqual([]);
});

test('timeline: slide, momentum, handles, tap, zoom', async ({ page }) => {
  const errors = collectErrors(page);
  await newTranscription(page);
  await mark(page, 10000, 14000);
  await seek(page, 12000);
  const box = await page.locator('#trLine').boundingBox();
  const mid = box.x + box.width / 2;
  const low = box.y + box.height - 12;
  // To the left: later. Held still before leaving, it stays there.
  await page.mouse.move(mid + 100, low);
  await page.mouse.down();
  await page.mouse.move(mid - 20, low, { steps: 8 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  let d = await deck(page);
  expect(d.at).toBeGreaterThan(16000);
  expect(d.at).toBeLessThan(17100);
  expect(d.block.loopId).toBeUndefined(); // left the passage
  // A handle follows the finger.
  await seek(page, 12000);
  const h = await rect(page, '.tl-h[data-edge=b]');
  await page.mouse.move(h.x + 8, h.y + 20);
  await page.mouse.down();
  await page.mouse.move(h.x + 32, h.y + 20, { steps: 6 });
  await page.mouse.up();
  d = await deck(page);
  expect(d.block.regions[0].b).toBeGreaterThan(14900);
  expect(d.block.regions[0].b).toBeLessThan(15100);
  await page.click('[data-a=undo]');
  expect((await deck(page)).block.regions[0].b).toBe(14000);
  // Tap elsewhere: nothing selected; on the passage: selected.
  await page.mouse.click(mid + 150, low);
  expect((await deck(page)).sel).toBe(null);
  await page.locator('.tl-r').click();
  expect((await deck(page)).sel).not.toBe(null);
  // By its sound too.
  await page.mouse.click(mid + 150, low);
  await page.mouse.click(mid, low);
  expect((await deck(page)).sel).not.toBe(null);
  // Zoom from the keyboard, seconds with the arrows.
  const before = (await rect(page, '.tl-r')).width;
  await page.locator('#trLine').press('+');
  expect((await rect(page, '.tl-r')).width).toBeGreaterThan(before * 1.2);
  await page.locator('#trLine').press('ArrowRight');
  expect((await deck(page)).at).toBeCloseTo(13000, -2);
  expect(errors).toEqual([]);
});

test('marking: one button, nothing lost by a tap, given up without a trace', async ({ page }) => {
  await newTranscription(page);
  await seek(page, 5000);
  const mark = page.locator('.tr-mark');
  const place = await mark.boundingBox();
  await mark.click();
  await expect(mark).toContainText('Finir ici');
  expect(await mark.boundingBox()).toEqual(place);
  // A double tap does not make an empty passage.
  await mark.click();
  expect((await deck(page)).block.regions).toHaveLength(0);
  await seek(page, 8500);
  await expect(mark).toContainText('3,5 s');
  const box = await page.locator('#trLine').boundingBox();
  await page.mouse.click(box.x + 20, box.y + box.height - 20);
  await expect(mark).toContainText('Finir ici');
  await tool(page, 'Abandonner').click();
  await expect(mark).toContainText('Marquer un passage');
  await expect(page.locator('[data-a=undo]')).toBeDisabled();
});

test('deleting: in a menu, never in the bar, and taken back from its message', async ({ page }) => {
  const errors = collectErrors(page);
  await newTranscription(page);
  const names = () => page.locator('.tr-tools button').allTextContents();
  const before = await names();
  await mark(page, 4000, 9000);
  expect(await names()).toEqual(before);
  await page.click('[data-a=menu]');
  await page.locator('.tr-panel h2').click();
  await expect(page.locator('.tr-menu')).toBeHidden();
  const { block } = await deck(page);
  await page.click('[data-a=menu]');
  await page.click('.tr-menu [data-a=delete]');
  expect((await deck(page)).block.regions).toEqual([]);
  await expect(page.locator('.tr-snack')).toContainText('« Passage 1 » supprimé');
  await page.click('[data-a=restore]');
  const back = await deck(page);
  expect(back.block).toEqual(block);
  expect(back.sel).toBe(block.regions[0].id);
  await expect(page.locator('.tr-snack')).toBeHidden();
  expect(errors).toEqual([]);
});

test('waveform: worked out once, kept with the file', async ({ page }) => {
  await newTranscription(page, wav(5));
  await expect(page.locator('.tr-strip.waved')).toBeVisible();
  const kept = () =>
    page.evaluate(async () => {
      const [s] = await (await import('/js/storage.js')).listSounds();
      return { n: s.peaks.length, low: Math.min(...s.peaks.slice(2, -2)), size: s.blob.size };
    });
  const { n, low, size } = await kept();
  expect(n).toBeGreaterThanOrEqual(250);
  expect(n).toBeLessThan(255);
  expect(low).toBeGreaterThan(200); // a steady sound
  expect(size).toBe(wav(5).buffer.length);
  await expect(page.locator('.tl-wave path').first()).toHaveAttribute('d', /v9\d/);
});

test('timeline: two fingers zoom, and the finger that stays goes on sliding', async ({ page }) => {
  const errors = collectErrors(page);
  await newTranscription(page);
  await mark(page, 10000, 14000);
  await seek(page, 12000);
  const box = await page.locator('#trLine').boundingBox();
  const mid = box.x + box.width / 2;
  const y = box.y + 60;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...xs) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y, id })) });
  const width = async () => (await rect(page, '.tl-r')).width;
  const before = await width();
  await page.evaluate(() => addEventListener('pointerdown', (e) => (window.lastFinger = e.pointerId), true));
  await touch('touchStart', mid - 40);
  await touch('touchStart', mid - 40, mid + 40);
  for (const d of [50, 60, 70, 80]) await touch('touchMove', mid - d, mid + d);
  expect(await width()).toBeGreaterThan(before * 1.7);
  expect((await deck(page)).at).toBeCloseTo(12000, -1);
  // The second finger is lifted (the browser's test tool can only lift them all).
  await page.evaluate(() => {
    const pointerId = window.lastFinger;
    document.querySelector('#trLine').dispatchEvent(new PointerEvent('pointerup', { pointerId }));
  });
  for (const d of [90, 100, 120]) await touch('touchMove', mid - d);
  await page.waitForTimeout(100);
  await touch('touchEnd');
  const { at, block } = await deck(page);
  expect(at).toBeGreaterThan(12300);
  expect(at).toBeLessThan(13500);
  expect(block.regions).toMatchObject([{ a: 10000, b: 14000 }]);
  expect(errors).toEqual([]);
});

test('writing under the recording', async ({ page }) => {
  const errors = collectErrors(page);
  await newTranscription(page);
  await mark(page, 2000, 6000);
  await page.click('.tr-play');
  await tool(page, 'Écrire').click();
  await expect(page.locator('.tr-dock')).toBeVisible();
  await expect(page.locator('.block.staff.active')).toBeVisible();
  await expect(page.locator('#palette')).toBeVisible();
  expect((await deck(page)).playing).toBe(true);
  // The staff is not under the dock.
  const dock = await page.locator('.tr-dock').boundingBox();
  const staff = await page.locator('.block.staff.active').boundingBox();
  expect(staff.y).toBeGreaterThanOrEqual(dock.y + dock.height);
  // The staff played: the recording waits.
  await tapStaff(page, { t: 'append', s: 4 });
  await page.locator('.block.staff.active [data-play]').first().click();
  await expect.poll(async () => (await deck(page)).playing).toBe(false);
  await page.click('.tr-dock [data-a=table]');
  await expect(page.locator('.tr-table')).toBeVisible();
  await expect(page.locator('.tr-dock')).toBeHidden();
  await page.click('[data-a=leave]');
  await page.click('.tr-dock [data-a=close]');
  await expect(page.locator('.tr-dock')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a refused file changes nothing, and says why', async ({ page }) => {
  await openApp(page);
  await page.click('#newNote');
  await page.click('[data-add=transcription]');
  await page.setInputFiles('#trFile', {
    name: 'notes.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('no'),
  });
  await expect(page.locator('[data-file]')).toContainText('ne sait pas lire notes.mp3');
  expect(await sounds(page)).toEqual([]);
  await expect(page.locator('.block.trans')).toHaveCount(0);
  await page.setInputFiles('#trFile', wav(3));
  await expect(page.locator('.tr-table')).toBeVisible();
  expect(await sounds(page)).toEqual(['solo.wav']);
});

test('a video of the phone: only its sound is kept, and it plays like a file', async ({ page }) => {
  const errors = collectErrors(page);
  await newTranscription(page, 'tests/e2e/fixtures/lesson.mov');
  await expect(page.locator('.tr-hd h1')).toHaveText('lesson');
  const { src } = (await deck(page)).block;
  expect(src.name).toBe('lesson.mov');
  expect(Math.abs(src.dur - 8000)).toBeLessThan(60);
  const kept = await page.evaluate(async (id) => {
    const { blob } = await (await import('/js/storage.js')).loadSound(id);
    const text = new TextDecoder('latin1').decode(await blob.arrayBuffer());
    // As the browser hears it: the note of the video, 330 Hz, from one end to the other.
    const ctx = new OfflineAudioContext(1, 1, 44100);
    const sound = await ctx.decodeAudioData(await blob.arrayBuffer());
    const wave = sound.getChannelData(0);
    let ups = 0;
    for (let i = 44101; i < 44100 * 7; i++) if (wave[i - 1] < 0 && wave[i] >= 0) ups++;
    return {
      hz: Math.round(ups / 6),
      type: blob.type,
      size: blob.size,
      leak: /48\.8566|secret|vide|avc1|Lavf/i.test(text),
    };
  }, src.file);
  expect(kept).toEqual({ hz: 330, type: 'audio/mp4', size: src.size, leak: false });
  // The picture is gone.
  expect(kept.size).toBeLessThan(60000);
  await mark(page, 2000, 3000);
  await page.click('.tr-play');
  await expect.poll(async () => (await deck(page)).playing).toBe(true);
  await expect.poll(async () => (await deck(page)).at).toBeGreaterThan(2000);
  await page.click('.tr-play');
  await expect(page.locator('.tr-strip svg').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('a video that is not read is refused, and says why', async ({ page }) => {
  await openApp(page);
  await page.click('#newNote');
  await page.click('[data-add=transcription]');
  const { readFileSync } = await import('node:fs');
  const whole = readFileSync('tests/e2e/fixtures/lesson.mov');
  const send = (name, mimeType, buffer) => page.setInputFiles('#trFile', { name, mimeType, buffer });
  await send('a.webm', 'video/webm', Buffer.from('1a45dfa3aaaaaaaa', 'hex'));
  await expect(page.locator('[data-file]')).toContainText('sortir le son de a.webm');
  await send('cut.mov', 'video/quicktime', whole.subarray(0, 40000));
  await expect(page.locator('[data-file]')).toContainText('sortir le son de cut.mov');
  const mute = Buffer.from(whole);
  for (let at = 0; (at = mute.indexOf('soun', at, 'latin1')) > 0; at++) mute.write('text', at, 'latin1');
  await send('mute.mov', 'video/quicktime', mute);
  await expect(page.locator('[data-file]')).toContainText('mute.mov n’a pas de son');
  expect(await sounds(page)).toEqual([]);
});

test('missing sound: the passages stay, another file has to be confirmed', async ({ page, context }) => {
  const errors = collectErrors(page);
  const block = {
    id: 'tr',
    type: 'transcription',
    title: 'Solo',
    src: { kind: 'audio', file: 'a'.repeat(32), name: 'autre.mp3', size: 1000, dur: 20000 },
    regions: [{ id: 'r1', a: 1000, b: 3000, name: 'Pont' }],
  };
  await seedStorage(context, {
    'carnet-portees-v1': { n: { id: 'n', title: 'Note', created: 1, updated: 1, blocks: [block] } },
    'inkline-meta': { firstUse: Date.now() },
  });
  await openApp(page);
  await page.locator('.card').first().click();
  await page.locator('.tr-row').click();
  await expect(page.locator('.tr-fail')).toContainText('n’est pas sur ce téléphone');
  await expect(page.locator('.tr-play')).toBeDisabled();
  await expect(page.locator('.tl-r')).toHaveCount(1);
  await page.click('.tr-fail [data-a=file]');
  await page.setInputFiles('#trFile', wav(20));
  await expect(page.locator('.tr-fail')).toContainText('pas le même fichier');
  await page.click('[data-a=useOther]');
  await expect(page.locator('.tr-play')).toBeEnabled();
  expect((await deck(page)).block.regions).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('settings: the sounds and their room, removed in two taps', async ({ page }) => {
  await newTranscription(page, wav(5));
  await page.click('[data-a=leave]');
  await page.evaluate(async () => (await import('/js/ui/nav.js')).go('options'));
  await expect(page.locator('#optSounds')).toContainText('solo.wav');
  await page.click('[data-sound]');
  expect(await sounds(page)).toHaveLength(1);
  await page.click('[data-sound]');
  await expect(page.locator('#optSounds')).toBeHidden();
  expect(await sounds(page)).toEqual([]);
});

test('speed: a slide on the control changes it, a tap still works', async ({ page }) => {
  await newTranscription(page);
  const box = await page.locator('.tr-rate').boundingBox();
  const y = box.y + 20;
  const from = box.x + box.width - 10; // on the "+": a slide may start anywhere
  const rate = async () => (await deck(page)).block.rate ?? 1;
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move(from - 60, y, { steps: 6 });
  await expect(page.locator('.tr-rate output')).toHaveText('70 %');
  expect(await rate()).toBe(0.7);
  await page.mouse.move(from - 20, y, { steps: 4 });
  await expect(page.locator('.tr-rate output')).toHaveText('90 %');
  await page.mouse.up();
  await expect(page.locator('.tr-rate output')).toBeHidden();
  expect(await rate()).toBe(0.9); // the button under the finger was not pressed
  await page.click('[data-a=faster]');
  expect(await rate()).toBe(0.95);
  await page.click('[data-a=speed]');
  await expect(page.locator('.tr-rates')).toBeVisible();
});
