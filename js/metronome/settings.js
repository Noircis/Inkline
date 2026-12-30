/**
 * @module metronome/settings
 * @description
 * Settings of the metronome: defaults, validation, changes that keep them
 * consistent (time signature, groups, subdivision, unit), presets, settings
 * taken from a block. Part of {@link module:metronome|metronome}, which
 * re-exports everything.
 */

import { isId, oneLine } from '../util.js';
import { GROUP_BARS_MAX, GROUP_SIZES, GROUP_VALUES, firstNotes } from './grouping.js';
import {
  DENS,
  JAZZ,
  LEVEL_MAX,
  NUM_MAX,
  PRESETS_MAX,
  PRESET_NAME_MAX,
  SHORTCUTS,
  SOUNDS,
  SUB_LEVEL,
  SWING_DOTTED,
  SWING_MAX,
  SWING_MIN,
  canCountGroups,
  canTwoFour,
  clampTempo,
  defaultGroups,
  defaultLevels,
  groupHeads,
  grouped,
  subCount,
  subdivsFor,
} from './meter.js';
import {
  GAP_MODES,
  GROW_MINUTES,
  POLY_BARS_MAX,
  POLY_N_MAX,
  POLY_N_MIN,
  RAMP_ENDS,
  defaultPolyLevels,
} from './plan.js';

import { EQ_VALUES, LINES_MAX, LINE_BARS_MAX, LINE_FIELDS, validEq } from './series.js';

/** Default settings: 4/4 at 120. */
export const METRO_DEFAULTS = Object.freeze({
  tempo: 120,
  unit: 'pulse',
  num: 4,
  den: 4,
  groups: Object.freeze([1, 1, 1, 1]),
  levels: Object.freeze(defaultLevels([1, 1, 1, 1], 4)),
  subdiv: 'none',
  subLevels: Object.freeze([]),
  swing: 50,
  sound: 'click',
  jazz: 'off',
  onceBeat: 0,
  gap: Object.freeze({ mode: 'off', on: 2, off: 2, pct: 30, from: 0, to: 70, minutes: 5 }),
  ramp: Object.freeze({ on: false, to: 140, step: 4, every: 4, end: 'stay' }),
  poly: Object.freeze({ on: false, n: 3, bars: 1, sound: 'wood', levels: Object.freeze([4, 3, 3]) }),
  grouping: Object.freeze({
    on: false,
    value: 'e',
    n: 3,
    heard: Object.freeze([true, false, false]),
    stress: true,
    bars: 0,
    sound: 'wood',
    pulses: true,
  }),
  written: false,
  vibrate: false,
  flash: false,
  wake: true,
});

const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const isLevel = (v) => Number.isInteger(v) && v >= -LEVEL_MAX && v <= LEVEL_MAX;

/**
 * Converts 2.11 settings (`meter` key, accents 0 to 2, `subVol`) to the 2.12
 * fields. Newer settings are returned as they are.
 * @param {Object} o
 * @returns {Object}
 */
function fromLegacy(o) {
  if (typeof o.meter !== 'string' || o.num !== undefined) return o;
  const [sig, grp] = o.meter.split(':');
  const [n, d] = sig.split('/').map(Number);
  const groups = grp ? grp.split('+').map(Number) : defaultGroups(n, d);
  const lv = { 2: 4, 1: 3, 0: -3 };
  let levels;
  if (Array.isArray(o.accents)) {
    // 2.11 accents are per beat (per group in /8): heads get them.
    const heads = groupHeads(d >= 8 ? groups : Array(n).fill(1));
    levels = defaultLevels(d >= 8 ? groups : Array(n).fill(1), d);
    heads.forEach((h, k) => (levels[h] = lv[o.accents[k]] ?? levels[h]));
  }
  const sub = num(o.subVol) ? Math.round(o.subVol * LEVEL_MAX) : SUB_LEVEL;
  // 2.11 tempo counted dotted quarters in 6/8, 9/8, 12/8 and 3/8.
  const unit = d === 8 && groups.length && groups.every((g) => g === 3) ? 'group' : 'pulse';
  return { ...o, num: n, den: d, groups, levels, unit, subLevels: Array(n * subCount(o.subdiv)).fill(sub) };
}

/**
 * Integer in bounds, or a default.
 * @param {*} v
 * @param {number} lo
 * @param {number} hi
 * @param {number} d
 * @returns {number}
 */
const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);

/**
 * Validates the silence settings.
 * @param {*} r
 * @param {boolean} twoBars 2.13 "once per bar, every other bar": becomes 1 bar with click, 1 without.
 * @returns {GapSettings}
 */
function sanitizeGap(r, twoBars) {
  const d = METRO_DEFAULTS.gap;
  const o = r && typeof r === 'object' ? r : {};
  if (twoBars && !r) return { ...d, mode: 'bars', on: 1, off: 1 };
  const pct = (v, lo, hi, def) => (Number.isInteger(v) && v >= lo && v <= hi && v % 10 === 0 ? v : def);
  const from = pct(o.from, 0, 80, d.from);
  return {
    mode: GAP_MODES.includes(o.mode) ? o.mode : 'off',
    ...(o.per === 'click' ? { per: 'click' } : {}),
    on: int(o.on, 1, 8, d.on),
    off: int(o.off, 1, 8, d.off),
    pct: pct(o.pct, 10, 90, d.pct),
    from,
    to: Math.max(from + 10, pct(o.to, 10, 90, d.to)),
    minutes: GROW_MINUTES.includes(o.minutes) ? o.minutes : d.minutes,
  };
}

/**
 * Validates the tempo ramp settings.
 * @param {*} r
 * @returns {RampSettings}
 */
function sanitizeRamp(r) {
  const d = METRO_DEFAULTS.ramp;
  const o = r && typeof r === 'object' ? r : {};
  return {
    on: bool(o.on, d.on),
    to: num(o.to) ? clampTempo(o.to) : d.to,
    step: int(o.step, 1, 20, d.step),
    every: int(o.every, 1, 16, d.every),
    end: RAMP_ENDS.includes(o.end) ? o.end : d.end,
  };
}

/**
 * Validates the polyrhythm settings; levels are reset when their number does
 * not match the hits.
 * @param {*} r
 * @returns {PolySettings}
 */
function sanitizePoly(r) {
  const d = METRO_DEFAULTS.poly;
  const o = r && typeof r === 'object' ? r : {};
  const n = int(o.n, POLY_N_MIN, POLY_N_MAX, d.n);
  return {
    on: bool(o.on, d.on),
    n,
    bars: int(o.bars, 1, POLY_BARS_MAX, d.bars),
    sound: SOUNDS.includes(o.sound) ? o.sound : d.sound,
    levels:
      Array.isArray(o.levels) && o.levels.length === n && o.levels.every(isLevel)
        ? o.levels.slice()
        : defaultPolyLevels(n),
  };
}

/**
 * Validates the grouping settings. Settings saved before 2.45 have none: it is off.
 * @param {*} r
 * @returns {GroupingSettings}
 */
function sanitizeGrouping(r) {
  const d = METRO_DEFAULTS.grouping;
  const o = r && typeof r === 'object' ? r : {};
  const n = GROUP_SIZES.includes(o.n) ? o.n : d.n;
  return {
    on: bool(o.on, d.on),
    value: GROUP_VALUES.includes(o.value) ? o.value : d.value,
    n,
    heard:
      Array.isArray(o.heard) &&
      o.heard.length === n &&
      o.heard.every((v) => typeof v === 'boolean') &&
      o.heard.includes(true)
        ? o.heard.slice()
        : firstNotes(n, 1),
    stress: bool(o.stress, d.stress),
    bars: int(o.bars, 0, GROUP_BARS_MAX, d.bars),
    sound: SOUNDS.includes(o.sound) ? o.sound : d.sound,
    pulses: bool(o.pulses, d.pulses),
  };
}

/**
 * Validates one line of a series: its time signature like that of the settings.
 * @param {*} r
 * @returns {module:metronome/series~SeriesLine}
 */
function sanitizeLine(r) {
  const own = sanitizeMetro(Object.fromEntries(LINE_FIELDS.map((k) => [k, r[k]])));
  return /** @type {any} */ ({
    ...lineHead(r),
    ...Object.fromEntries(LINE_FIELDS.map((k) => [k, own[k]])),
  });
}

/**
 * Bars and equivalence of a line.
 * @param {Object} r
 * @returns {{bars: number, eq: (Array.<number>|undefined)}}
 */
function lineHead(r) {
  const eq = Array.isArray(r.eq) && r.eq.length === 2 && validEq(r.eq[0], r.eq[1]) ? r.eq.slice() : null;
  const usual = eq && eq[0] === 4 && eq[1] === 4;
  return { bars: int(r.bars, 1, LINE_BARS_MAX, 4), ...(eq && !usual ? { eq } : {}) };
}

/**
 * Validates a series of time signatures (2.54): absent without a second line.
 * @param {*} r
 * @returns {?module:metronome/series~SeriesSettings}
 */
function sanitizeSeries(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.more)) return null;
  const more = r.more.filter((l) => l && typeof l === 'object').slice(0, LINES_MAX - 1);
  if (!more.length) return null;
  return {
    on: bool(r.on, false),
    unit: EQ_VALUES.includes(r.unit) ? r.unit : 4,
    ...lineHead(r),
    more: more.map(sanitizeLine),
  };
}

/**
 * Validates stored or imported settings: unknown values fall back to the
 * defaults; groups, levels and subdivision levels are reset when they do not
 * match the time signature.
 * @param {*} r
 * @returns {module:metronome~MetroSettings}
 */
export function sanitizeMetro(r) {
  const d = METRO_DEFAULTS;
  const raw = r && typeof r === 'object' ? r : {};
  // 2.15.1: the dotted eighth subdivision became eighths with swing at 75 %.
  const o = fromLegacy(raw.subdiv === '8.16' ? { ...raw, subdiv: '8', swing: SWING_DOTTED } : raw);
  const n = Number.isInteger(o.num) && o.num >= 1 && o.num <= NUM_MAX ? o.num : d.num;
  const den = DENS.includes(o.den) ? o.den : d.den;
  const okGroups =
    Array.isArray(o.groups) &&
    o.groups.every((g) => Number.isInteger(g) && g >= 1) &&
    o.groups.reduce((a, b) => a + b, 0) === n &&
    (grouped(den) || o.groups.every((g) => g === 1));
  const groups = okGroups ? o.groups.slice() : defaultGroups(n, den);
  const levels =
    Array.isArray(o.levels) && o.levels.length === n && o.levels.every(isLevel)
      ? o.levels.slice()
      : defaultLevels(groups, den);
  const subdiv = subdivsFor(den).includes(o.subdiv) ? o.subdiv : 'none';
  const sc = n * subCount(subdiv);
  const subLevels =
    Array.isArray(o.subLevels) && o.subLevels.length === sc && o.subLevels.every(isLevel)
      ? o.subLevels.slice()
      : Array(sc).fill(SUB_LEVEL);
  const s = {
    tempo: num(o.tempo) ? clampTempo(o.tempo) : d.tempo,
    unit: o.unit === 'group' ? 'group' : 'pulse',
    num: n,
    den,
    groups,
    levels,
    subdiv,
    subLevels,
    swing: num(o.swing) ? Math.min(SWING_MAX, Math.max(SWING_MIN, Math.round(o.swing))) : d.swing,
    sound: SOUNDS.includes(o.sound) ? o.sound : d.sound,
    jazz: JAZZ.includes(o.jazz) ? o.jazz : 'off',
    onceBeat: Number.isInteger(o.onceBeat) && o.onceBeat >= 0 && o.onceBeat < n ? o.onceBeat : 0,
    gap: sanitizeGap(o.gap, o.jazz === 'once' && o.twoBars === true),
    ramp: sanitizeRamp(o.ramp),
    poly: sanitizePoly(o.poly),
    grouping: sanitizeGrouping(o.grouping),
    written: bool(o.written, d.written),
    vibrate: bool(o.vibrate, d.vibrate),
    flash: bool(o.flash, d.flash),
    wake: bool(o.wake, d.wake),
  };
  if (s.unit === 'group' && !canCountGroups(s)) s.unit = 'pulse';
  if (s.jazz === '24' && !canTwoFour(s)) s.jazz = 'off';
  // One second voice at a time.
  if (s.grouping.on) s.poly.on = false;
  const seq = sanitizeSeries(o.seq);
  if (seq) s.seq = seq;
  return s;
}

/**
 * Settings after a time signature change: default groups and levels,
 * subdivision kept when possible, the tempo kept (counting pulses).
 * @param {module:metronome~MetroSettings} s
 * @param {number} n Top number.
 * @param {number} den Bottom number.
 * @param {Array.<number>} [groups] Groups (default ones if missing).
 * @returns {module:metronome~MetroSettings}
 */
export function withMeter(s, n, den, groups) {
  const g = groups || defaultGroups(n, den);
  return sanitizeMetro({
    ...s,
    num: n,
    den,
    groups: g,
    levels: null,
    subLevels: null,
    onceBeat: Math.min(s.onceBeat, n - 1),
  });
}

/**
 * Settings after a groups change: default levels for the new groups.
 * @param {module:metronome~MetroSettings} s
 * @param {Array.<number>} groups
 * @returns {module:metronome~MetroSettings}
 */
export function withGroups(s, groups) {
  return sanitizeMetro({ ...s, groups, levels: null });
}

/**
 * Splits a group before pulse `i`, or joins it to the previous group if a
 * group already starts there.
 * @param {Array.<number>} groups
 * @param {number} i Pulse (1 to num − 1).
 * @returns {Array.<number>}
 */
export function cutOrJoin(groups, i) {
  const heads = groupHeads(groups);
  const k = heads.indexOf(i);
  if (k > 0) {
    const out = groups.slice();
    out.splice(k - 1, 2, groups[k - 1] + groups[k]);
    return out;
  }
  const g = heads.filter((h) => h < i).length - 1;
  const out = groups.slice();
  const before = i - heads[g];
  out.splice(g, 1, before, groups[g] - before);
  return out;
}

/**
 * Settings after a subdivision change: the new clicks at the default level.
 * @param {module:metronome~MetroSettings} s
 * @param {string} subdiv
 * @returns {module:metronome~MetroSettings}
 */
export function withSubdiv(s, subdiv) {
  return sanitizeMetro({ ...s, subdiv, subLevels: null });
}

/**
 * Settings after a tempo unit change: the tempo is converted so the speed
 * stays the same.
 * @param {module:metronome~MetroSettings} s
 * @param {'pulse'|'group'} unit
 * @returns {module:metronome~MetroSettings}
 */
export function withUnit(s, unit) {
  const next = sanitizeMetro({ ...s, unit });
  if (next.unit === s.unit) return next;
  const g = s.groups[0];
  return { ...next, tempo: clampTempo(unit === 'group' ? s.tempo / g : s.tempo * g) };
}

/**
 * Settings from a shortcut.
 * @param {module:metronome~MetroSettings} s
 * @param {number} k Index in {@link SHORTCUTS}.
 * @returns {module:metronome~MetroSettings}
 */
export function withShortcut(s, k) {
  const sc = SHORTCUTS[k];
  if (!sc) return s;
  const next = withMeter(s, sc.num, sc.den, sc.groups.slice());
  // Compound time counts dotted quarters, as musicians do.
  return sanitizeMetro({
    ...next,
    unit: sc.den === 8 && sc.groups.every((g) => g === 3) ? 'group' : 'pulse',
  });
}

/** Settings stored in a preset (the display options stay global). */
const PRESET_FIELDS = [
  'tempo',
  'unit',
  'num',
  'den',
  'groups',
  'levels',
  'subdiv',
  'subLevels',
  'swing',
  'sound',
  'jazz',
  'onceBeat',
  'gap',
  'ramp',
  'poly',
  'grouping',
  'seq',
];

/**
 * Part of the settings stored in a preset.
 * @param {module:metronome~MetroSettings} s
 * @returns {Object}
 */
export function presetPart(s) {
  const o = {};
  PRESET_FIELDS.filter((k) => s[k] !== undefined).forEach(
    (k) =>
      (o[k] = Array.isArray(s[k]) ? s[k].slice() : s[k] && typeof s[k] === 'object' ? { ...s[k] } : s[k]),
  );
  return o;
}

/**
 * Settings after loading a preset: its musical settings, the current display
 * options.
 * @param {module:metronome~MetroSettings} current
 * @param {module:metronome~MetroPreset} p
 * @returns {module:metronome~MetroSettings}
 */
export function applyPreset(current, p) {
  return sanitizeMetro({ ...current, seq: undefined, ...presetPart(sanitizeMetro(p.s)) });
}

/**
 * Settings after a polyrhythm change; the hit levels go back to the default
 * when the number of hits changes. Switched on, it takes the place of a grouping.
 * @param {module:metronome~MetroSettings} s
 * @param {Object} patch Polyrhythm fields to change.
 * @returns {module:metronome~MetroSettings}
 */
export function withPoly(s, patch) {
  const poly = { ...s.poly, ...patch };
  if (patch.n !== undefined && patch.n !== s.poly.n) poly.levels = null;
  return sanitizeMetro({ ...s, poly, grouping: patch.on ? { ...s.grouping, on: false } : s.grouping });
}

/**
 * Settings after a grouping change. A new size keeps the notes that still
 * exist. Switched on, it takes the place of a polyrhythm.
 * @param {module:metronome~MetroSettings} s
 * @param {Object} patch Grouping fields to change.
 * @returns {module:metronome~MetroSettings}
 */
export function withGrouping(s, patch) {
  const grouping = { ...s.grouping, ...patch };
  if (!patch.heard)
    grouping.heard = Array.from({ length: grouping.n }, (_, i) => s.grouping.heard[i] === true);
  return sanitizeMetro({ ...s, grouping });
}

/**
 * Settings after note `i` of the group is switched on or off. The last one
 * that sounds stays.
 * @param {module:metronome~MetroSettings} s
 * @param {number} i
 * @returns {module:metronome~MetroSettings}
 */
export function toggleGroupNote(s, i) {
  const heard = s.grouping.heard.map((v, k) => (k === i ? !v : v));
  return heard.includes(true) ? withGrouping(s, { heard }) : s;
}

// ---------- Blocks and notes (2.15) ----------

/** Chart styles played with swing (same rule as {@link module:audio|audio}). */
const SWING_STYLE = /swing|waltz|blues|gospel|ballad/i;

/**
 * Settings from a staff or chart block: its time signature, its tempo
 * (quarter notes per minute, converted to what the metronome counts) and its
 * swing. The rest of the settings is kept, except a series: a block has one time signature.
 *
 * - Compound /8 (6/8, 12/8): the tempo counts dotted quarters (× 2/3).
 * - Otherwise it counts pulses: × 2 in /8, × 1/2 in /2.
 * - Swing: eighth subdivision at 67 % (triplet feel); no swing: straight.
 *
 * @example
 * fromBlock(s, { type: 'staff', time: '6/8', tempo: 90, swing: false })
 * // 6/8, groups 3+3, ♩. = 60
 * @param {module:metronome~MetroSettings} s
 * @param {{type: string, time: string, tempo: number, swing: (boolean|undefined), style: (string|undefined)}} b
 * @returns {module:metronome~MetroSettings}
 */
export function fromBlock(s, b) {
  const [n, den] = String(b.time || '4/4')
    .split('/')
    .map(Number);
  const next = withMeter({ ...s, seq: undefined }, Number.isInteger(n) ? n : 4, den);
  const compound = next.den === 8 && next.groups.every((g) => g === 3);
  const q = num(b.tempo) ? b.tempo : 120;
  const swing = b.type === 'grid' ? SWING_STYLE.test(b.style || '') && next.den <= 4 : !!b.swing;
  const out = sanitizeMetro({
    ...next,
    unit: compound ? 'group' : 'pulse',
    tempo: Math.round(compound ? (q * 2) / 3 : (q * next.den) / 4),
    swing: swing ? 67 : SWING_MIN,
  });
  return swing && out.subdiv === 'none' ? withSubdiv(out, '8') : out;
}

/**
 * Settings stored in a note are the same as the current ones (no need to
 * load them, the save button shows "saved")?
 * @param {module:metronome~MetroSettings} s
 * @param {*} stored `note.metro`.
 * @returns {boolean}
 */
export function sameAsStored(s, stored) {
  if (!stored) return false;
  return JSON.stringify(presetPart(s)) === JSON.stringify(presetPart(sanitizeMetro(stored)));
}

/**
 * Cleans a typed preset name: spaces reduced, length bounded.
 * @param {string} name
 * @returns {string}
 */
export function cleanPresetName(name) {
  return oneLine(name, PRESET_NAME_MAX);
}

/**
 * Validates the preset list (local storage).
 * @param {*} r
 * @returns {Array.<module:metronome~MetroPreset>|undefined}
 */
export function sanitizePresets(r) {
  if (!Array.isArray(r)) return undefined;
  const seen = new Set();
  const out = [];
  for (const p of r) {
    if (!p || typeof p !== 'object') continue;
    const id = isId(p.id) ? p.id : null;
    const name = cleanPresetName(p.name);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, s: presetPart(sanitizeMetro(p.s)) });
    if (out.length >= PRESETS_MAX) break;
  }
  return out;
}
