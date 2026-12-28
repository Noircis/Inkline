/**
 * @module ui/transcription/timeline
 * @description
 * **Timeline of the editing table** (2.48), as in a video editor on a phone: the line of now stays in the
 * middle, time slides under it.
 *
 * | Gesture                    | Effect                                                         |
 * |----------------------------|----------------------------------------------------------------|
 * | slide                      | moves in the recording, with some momentum; the sound waits    |
 * | two fingers, Ctrl + wheel  | zoom                                                           |
 * | tap a passage              | selects it, by its name or its sound; elsewhere: nothing selected |
 * | slide a handle             | moves that end; it catches the line of now                     |
 * | arrows, + and − (keyboard) | one second, zoom                                               |
 *
 * The names of the passages are above, the sound below: the passage selected is a window on the sound,
 * with a handle at each end. Without a waveform (video, unreadable file) the window is still there.
 *
 * Only a stretch of about three screens is drawn, then moved by a `transform` at each frame; it is
 * drawn again when the position gets near its edge. An hour of recording costs no more than a minute.
 */

import { esc, clamp } from '../../util.js';
import { t } from '../../i18n.js';
import { touch } from '../state.js';
import { pushSnapshot } from '../../history.js';
import { moveEdge } from '../../transcription.js';
import { loudest } from '../../waveform.js';
import { SCALE_DEFAULT, clockText, cleanScale, lanesOf, rulerSteps } from '../../timeline.js';
import * as deck from './deck.js';
import { regionName, timeText } from './shared.js';

/** Heights (px): ruler, row of names, waveform. */
const RULER = 28;
const LANE = 26;
const WAVE = 104;
/** A video gives no sound to draw, and takes room. */
const WAVE_VIDEO = 56;
/** Distance between two bars of the waveform (px). */
const BAR = 4;
/** Below this width, the handles of a passage are outside it (px). */
const THIN = 28;
/** Lanes always there, and most lanes. */
const LANES = 2;
const LANES_MAX = 3;
/** A finger that moved less than this only tapped (px). */
const SLOP = 6;
/** Distance at which a handle catches the line of now (px). */
const CATCH = 8;
/** Momentum: share of the speed kept after 1 ms, and speed at which it stops (px per ms). */
const GLIDE = 0.996;
const GLIDE_MIN = 0.02;

/** Scale, kept from one recording to the next while the app is open. */
let scale = SCALE_DEFAULT;

/** @type {?HTMLElement} */
let box = null;
/** Time in the middle when it was last drawn, and width then. */
let origin = 0;
let width = 0;
/** Rows of names drawn, and lane of each region. */
let rows = LANES;
let lanes = [];
/** Momentum running (frame id), 0 if none. */
let gliding = 0;
/** Was it playing before the finger came? */
let resume = false;

/** Fingers down: id → x. @type {Map.<number, number>} */
const fingers = new Map();
/**
 * What the fingers are doing.
 * @typedef {Object} Hold
 * @property {('pan'|'edge'|'zoom')} kind
 * @property {number} fromX Where it started (px).
 * @property {number} at Time then: the position, or the end being moved (ms).
 * @property {boolean} moved More than a tap.
 * @property {number} v Speed of the finger (px per ms).
 * @property {number} last Time of the last move, for the speed.
 * @property {string} [edge] End being moved: `a` or `b`.
 * @property {string} [id] Region whose end is moved.
 * @property {number} [gap] Distance between the fingers at the start (px).
 * @property {number} [scale] Scale at the start.
 */
/** @type {?Hold} */
let hold = null;

/** @returns {string} The empty timeline, filled by {@link bindTimeline}. */
export function timelineHtml() {
  return `<div class="tl" id="trLine" tabindex="0" role="slider" aria-label="${esc(t('trans.timeline'))}" aria-valuemin="0"><div class="tl-in"></div><div class="tl-now" aria-hidden="true"></div></div>`;
}

/** Place of a time in the stretch drawn (px). */
const xOf = (ms) => width / 2 + (ms - origin) * scale;

/** Marks and times of the ruler, as an SVG. */
function rulerHtml() {
  const { major, minor } = rulerSteps(scale);
  const reach = (width * 1.7) / scale;
  const from = Math.max(0, Math.ceil((origin - reach) / minor) * minor);
  const to = Math.min(deck.length(), origin + reach);
  let marks = '';
  let texts = '';
  for (let ms = from; ms <= to; ms += minor) {
    const x = (xOf(ms) + width * 1.5).toFixed(1);
    const long = ms % major === 0;
    marks += `M${x} ${long ? 18 : 22}V${RULER - 1}`;
    if (long) texts += `<text x="${x}" y="13">${esc(major < 1000 ? timeText(ms) : clockText(ms))}</text>`;
  }
  return `<svg class="tl-ruler" width="${width * 4}" height="${RULER}" style="left:${-width * 1.5}px" aria-hidden="true"><path d="${marks}"/>${texts}</svg>`;
}

/** Place of the top of the waveform (px). */
const waveHigh = () => (deck.isVideo() ? WAVE_VIDEO : WAVE);
const waveTop = () => RULER + 6 + rows * LANE;

/**
 * Bars of the waveform between two times. They are at fixed times, so that drawing again does not move
 * them.
 * @param {number} from (ms)
 * @param {number} to (ms)
 * @returns {string} Path, in the frame of the stretch.
 */
function bars(from, to) {
  const peaks = deck.peaks();
  const step = BAR / scale;
  let d = '';
  for (let k = Math.max(0, Math.ceil(from / step)); k * step < Math.min(to, deck.length()); k++) {
    const h = peaks ? 2 + (waveHigh() - 14) * loudest(peaks, (k - 0.5) * step, (k + 0.5) * step) : 1;
    d += `M${(xOf(k * step) + width * 1.5).toFixed(1)} ${((waveHigh() - h) / 2).toFixed(1)}v${h.toFixed(1)}`;
  }
  return d;
}

/** The sound: grey, and in color inside the passage selected or being marked. */
function waveHtml() {
  const reach = (width * 1.7) / scale;
  const g = deck.selected();
  return `<svg class="tl-wave" width="${width * 4}" height="${waveHigh()}" style="left:${-width * 1.5}px;top:${waveTop()}px" aria-hidden="true"><path d="${bars(origin - reach, origin + reach)}"/><path class="on" d="${g ? bars(Math.max(g.a, origin - reach), Math.min(g.b, origin + reach)) : ''}"/></svg>`;
}

/** Draws the stretch around the position. */
export function drawTimeline() {
  if (!box || !box.isConnected) return;
  const b = deck.current();
  if (!b) return;
  width = box.clientWidth;
  origin = deck.position();
  lanes = lanesOf(b.regions, LANES_MAX);
  rows = Math.max(deck.isVideo() ? 1 : LANES, ...lanes.map((l) => l + 1));
  const reach = (width * 1.7) / scale;
  const place = (g) => `left:${xOf(g.a).toFixed(1)}px;width:${((g.b - g.a) * scale).toFixed(1)}px`;
  const names = b.regions
    .map((g, k) =>
      g.b < origin - reach || g.a > origin + reach
        ? ''
        : `<div class="tl-r${g.id === deck.D.sel ? ' on' : ''}" style="${place(g)};top:${RULER + 4 + lanes[k] * LANE}px"><span>${esc(regionName(b, g))}</span></div>`,
    )
    .join('');
  const g = deck.selected();
  const frame = `top:${waveTop()}px;height:${waveHigh()}px`;
  const shown = g ? `<div class="tl-win" style="${place(g)};${frame}"></div>` : '';
  const handles = g
    ? `<div class="tl-hs${(g.b - g.a) * scale < THIN ? ' thin' : ''}" style="${place(g)};${frame}"><i class="tl-h" data-edge="a"></i><i class="tl-h" data-edge="b"></i></div>`
    : '';
  const draft = deck.D.from === null ? '' : `<div class="tl-draft" style="${frame}"></div>`;
  const inside = /** @type {HTMLElement} */ (box.querySelector('.tl-in'));
  inside.innerHTML = rulerHtml() + names + shown + draft + waveHtml() + handles;
  box.style.height = `${waveTop() + waveHigh() + 4}px`;
  paintTimeline();
}

/** Moves the stretch to the position. Called at each frame. */
export function paintTimeline() {
  if (!box || !box.isConnected) return;
  const at = deck.position();
  const shift = (at - origin) * scale;
  if (Math.abs(shift) > width || box.clientWidth !== width) return drawTimeline();
  const inside = /** @type {HTMLElement} */ (box.querySelector('.tl-in'));
  inside.style.transform = `translateX(${(-shift).toFixed(2)}px)`;
  // A name stays on the screen as long as its passage does.
  inside.querySelectorAll('.tl-r').forEach((el) => {
    const r = /** @type {HTMLElement} */ (el);
    const hidden = shift - parseFloat(r.style.left);
    const name = /** @type {HTMLElement} */ (r.querySelector('span'));
    name.style.transform = hidden > 0 ? `translateX(${hidden.toFixed(1)}px)` : '';
  });
  const draft = /** @type {HTMLElement} */ (inside.querySelector('.tl-draft'));
  if (draft) {
    const from = deck.D.from;
    draft.style.left = `${xOf(Math.min(from, at)).toFixed(1)}px`;
    draft.style.width = `${(Math.abs(at - from) * scale).toFixed(1)}px`;
    inside.querySelector('.tl-wave .on').setAttribute('d', bars(Math.min(from, at), Math.max(from, at)));
  }
  box.setAttribute('aria-valuemax', String(Math.round(deck.length() / 1000)));
  box.setAttribute('aria-valuenow', String(Math.round(at / 1000)));
  box.setAttribute('aria-valuetext', timeText(at));
}

/**
 * Changes the zoom around the line of now.
 * @param {number} next
 */
function zoomTo(next) {
  scale = cleanScale(next);
  drawTimeline();
}

// ---------- Moving in the recording ----------

/** The finger takes the recording: the sound waits. */
function grab() {
  if (deck.D.scrub === null) {
    resume = deck.isPlaying();
    const at = deck.position();
    deck.pause();
    deck.D.scrub = at;
  }
}

/** Position under the finger. */
function scrubTo(ms) {
  deck.D.scrub = clamp(ms, 0, deck.length());
  paintTimeline();
}

/** The finger, or the momentum, leaves the recording where it is. */
function letGo() {
  cancelAnimationFrame(gliding);
  gliding = 0;
  const at = deck.D.scrub;
  if (at === null) return;
  deck.D.scrub = null;
  deck.seek(at);
  if (resume) deck.play();
  resume = false;
}

/**
 * Goes on for a while after the finger, slower and slower.
 * @param {number} v Speed (px per ms).
 */
function glide(v) {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.max(0, now - last);
    last = now;
    if (deck.D.scrub === null || !box || !box.isConnected) return letGo();
    const before = deck.D.scrub;
    scrubTo(before - (v * dt) / scale);
    v *= GLIDE ** dt;
    const stuck = dt > 0 && deck.D.scrub === before;
    if (Math.abs(v) < GLIDE_MIN || stuck) letGo();
    else gliding = requestAnimationFrame(frame);
  };
  gliding = requestAnimationFrame(frame);
}

// ---------- Fingers ----------

/** Distance between the two fingers (px). */
const spread = () => {
  const [a, b] = [...fingers.values()];
  return Math.max(20, Math.abs(a - b));
};

/** @param {PointerEvent} e */
function onDown(e) {
  if (e.button) return;
  const el = /** @type {HTMLElement} */ (e.target);
  box.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e.clientX);
  if (fingers.size === 2) {
    if (hold && hold.kind === 'edge') return;
    grab();
    hold = { kind: 'zoom', fromX: 0, at: 0, moved: true, v: 0, last: 0, gap: spread(), scale };
    return;
  }
  if (fingers.size > 2) return;
  const caught = !!gliding;
  cancelAnimationFrame(gliding);
  gliding = 0;
  const base = { fromX: e.clientX, moved: caught, v: 0, last: e.timeStamp };
  const edge = el.dataset.edge;
  if (edge) {
    const g = deck.selected();
    hold = { ...base, kind: 'edge', at: g[edge], edge, id: g.id };
  } else hold = { ...base, kind: 'pan', at: deck.position() };
}

/** @param {PointerEvent} e */
function onMove(e) {
  if (!hold || !fingers.has(e.pointerId)) return;
  const before = fingers.get(e.pointerId);
  fingers.set(e.pointerId, e.clientX);
  if (hold.kind === 'zoom') {
    if (fingers.size === 2) zoomTo((hold.scale * spread()) / hold.gap);
    return;
  }
  const dx = e.clientX - hold.fromX;
  if (!hold.moved && Math.abs(dx) < SLOP) return;
  if (hold.kind === 'edge') return moveHandle(dx);
  if (!hold.moved || deck.D.scrub === null) {
    hold.moved = true;
    hold.at = deck.position();
    hold.fromX = e.clientX;
    grab();
    return;
  }
  const dt = e.timeStamp - hold.last;
  if (dt > 0) {
    hold.v = 0.6 * hold.v + (0.4 * (e.clientX - before)) / dt;
    hold.last = e.timeStamp;
  }
  scrubTo(hold.at - dx / scale);
}

/** Moves an end of the passage selected, with one step of undo for the whole gesture. */
function moveHandle(dx) {
  const n = deck.noteOfDeck();
  const b = deck.current();
  if (!b) return;
  if (!hold.moved) {
    hold.moved = true;
    pushSnapshot(n);
    deck.countEdit();
  }
  let to = clamp(hold.at + dx / scale, 0, deck.length());
  const now = deck.position();
  if (!deck.isPlaying() && Math.abs(to - now) * scale < CATCH) to = now;
  moveEdge(b, hold.id, /** @type {'a'|'b'} */ (hold.edge), to);
  touch(n);
  drawTimeline();
  deck.tellTime();
}

/**
 * The passage under a finger: by its name (its whole row, and a little around), or by its sound.
 * @param {PointerEvent} e
 * @returns {module:transcription~Region|undefined}
 */
function regionUnder(e) {
  const r = box.getBoundingClientRect();
  const at = deck.position() + (e.clientX - r.left - width / 2) / scale;
  const y = e.clientY - r.top;
  if (y >= waveTop()) return deck.regionAt(at);
  const row = Math.floor((y - RULER - 2) / LANE);
  const near = 12 / scale;
  const away = (g) => Math.max(g.a - at, at - g.b);
  return deck
    .current()
    .regions.filter((g, k) => lanes[k] === row && away(g) < near)
    .sort((p, q) => away(p) - away(q))[0];
}

/** @param {PointerEvent} e */
function onUp(e) {
  if (!fingers.delete(e.pointerId) || !hold) return;
  const h = hold;
  if (h.kind === 'zoom') {
    // The finger that stays goes on sliding.
    const [x] = fingers.values();
    hold = fingers.size
      ? { kind: 'pan', fromX: x, at: deck.position(), moved: true, v: 0, last: e.timeStamp }
      : null;
    if (!hold) letGo();
    return;
  }
  hold = null;
  if (h.kind === 'edge') {
    if (h.moved) deck.hearEdge(/** @type {'a'|'b'} */ (h.edge));
    deck.tellChange();
    return;
  }
  if (!h.moved) {
    // While a passage is being marked, a tap must not lose it.
    if (e.type === 'pointerup' && deck.D.from === null) deck.select(regionUnder(e)?.id || null);
    return;
  }
  // Held still before leaving: no momentum.
  const v = e.type === 'pointerup' && e.timeStamp - h.last < 60 ? h.v : 0;
  if (deck.D.scrub !== null && Math.abs(v) > 0.2) glide(v);
  else letGo();
}

/** @param {WheelEvent} e */
function onWheel(e) {
  if (e.ctrlKey) {
    e.preventDefault();
    zoomTo(scale * Math.exp(-e.deltaY / 300));
    return;
  }
  const d = e.shiftKey ? e.deltaY : e.deltaX;
  if (!d) return;
  e.preventDefault();
  deck.seek(deck.position() + d / scale);
}

/** @param {KeyboardEvent} e */
function onKey(e) {
  const move = { ArrowLeft: -1000, ArrowRight: 1000 }[e.key];
  const zoom = { '+': 1.25, '-': 0.8 }[e.key];
  if (move) deck.seek(deck.position() + move);
  else if (zoom) zoomTo(scale * zoom);
  else return;
  e.preventDefault();
}

/**
 * Wires the timeline just put in the page, and draws it.
 * @param {HTMLElement} el The table.
 */
export function bindTimeline(el) {
  cancelAnimationFrame(gliding);
  gliding = 0;
  hold = null;
  fingers.clear();
  if (deck.D.scrub !== null) letGo();
  box = /** @type {HTMLElement} */ (el.querySelector('#trLine'));
  box.addEventListener('pointerdown', onDown);
  box.addEventListener('pointermove', onMove);
  box.addEventListener('pointerup', onUp);
  box.addEventListener('pointercancel', onUp);
  box.addEventListener('wheel', onWheel, { passive: false });
  box.addEventListener('keydown', onKey);
  drawTimeline();
}
