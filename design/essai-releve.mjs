// Test page of the transcription block (briefs/releve-youtube.md), to listen on a real phone. Not part
// of the app: throwaway interface over the real logic (js/transcription.js).
import {
  parseYoutube,
  addRegion,
  setLoop,
  setRate,
  positionAt,
  loopStep,
  cleanRate,
} from '../js/transcription.js';

const HOST = 'https://www.youtube-nocookie.com';
const $ = (id) => document.getElementById(id);
const block = { id: 'x', type: 'transcription', regions: [] };

/** @type {?{play: Function, pause: Function, seek: Function, rate: Function, close: Function}} */
let player = null;
let sample = { pos: 0, at: 0, rate: 1, playing: false };
let from = null;
let jumpedAt = null;
let timer = 0;
let laps = [];
let file = null;

const clock = (ms) =>
  `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const region = () => block.regions[0];

// ---------- YouTube, driven by messages ----------

function youtube(vid, at) {
  const frame = document.createElement('iframe');
  frame.allow = 'autoplay; encrypted-media';
  frame.title = 'YouTube';
  const query = new URLSearchParams({
    enablejsapi: '1',
    playsinline: '1',
    rel: '0',
    origin: location.origin,
  });
  if (at) query.set('start', String(Math.floor(at / 1000)));
  frame.src = `${HOST}/embed/${vid}?${query}`;
  $('box').replaceChildren(frame);
  const post = (o) =>
    frame.contentWindow.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...o }), HOST);
  const ask = (func, ...args) => post({ event: 'command', func, args });
  const hello = setInterval(() => post({ event: 'listening' }), 250);
  let heard = false;
  let info = { playerState: -1, currentTime: 0, playbackRate: 1 };
  const silent = setTimeout(() => heard || say('Le lecteur ne répond pas aux messages.'), 10000);
  const listen = (e) => {
    if (e.origin !== HOST || e.source !== frame.contentWindow) return;
    let d;
    try {
      d = JSON.parse(e.data);
    } catch {
      return;
    }
    clearInterval(hello);
    if (!heard) ['onReady', 'onStateChange', 'onError'].forEach((x) => ask('addEventListener', x));
    heard = true;
    if (d.event === 'onError') say(`YouTube refuse cette vidéo (erreur ${Number(d.info)}).`);
    if (!d.info || typeof d.info !== 'object') return;
    info = { ...info, ...d.info };
    report(info.currentTime * 1000, info.playbackRate, info.playerState === 1);
  };
  addEventListener('message', listen);
  return {
    play: () => ask('playVideo'),
    pause: () => ask('pauseVideo'),
    seek: (ms) => ask('seekTo', ms / 1000, true),
    rate: (r) => ask('setPlaybackRate', r),
    close: () => {
      clearInterval(hello);
      clearTimeout(silent);
      removeEventListener('message', listen);
    },
  };
}

// ---------- Audio file ----------

function audioFile(blob) {
  const el = new Audio(URL.createObjectURL(blob));
  el.controls = true;
  el.style.width = '100%';
  el.preservesPitch = true;
  $('box').replaceChildren(el);
  const tell = () => report(el.currentTime * 1000, el.playbackRate, !el.paused && !el.seeking);
  ['play', 'pause', 'seeked', 'ratechange', 'timeupdate'].forEach((x) => el.addEventListener(x, tell));
  el.addEventListener('error', () => say('Ce fichier ne peut pas être lu.'));
  return {
    play: () => el.play(),
    pause: () => el.pause(),
    seek: (ms) => (el.currentTime = ms / 1000),
    rate: (r) => (el.playbackRate = r),
    close: () => {
      el.pause();
      URL.revokeObjectURL(el.src);
    },
  };
}

// ---------- Loop ----------

function report(pos, rate, playing) {
  sample = { pos, at: performance.now(), rate, playing };
  $('rate').textContent = `Vitesse réelle : ${Math.round(rate * 100)} %`;
  step();
}

function step() {
  clearTimeout(timer);
  if (!block.loopId || !region()) return;
  const now = performance.now();
  const d = loopStep(region(), sample, now, jumpedAt);
  jumpedAt = d.jumpedAt;
  if (d.jump !== undefined) {
    player.seek(d.jump);
    lap(now);
  }
  if (d.wait !== null) timer = setTimeout(step, d.wait);
}

/** Time lost at each lap, compared with the length of the region. */
function lap(now) {
  laps.push(now);
  const ideal = (region().b - region().a) / sample.rate;
  const lost = laps.slice(1).map((t, i) => Math.round(t - laps[i] - ideal));
  if (lost.length)
    say(
      `Vitesse ${Math.round(sample.rate * 100)} %, passage de ${clock(ideal)}\nTemps perdu par tour (ms) : ${lost.slice(-8).join(', ')}`,
    );
}

const say = (text) => ($('log').textContent = text);

function looping(on) {
  setLoop(block, on && region() ? region().id : null);
  $('loop').setAttribute('aria-pressed', String(!!block.loopId));
  laps = [];
  jumpedAt = null;
  if (!block.loopId || !player) return;
  player.seek(region().a);
  player.play();
}

// ---------- Slowed down by the page (WSOLA) ----------

/**
 * Stretches a passage without changing its pitch. Overlapping frames are read from the sound at the
 * speed asked, each one moved a little so that its waves continue those of the frame before. The end
 * is overlapped with the start: the result loops without a gap.
 * @param {Float32Array[]} channels
 * @param {number} rate
 * @param {number} hz Sample rate.
 * @returns {Float32Array[]}
 */
function stretch(channels, rate, hz) {
  const len = channels[0].length;
  const wanted = len / rate;
  const frames = Math.max(2, Math.round(wanted / (hz * 0.03)));
  const hop = Math.round(wanted / frames);
  const size = hop * 2;
  const reach = Math.round(hz * 0.012);
  const mono = channels[0].map((_, i) => channels.reduce((sum, c) => sum + c[i], 0));
  const at = (i) => ((i % len) + len) % len;
  const out = channels.map(() => new Float32Array(hop * frames));
  let prev = 0;
  for (let k = 0; k < frames; k++) {
    const ideal = Math.round(k * hop * rate);
    let best = ideal;
    if (k) {
      const next = prev + hop; // what would follow naturally
      let top = -Infinity;
      for (let d = -reach; d <= reach; d += 4) {
        let same = 0;
        for (let i = 0; i < hop; i += 8) same += mono[at(next + i)] * mono[at(ideal + d + i)];
        if (same > top) {
          top = same;
          best = ideal + d;
        }
      }
    }
    prev = best;
    channels.forEach((c, n) => {
      for (let i = 0; i < size; i++)
        out[n][(k * hop + i) % out[n].length] +=
          c[at(best + i)] * (0.5 - 0.5 * Math.cos((Math.PI * i) / hop));
    });
  }
  return out;
}

let ctx = null;
let node = null;

function stopCalc() {
  if (node) node.stop();
  node = null;
  $('calc').setAttribute('aria-pressed', 'false');
}

async function playCalc() {
  if (node) return stopCalc();
  if (!file || !region()) return say('Choisis un fichier audio et pose un passage.');
  ctx ??= new AudioContext();
  await ctx.resume();
  looping(false);
  player.pause();
  say('Calcul…');
  try {
    const whole = await ctx.decodeAudioData(await file.arrayBuffer());
    const { a, b } = region();
    const hz = whole.sampleRate;
    const part = Array.from({ length: whole.numberOfChannels }, (_, c) =>
      whole.getChannelData(c).slice(Math.round((a * hz) / 1000), Math.round((b * hz) / 1000)),
    );
    const start = performance.now();
    const rate = block.rate || 1;
    const out = stretch(part, rate, hz);
    const took = Math.round(performance.now() - start);
    const buffer = ctx.createBuffer(out.length, out[0].length, hz);
    out.forEach((c, n) => buffer.copyToChannel(c, n));
    node = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    node.connect(ctx.destination);
    node.start();
    $('calc').setAttribute('aria-pressed', 'true');
    say(
      `Ralenti calculé à ${Math.round(rate * 100)} % en ${took} ms. Passage de ${clock(buffer.duration * 1000)}.`,
    );
  } catch (e) {
    say(`Échec du calcul : ${e.message}`);
  }
}

// ---------- Buttons ----------

function use(next, blob = null) {
  stopCalc();
  looping(false);
  if (player) player.close();
  file = blob;
  sample = { pos: 0, at: 0, rate: 1, playing: false };
  player = next();
}

$('open').onclick = () => {
  const found = parseYoutube($('link').value);
  if (!found) return say("Ce n'est pas un lien vers une vidéo YouTube.");
  use(() => youtube(found.vid, found.at));
};
$('file').onchange = () => {
  const blob = $('file').files[0];
  if (blob) use(() => audioFile(blob), blob);
};
$('play').onclick = () => player && (sample.playing ? player.pause() : player.play());
$('back').onclick = () => player && player.seek(Math.max(0, positionAt(sample, performance.now()) - 2000));
$('a').onclick = () => {
  from = positionAt(sample, performance.now());
  $('region').textContent = `Début à ${clock(from)}. Appuie sur Fin.`;
};
$('b').onclick = () => {
  if (from === null || !player) return;
  block.regions = [];
  const g = addRegion(block, from, positionAt(sample, performance.now()));
  $('region').textContent = `Passage de ${clock(g.a)} à ${clock(g.b)}`;
  looping(true);
};
$('loop').onclick = () => player && looping(!block.loopId);
$('calc').onclick = playCalc;

[50, 60, 70, 80, 90, 100].forEach((percent) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = `${percent} %`;
  btn.setAttribute('aria-pressed', String(percent === 100));
  btn.onclick = () => {
    setRate(block, percent / 100);
    [...$('rates').children].forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    laps = [];
    if (player) player.rate(cleanRate(percent / 100));
    if (node) {
      stopCalc();
      playCalc();
    }
  };
  $('rates').append(btn);
});

setInterval(() => ($('now').textContent = clock(positionAt(sample, performance.now()))), 100);
document.addEventListener('visibilitychange', () => document.hidden && player && !file && player.pause());
