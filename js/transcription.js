/**
 * @module transcription
 * @description
 * **Transcription block** ("Relevé"): a recording to play slower or faster, loop and annotate. The
 * recording is a YouTube video or an audio file of the user; everything here is the same for both.
 *
 * ## Data
 *
 * | Field     | Meaning                                                    | Absent          |
 * |-----------|------------------------------------------------------------|-----------------|
 * | `src`     | the recording (`Source`) | to be chosen    |
 * | `title`   | title typed by the user                                    | none            |
 * | `rate`    | speed, 0.25 to 2 by steps of 0.05                          | 1               |
 * | `regions` | named and commented passages, sorted                       | (always there)  |
 * | `loopId`  | id of the region that loops                                | no loop         |
 *
 * Times are whole **milliseconds**: no rounding drifts, and validating twice changes nothing. Regions
 * may overlap (a lick inside a chorus). The pasted link is never kept, only the id of the video: links
 * carry tracking codes, and a booby-trapped note cannot point to another site.
 *
 * The sound of an audio file is not in the block: only its fingerprint (`file`), name and size.
 *
 * ## Loop
 *
 * No player loops a passage by itself. The player reports its position now and then
 * ({@link module:transcription~Sample|Sample}); between two reports it is computed. {@link loopStep}
 * says when to go back, and that the way back takes time: until the player has landed, old reports
 * must not ask for a second jump.
 */

import { uid, clamp, isId, cut, oneLine } from './util.js';

/** Slowest and fastest speeds, and steps in one unit of speed (0.05 each). */
export const RATE_MIN = 0.25;
export const RATE_MAX = 2;
const RATE_STEPS = 20;

/** Shortest region (ms): the way back of a loop takes about 100 ms. */
export const REGION_MIN = 500;
/** Latest time (ms): 24 hours. */
export const TIME_MAX = 86400000;

/** Longest title, region name and file name (their inputs stop there too). */
const TITLE_MAX = 200;
const NAME_MAX = 80;

/** Time given to a player to land after a jump (ms), before asking again. */
export const LANDING_MAX = 1500;

/**
 * Where the sound comes from.
 * @typedef {Object} Source
 * @property {'youtube'|'audio'} kind
 * @property {string} [vid] Id of the video (`youtube`).
 * @property {string} [file] Fingerprint of the file, its id in the audio store (`audio`).
 * @property {string} [name] File name, to find the file again (`audio`).
 * @property {number} [size] File size in bytes (`audio`).
 * @property {number} [dur] Length in ms (`audio`). Never stored for a video: its data is not ours to keep.
 */

/**
 * A passage of the recording.
 * @typedef {Object} Region
 * @property {string} id Unique in the block.
 * @property {number} a Start (ms).
 * @property {number} b End (ms), at least {@link REGION_MIN} later.
 * @property {string} [name]
 * @property {string} [text] Comment.
 */

/**
 * Transcription block.
 * @typedef {Object} TranscriptionBlock
 * @property {string} id
 * @property {'transcription'} type
 * @property {Source} [src]
 * @property {string} [title]
 * @property {number} [rate]
 * @property {Array.<Region>} regions
 * @property {string} [loopId]
 * @property {'open'|'closed'} [fold]
 */

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// ---------- Links ----------

const VIDEO_ID = /^[\w-]{11}$/;

/**
 * Is it the id of a video?
 * @param {*} v
 * @returns {boolean}
 */
export const isVideoId = (v) => typeof v === 'string' && VIDEO_ID.test(v);
const YOUTUBE_HOST = /^(?:(?:www|m|music)\.)?youtube\.com$|^(?:www\.)?youtube-nocookie\.com$/;

/** Longest text searched for a link: a shared text is a title and a link. */
const LINK_TEXT_MAX = 5000;

/**
 * Id of the video a web address points to.
 * @param {string} word
 * @returns {?URL} The address if it is one of YouTube.
 */
function youtubeUrl(word) {
  try {
    const url = new URL(/^https?:/i.test(word) ? word : `https://${word}`);
    const plain = !url.port && !url.username && !url.password;
    return plain && (YOUTUBE_HOST.test(url.hostname) || url.hostname === 'youtu.be') ? url : null;
  } catch {
    return null;
  }
}

/**
 * Start time of a link (`t=90`, `t=1m30s`), in milliseconds.
 * @param {?string} v
 * @returns {number} 0 when there is none.
 */
function linkTime(v) {
  const m = /^(?:(\d{1,3})h)?(?:(\d{1,4})m)?(?:(\d{1,6})s?)?$/.exec(v || '');
  if (!m) return 0;
  const [h, min, s] = m.slice(1).map((x) => Number(x || 0));
  return Math.min(TIME_MAX, (h * 3600 + min * 60 + s) * 1000);
}

/**
 * Reads a YouTube link, alone or inside a text (what the YouTube app shares).
 * @param {*} text
 * @returns {?{vid: string, at: number}} Video and start time (ms), `null` if there is no video link.
 */
export function parseYoutube(text) {
  if (typeof text !== 'string') return null;
  for (const word of text.slice(0, LINK_TEXT_MAX).split(/\s+/)) {
    const url = word && youtubeUrl(word);
    if (!url) continue;
    const [first, second] = url.pathname.split('/').filter(Boolean);
    let vid = null;
    if (url.hostname === 'youtu.be') vid = first;
    else if (first === 'watch') vid = url.searchParams.get('v');
    else if (['shorts', 'live', 'embed'].includes(first)) vid = second;
    if (vid && VIDEO_ID.test(vid))
      return { vid, at: linkTime(url.searchParams.get('t') || url.searchParams.get('start')) };
  }
  return null;
}

// ---------- Validation ----------

/**
 * Bounds of a region made to be valid: whole, in order, long enough.
 * @param {number} x
 * @param {number} y
 * @returns {{a: number, b: number}}
 */
function bounds(x, y) {
  const a = clamp(Math.round(Math.min(x, y)), 0, TIME_MAX - REGION_MIN) + 0;
  return { a, b: clamp(Math.round(Math.max(x, y)), a + REGION_MIN, TIME_MAX) };
}

const byTime = (p, q) => p.a - q.a || p.b - q.b;

/**
 * Nearest speed allowed.
 * @param {number} rate
 * @returns {number}
 */
export function cleanRate(rate) {
  return Math.round(clamp(rate, RATE_MIN, RATE_MAX) * RATE_STEPS) / RATE_STEPS;
}

/**
 * Validates the source of a block.
 * @param {*} r
 * @returns {?Source} `null`: unknown, to be chosen again.
 */
function sanitizeSource(r) {
  if (!r || typeof r !== 'object') return null;
  if (r.kind === 'youtube') return isVideoId(r.vid) ? { kind: 'youtube', vid: r.vid } : null;
  if (r.kind !== 'audio' || !isId(r.file)) return null;
  /** @type {Source} */
  const src = { kind: 'audio', file: r.file };
  const name = oneLine(r.name, TITLE_MAX);
  if (name) src.name = name;
  if (Number.isSafeInteger(r.size) && r.size > 0) src.size = r.size;
  if (Number.isSafeInteger(r.dur) && r.dur > 0 && r.dur <= TIME_MAX) src.dur = r.dur;
  return src;
}

/**
 * Validates a transcription block. A source that is not valid is dropped, never the regions: what the
 * user wrote is worth more than the link.
 * @param {*} r
 * @param {{regions: number, text: number}} [lim] Most regions, longest comment.
 * @returns {?TranscriptionBlock}
 */
export function sanitizeTranscription(r, lim = { regions: Infinity, text: Infinity }) {
  if (!r || r.type !== 'transcription') return null;
  /** @type {TranscriptionBlock} */
  const b = { id: isId(r.id) ? r.id : uid(), type: 'transcription', regions: [] };
  const src = sanitizeSource(r.src);
  if (src) b.src = src;
  const title = oneLine(r.title, TITLE_MAX);
  if (title) b.title = title;
  if (isNum(r.rate) && cleanRate(r.rate) !== 1) b.rate = cleanRate(r.rate);
  const seen = new Set();
  (Array.isArray(r.regions) ? r.regions : []).slice(0, lim.regions).forEach((x) => {
    if (!x || !isNum(x.a) || !isNum(x.b)) return;
    /** @type {Region} */
    const g = { id: isId(x.id) && !seen.has(x.id) ? x.id : uid(), ...bounds(x.a, x.b) };
    seen.add(g.id);
    const name = oneLine(x.name, NAME_MAX);
    if (name) g.name = name;
    const text = typeof x.text === 'string' ? cut(x.text, lim.text) : '';
    if (text) g.text = text;
    b.regions.push(g);
  });
  b.regions.sort(byTime);
  if (seen.has(r.loopId)) b.loopId = r.loopId;
  if (r.fold === 'open' || r.fold === 'closed') b.fold = r.fold;
  return b;
}

// ---------- Changes ----------

/**
 * A region of a block.
 * @param {TranscriptionBlock} b
 * @param {string} [id]
 * @returns {Region|undefined}
 */
const regionOf = (b, id) => b.regions.find((g) => g.id === id);

/**
 * A new block for a recording.
 * @param {Source} src
 * @returns {TranscriptionBlock}
 */
export const newTranscription = (src) => ({ id: uid(), type: 'transcription', src, regions: [] });

/**
 * Adds a region between two times, in any order.
 * @param {TranscriptionBlock} b Modified in place.
 * @param {number} from (ms)
 * @param {number} to (ms)
 * @returns {Region}
 */
export function addRegion(b, from, to) {
  const g = { id: uid(), ...bounds(from, to) };
  b.regions.push(g);
  b.regions.sort(byTime);
  return g;
}

/**
 * Moves one end of a region. The other end does not move: the region stops at its shortest length.
 * @param {TranscriptionBlock} b Modified in place.
 * @param {string} id
 * @param {'a'|'b'} edge
 * @param {number} to (ms)
 */
export function moveEdge(b, id, edge, to) {
  const g = regionOf(b, id);
  if (!g) return;
  if (edge === 'a') g.a = clamp(Math.round(to), 0, g.b - REGION_MIN) + 0;
  else g.b = clamp(Math.round(to), g.a + REGION_MIN, TIME_MAX);
  b.regions.sort(byTime);
}

/**
 * Names or comments a region. An empty text removes the field.
 * @param {TranscriptionBlock} b Modified in place.
 * @param {string} id
 * @param {{name: (string|undefined), text: (string|undefined)}} patch
 */
export function labelRegion(b, id, patch) {
  const g = regionOf(b, id);
  if (!g) return;
  const clean = {};
  if (patch.name !== undefined) clean.name = oneLine(patch.name, NAME_MAX);
  if (patch.text !== undefined) clean.text = cut(patch.text, Infinity);
  Object.entries(clean).forEach(([k, v]) => {
    if (v) g[k] = v;
    else delete g[k];
  });
}

/**
 * Removes a region, and stops the loop if it was the one looping.
 * @param {TranscriptionBlock} b Modified in place.
 * @param {string} id
 */
export function removeRegion(b, id) {
  b.regions = b.regions.filter((g) => g.id !== id);
  if (b.loopId === id) delete b.loopId;
}

/**
 * Loops a region, or stops looping (`null`, or a region that does not exist).
 * @param {TranscriptionBlock} b Modified in place.
 * @param {?string} id
 */
export function setLoop(b, id) {
  if (id && regionOf(b, id)) b.loopId = id;
  else delete b.loopId;
}

/**
 * Sets the speed.
 * @param {TranscriptionBlock} b Modified in place.
 * @param {number} rate
 */
export function setRate(b, rate) {
  const r = cleanRate(rate);
  if (r === 1) delete b.rate;
  else b.rate = r;
}

/**
 * Everything the user wrote in a block, for the search.
 * @param {TranscriptionBlock} b
 * @returns {string}
 */
export function transcriptionText(b) {
  return [b.title, ...b.regions.flatMap((g) => [g.name, g.text])].filter(Boolean).join('\n');
}

// ---------- Audio files ----------

/**
 * Stored audio files that no note uses any more. The same file used by several notes is stored once,
 * and stays as long as one of them needs it. To call when the app starts, never right after a
 * deletion: undo may bring the block back.
 * @param {Array.<string>} files Ids in the audio store.
 * @param {Object.<string, module:model~Note>} notes The whole notebook.
 * @returns {Array.<string>}
 */
export function unusedAudio(files, notes) {
  const used = new Set();
  Object.values(notes).forEach((n) =>
    n.blocks.forEach((x) => {
      const b = /** @type {any} */ (x);
      if (b.type === 'transcription' && b.src && b.src.kind === 'audio') used.add(b.src.file);
    }),
  );
  return files.filter((f) => !used.has(f));
}

// ---------- Loop ----------

/**
 * What a player said last.
 * @typedef {Object} Sample
 * @property {number} pos Position (ms).
 * @property {number} at When it was there (ms, same clock as `now`).
 * @property {number} rate Real speed of the player.
 * @property {boolean} playing `false`: paused, loading, or an ad.
 */

/**
 * Position now, computed from the last report.
 * @param {Sample} s
 * @param {number} now
 * @returns {number} (ms)
 */
export function positionAt(s, now) {
  return s.playing ? s.pos + Math.max(0, now - s.at) * s.rate : s.pos;
}

/**
 * What to do with the loop now. Call it at each report of the player and at the end of each `wait`.
 * @param {Region} region
 * @param {Sample} s
 * @param {number} now
 * @param {?number} jumpedAt When the last jump was asked, `null` once landed.
 * @returns {{jump: (number|undefined), wait: ?number, jumpedAt: ?number}} `jump`: go there now (always the
 *   start of the region); `wait`: call again after this time (ms), `null`: at the next report;
 *   `jumpedAt`: to give back at the next call.
 */
export function loopStep(region, s, now, jumpedAt) {
  if (!s.playing) return { wait: null, jumpedAt };
  // A report made after the jump, from before the end: the player has landed.
  const waiting = jumpedAt !== null && !(s.at > jumpedAt && s.pos < region.b);
  if (waiting && now - jumpedAt < LANDING_MAX) return { wait: LANDING_MAX - (now - jumpedAt), jumpedAt };
  const left = region.b - positionAt(s, now);
  if (left <= 0) return { jump: region.a, wait: null, jumpedAt: now };
  return { wait: left / s.rate, jumpedAt: null };
}
