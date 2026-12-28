// Transcription of a YouTube video (2.50). YouTube is never contacted here: its player is played by a page
// that speaks the same messages, so that every answer, refusal and silence can be tried.
import { test, expect } from '@playwright/test';
import { openApp, collectErrors, storedNotes } from './helpers.js';

const VID = 'dQw4w9WgXcQ';

/** A player of 60 s that answers like the one of YouTube. */
const fake = (mode) => `<body style="margin:0;background:#235"><script>
let s = -1, pos = 0, rate = 1, last = performance.now(), log = [];
const now = () => { const n = performance.now(); if (s === 1) pos = Math.min(60, pos + (n - last) / 1000 * rate); last = n; return pos; };
const say = (event, info) => parent.postMessage(JSON.stringify({ event, info, id: 1 }), '*');
const tell = () => say('infoDelivery', { currentTime: now(), playerState: s, playbackRate: rate, duration: 60, videoData: { title: 'Solo <b>live</b>' } });
let heard = false;
addEventListener('message', (e) => {
  const d = JSON.parse(e.data);
  if (${JSON.stringify(mode)} === 'mute') return;
  if (!heard) { heard = true; if (${JSON.stringify(mode)} === 'refuse') return say('onError', 150); say('onReady', null); setInterval(tell, 250); tell(); }
  const [a] = d.args || [];
  now();
  if (d.func === 'playVideo') { s = 1; tell(); }
  if (d.func === 'pauseVideo') { s = 2; tell(); }
  if (d.func === 'seekTo') setTimeout(() => { now(); pos = a; tell(); }, 60);
  if (d.func === 'setPlaybackRate') { rate = a; tell(); }
});
</script>`;

/** Answers in the place of YouTube, and notes what is asked of it. */
async function youtube(page, mode = 'play') {
  const asked = [];
  await page.route(/^https:\/\/[^/]*(youtube|google)/, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: fake(mode) });
  });
  return asked;
}

const deck = (page) =>
  page.evaluate(async () => {
    const d = await import('/js/ui/transcription/deck.js');
    return { at: d.position(), playing: d.isPlaying(), status: d.D.status, block: d.current() };
  });

/** A new transcription from a link. */
async function fromLink(page, link = `https://youtu.be/${VID}?t=20`) {
  await openApp(page);
  await page.click('#newNote');
  await page.click('[data-add=transcription]');
  await page.fill('#trLink', link);
  await page.click('.tr-link [type=submit]');
}

const ready = (page) => expect.poll(async () => (await deck(page)).status).toBe('ready');

test('nothing is asked of YouTube before the agreement; then the video plays, loops and slows down', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const asked = await youtube(page);
  await fromLink(page, 'https://vimeo.com/76979871');
  await expect(page.locator('.tr-link .tr-msg')).toHaveText('Ce lien n’est pas une vidéo YouTube.');
  await page.fill('#trLink', `https://youtu.be/${VID}?t=20`);
  await page.keyboard.press('Enter');
  await expect(page.locator('.tr-fail')).toContainText('Ouvrir une vidéo YouTube');
  await expect(page.locator('.tr-play')).toBeDisabled();
  expect(asked).toEqual([]);

  await page.click('[data-a=accept]');
  await ready(page);
  expect(asked).toHaveLength(1);
  await expect(page.locator('.tr-hd h1')).toHaveText('Solo <b>live</b>');
  expect((await deck(page)).at).toBe(20000);

  await page.click('.tr-play');
  await expect.poll(async () => (await deck(page)).at).toBeGreaterThan(20300);
  await page.click('.tr-mark');
  await page.waitForTimeout(1000);
  await page.click('.tr-mark');
  const { block } = await deck(page);
  const g = block.regions[0];
  expect(block.loopId).toBe(g.id);
  let laps = 0;
  let last = 0;
  for (let i = 0; i < 45; i++) {
    const { at } = await deck(page);
    expect(at).toBeGreaterThan(g.a - 100);
    expect(at).toBeLessThan(g.b + 200);
    if (at < last - 300) laps++;
    last = at;
    await page.waitForTimeout(80);
  }
  expect(laps).toBeGreaterThan(1);

  // One frame, never loaded again, whatever is drawn; nothing of the video is stored.
  await page.click('[data-a=slower]');
  await page.click('.tr-play');
  expect(asked).toHaveLength(1);
  await expect
    .poll(async () => (await storedNotes(page)).notes[0].blocks.at(-1).src)
    .toEqual({ kind: 'youtube', vid: VID });
  expect(JSON.stringify(await storedNotes(page))).not.toContain('live');
  expect(errors).toEqual([]);
});

test('the video stays seen: sheets open under it, it follows above the note, and pauses when hidden', async ({
  page,
}) => {
  const asked = await youtube(page);
  await fromLink(page);
  await page.click('[data-a=accept]');
  await ready(page);
  const box = await page.locator('.tr-video').boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(200);
  const slot = await page.locator('.tr-slot').boundingBox();
  expect(box).toEqual(slot);

  await page.click('[data-a=speed]');
  const sheet = await page.locator('.psheet-back').boundingBox();
  expect(sheet.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
  await page.click('.psheet [data-a=close]');

  await page.click('.tr-play');
  await page.click('[data-a=write]');
  await expect(page.locator('.tr-dock')).toBeVisible();
  expect((await page.locator('.tr-video').boundingBox()).y).toBe(0);
  expect((await deck(page)).playing).toBe(true);
  expect(asked).toHaveLength(1);

  await page.evaluate(() => {
    const over = document.createElement('div');
    over.style.cssText = 'position:fixed;inset:0;z-index:99';
    document.body.appendChild(over);
  });
  await expect.poll(async () => (await deck(page)).playing).toBe(false);
  await page.evaluate(() => document.body.lastElementChild.remove());
  await page.click('.tr-dock [data-a=close]');
  await expect(page.locator('.tr-video')).toBeHidden();
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('a refused video, then no connection: the passages stay usable', async ({ page, context }) => {
  await youtube(page, 'refuse');
  await fromLink(page);
  await page.click('[data-a=accept]');
  await expect(page.locator('.tr-fail')).toContainText('ne peut pas être lue ici');
  await expect(page.locator('.tr-fail a')).toHaveAttribute('href', `https://www.youtube.com/watch?v=${VID}`);
  await page.click('.tr-mark');
  await expect(page.locator('.tr-mark.on')).toBeVisible();
  await page.click('[data-a=drop]');
  await page.click('[data-a=leave]');
  await context.setOffline(true);
  await page.click('.block.trans [data-a=open]');
  await expect(page.locator('.tr-fail')).toContainText('Pas de connexion');
  await context.setOffline(false);
  await expect(page.locator('.tr-fail')).toContainText('ne peut pas être lue ici'); // tried again by itself
});

test('the agreement is taken back in the settings', async ({ page }) => {
  const asked = await youtube(page);
  await fromLink(page);
  await page.click('[data-a=accept]');
  await ready(page);
  await page.click('[data-a=leave]');
  await page.evaluate(async () => (await import('/js/ui/nav.js')).go('options'));
  await page.locator('#optYoutube').uncheck();
  const n = asked.length;
  await page.evaluate(async () => {
    const { state } = await import('/js/ui/state.js');
    const [id] = Object.keys(state.notes);
    (await import('/js/ui/nav.js')).go('note', id);
  });
  await page.click('.block.trans [data-a=open]');
  await expect(page.locator('[data-a=accept]')).toBeVisible();
  expect(asked).toHaveLength(n);
});
