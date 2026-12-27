/**
 * @module ui/metronome/pages
 * @description
 * HTML of the main page and of every sub-page (time signature, subdivision, sound, jazz, polyrhythm, silences, ramp, options, presets).
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import {
  DENS,
  GAP_MODES,
  GROW_MINUTES,
  LEVEL_MAX,
  NUM_MAX,
  POLY_BARS_MAX,
  POLY_N_MAX,
  POLY_N_MIN,
  PRESETS_MAX,
  PRESET_NAME_MAX,
  RAMP_ENDS,
  SHORTCUTS,
  SOUNDS,
  SWING_DOTTED,
  SWING_MAX,
  SWING_MIN,
  TEMPO_MAX,
  TEMPO_MIN,
  audible,
  canCountGroups,
  canTwoFour,
  groupChoices,
  groupHeads,
  grouped,
  meterLabel,
  polyRatio,
  pulseLevels,
  rampBars,
  sanitizeMetro,
  shortcutIndex,
  subCount,
  subdivsFor,
  swingApplies,
  tempoMarking,
  unitGlyph,
} from '../../metronome.js';
import { esc } from '../../util.js';
import { M, PAGES, SUB_KEYS } from './store.js';
import { targetHtml } from './targets.js';

/**
 * A sub-page: back button, title, content.
 * @param {string} page
 * @param {string} body
 * @returns {string}
 */
export function pageHtml(page, body) {
  return `<div class="metro-wrap">
<header class="metro-head"><button type="button" class="btn ghost" data-m="back">&#8249; ${esc(t('metro.title'))}</button><span class="grow"></span><h2>${esc(t('metro.page.' + page))}</h2></header>
${body}
</div>`;
}

/**
 * One level bar: a button whose fill shows the level (0 to 4). A muted bar
 * keeps a faint fill at the level it will come back to.
 * @param {string} attr `data-mbar="3"` or `data-msubbar="7"`.
 * @param {number} v Stored level (-4 to 4).
 * @param {string} label Accessible name.
 * @param {string} [cls='']
 * @returns {string}
 */
function barHtml(attr, v, label, cls = '') {
  return `<button type="button" class="mbar${cls}${v > 0 ? '' : ' off'}" ${attr} style="--lv:${Math.abs(v) / LEVEL_MAX}" aria-label="${esc(label)}"><span class="fill"></span></button>`;
}

/**
 * The pulses of the bar, as level bars (they are also the lights).
 *
 * @param {{cuts: (boolean|undefined), subs: (boolean|undefined)}} [opt]
 *   `cuts`: in /8 and /16, a thin button between two bars splits or joins a
 *   group (time signature page; elsewhere the group limits are only drawn).
 *   `subs`: the subdivision clicks of each pulse get small bars (subdivision page).
 * @returns {string}
 */
function barsHtml(opt = {}) {
  const levels = M.s.jazz === 'off' ? M.s.levels : pulseLevels(M.s);
  const heads = new Set(groupHeads(M.s.groups));
  const sc = opt.subs ? subCount(M.s.subdiv) : 0;
  let html = '';
  for (let i = 0; i < M.s.num; i++) {
    if (grouped(M.s.den) && i > 0)
      html += opt.cuts
        ? `<button type="button" class="mgap${heads.has(i) ? ' cut' : ''}" data-mcut="${i}" aria-label="${esc(t('metro.cutN', { n: i + 1 }))}" aria-pressed="${heads.has(i)}"></button>`
        : `<span class="mgap${heads.has(i) ? ' cut' : ''}" aria-hidden="true"></span>`;
    let subs = '';
    for (let k = 0; k < sc; k++) {
      const j = i * sc + k;
      const lv = M.s.subLevels[j];
      subs += barHtml(
        `data-msubbar="${j}"`,
        lv,
        t('metro.subN', { k: k + 1, n: i + 1, l: audible(lv) }),
        ' small',
      );
    }
    html += `<div class="mcol${heads.has(i) ? ' head' : ''}">${barHtml(`data-mbar="${i}"`, levels[i], t('metro.pulseN', { n: i + 1, l: audible(levels[i]) }))}<span class="mnum">${i + 1}</span>${sc ? `<div class="msubs">${subs}</div>` : ''}</div>`;
  }
  // Same width for every bar, so that long bars wrap into even rows.
  const w = sc
    ? sc > 3
      ? 80
      : M.s.num <= 4
        ? 64
        : M.s.num <= 6
          ? 48
          : 36
    : M.s.num <= 4
      ? 44
      : M.s.num <= 8
        ? 32
        : M.s.num <= 12
          ? 24
          : 20;
  return `<div class="mbars${grouped(M.s.den) ? ' grouped' : ''}${M.s.num > 16 ? ' dense' : ''}${M.s.jazz === 'off' ? '' : ' jazz'}" id="mBeats" style="--cw:${w}px">${html}</div>`;
}

/**
 * Short value shown on each row of the main page.
 * @param {string} page
 * @returns {string}
 */
function rowValue(page) {
  switch (page) {
    case 'meter':
      return meterLabel(M.s);
    case 'subdiv':
      return (
        t(M.s.subdiv === 'none' ? 'metro.subNone' : 'metro.subs.' + SUB_KEYS[M.s.subdiv]) +
        (swingApplies(M.s) && M.s.swing > SWING_MIN
          ? ' · ' + t('metro.swing') + ' ' + swingLabel(M.s.swing)
          : '')
      );
    case 'sound':
      return t('metro.sounds.' + M.s.sound);
    case 'jazz':
      return t(M.s.jazz === '24' ? 'metro.jazz24' : M.s.jazz === 'once' ? 'metro.jazzOnce' : 'metro.jazzOff');
    case 'gap':
      if (M.s.gap.mode === 'bars') return `${M.s.gap.on} + ${M.s.gap.off}`;
      if (M.s.gap.mode === 'random')
        return `${t('metro.gapModes.random')} ${t('metro.pctN', { n: M.s.gap.pct })}`;
      if (M.s.gap.mode === 'grow')
        return `${t('metro.pctN', { n: M.s.gap.from })} → ${t('metro.pctN', { n: M.s.gap.to })}`;
      return t('metro.gapModes.off');
    case 'ramp':
      return M.s.ramp.on ? `${M.s.tempo} → ${M.s.ramp.to}` : t('metro.optionsNone');
    case 'poly':
      return M.s.poly.on ? polyRatio(M.s) : t('metro.polyOff');
    default: {
      const on = ['vibrate', 'flash', 'wake'].filter((k) => M.s[k]).map((k) => t('metro.' + k));
      return on.length ? on.join(', ') : t('metro.optionsNone');
    }
  }
}

/**
 * Main page: lights and levels, tempo, the rows to the sub-pages, Start.
 * @returns {string}
 */
export function mainHtml() {
  const on = engine.isRunning();
  const step = (n) =>
    `<button type="button" class="btn icon-btn mstep" data-step="${n}" aria-label="${esc(t('metro.stepN', { n: n > 0 ? '+' + n : String(n) }))}">${n > 0 ? '+' : '&minus;'}</button>`;
  const rows = PAGES.map(
    (p) =>
      `<li><button type="button" class="mitem" data-page="${p}"><span class="mitem-lbl">${esc(t('metro.page.' + p))}</span><span class="mitem-val">${esc(rowValue(p))}</span><span class="mitem-go" aria-hidden="true">&#8250;</span></button></li>`,
  ).join('');
  return `<div class="metro-wrap">
<header class="metro-head"><button type="button" class="btn icon-btn" data-m="close" aria-label="${esc(t('metro.collapse'))}">&#x2304;</button><h2>${esc(t('metro.title'))}</h2><span class="grow"></span><button type="button" class="btn icon-btn" data-m="presets" aria-label="${esc(t('metro.presets'))}">&#9733;</button></header>
${M.banner ? `<div class="mbanner" role="status"><span>${esc(M.banner.text)}</span><button type="button" class="btn ghost" data-m="undo">${esc(t('metro.undo'))}</button></div>` : ''}
${barsHtml()}
${polyLightsHtml()}
<div class="metro-tempo-row">
<button type="button" class="mtap" data-m="tap">${esc(t('metro.tap'))}</button>
<div class="metro-tempo" id="mTempo" role="button" tabindex="0" aria-label="${esc(t('metro.tempoZone'))}"><span class="mt-unit">${unitGlyph(M.s)} =</span> <span id="mTempoVal" class="mt-val">${M.s.tempo}</span><div id="mMark" class="mt-mark">${esc(tempoMarking(M.s.tempo))}</div></div>
<div class="metro-steps">${step(-1)}${step(1)}</div>
</div>
${M.s.ramp.on ? `<div class="mramp" aria-hidden="true"><span>&#10548; <span class="mglyph">${unitGlyph(M.s)}</span> ${M.s.tempo} → ${M.s.ramp.to}</span><span class="mramp-bar"><span id="mRampFill"></span></span></div>` : ''}
${lists.lineHtml()}
<ul class="mlist">${rows}</ul>
${targetHtml()}
<button type="button" class="btn primary metro-play${on ? ' on' : ''}" data-m="play">${on ? '&#9632; ' + esc(t('metro.stop')) : '&#9654; ' + esc(t('metro.start'))}</button>
</div>`;
}

/**
 * Lights of the polyrhythm hits, under the bars (when it is on).
 * @returns {string}
 */
function polyLightsHtml() {
  if (!M.s.poly.on) return '';
  const dots = M.s.poly.levels
    .map(
      (v) => `<span class="mpoly-dot${v > 0 ? '' : ' off'}" style="--lv:${audible(v) / LEVEL_MAX}"></span>`,
    )
    .join('');
  return `<div class="mpoly" id="mPoly" role="img" aria-label="${esc(t('metro.polyLights') + ' ' + polyRatio(M.s))}"><span class="mpoly-ratio">${esc(polyRatio(M.s))}</span>${dots}</div>`;
}

/**
 * Time signature page: top and bottom numbers, shortcuts, bars with group
 * limits, groups, what the tempo counts.
 * @returns {string}
 */
function meterBody() {
  const nums = Array.from(
    { length: NUM_MAX },
    (_, i) => `<option value="${i + 1}"${i + 1 === M.s.num ? ' selected' : ''}>${i + 1}</option>`,
  ).join('');
  const dens = DENS.map((d) => `<option value="${d}"${d === M.s.den ? ' selected' : ''}>${d}</option>`).join(
    '',
  );
  const cur = shortcutIndex(M.s);
  const shortcuts =
    `<option value=""${cur < 0 ? ' selected' : ''}>${esc(t('metro.custom'))}</option>` +
    SHORTCUTS.map((x, k) => {
      const label = meterLabel({ ...M.s, num: x.num, den: x.den, groups: x.groups });
      return `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(label)}</option>`;
    }).join('');
  const html = `<div class="mmeter"><select data-k="num" aria-label="${esc(t('metro.num'))}">${nums}</select><span class="mslash">/</span><select data-k="den" aria-label="${esc(t('metro.den'))}">${dens}</select><span class="grow"></span><select data-k="shortcut" aria-label="${esc(t('metro.shortcuts'))}">${shortcuts}</select></div>
${barsHtml({ cuts: true })}
<p class="mhint">${esc(t(grouped(M.s.den) ? 'metro.levelHintGroups' : 'metro.levelHint'))}</p>`;
  let rows = '';
  if (grouped(M.s.den)) {
    const key = M.s.groups.join('+');
    const choices = groupChoices(M.s.num, M.s.den).map((g) => g.join('+'));
    if (!choices.includes(key)) choices.unshift(key);
    rows += `<label class="mrow"><span class="mlbl">${esc(t('metro.groups'))}</span><select data-k="groups">${choices
      .map((c) => `<option value="${c}"${c === key ? ' selected' : ''}>${c}</option>`)
      .join('')}</select></label>`;
  }
  if (canCountGroups(M.s)) {
    const radio = (u) =>
      `<label class="mcheck"><input type="radio" name="mUnit" data-k="unit" value="${u}"${M.s.unit === u ? ' checked' : ''}> <span class="mglyph">${unitGlyph({ ...M.s, unit: u })}</span> ${esc(t(u === 'group' ? 'metro.unitGroup' : 'metro.unitPulse'))}</label>`;
    rows += `<div class="mrow"><span class="mlbl">${esc(t('metro.tempoCounts'))}</span><div class="mrow-sub">${radio('pulse')}${radio('group')}</div></div>`;
  }
  return rows ? html + `<div class="metro-rows">${rows}</div>` : html;
}

/**
 * Subdivision page: the five choices, a small bar per click, swing.
 * @returns {string}
 */
function subdivBody() {
  if (grouped(M.s.den)) return `<p class="mhint mempty">${esc(t('metro.noSubdiv'))}</p>`;
  const subs = subdivsFor(M.s.den)
    .map(
      (k) =>
        `<button type="button" data-msub="${esc(k)}" aria-pressed="${k === M.s.subdiv}" aria-label="${esc(t('metro.subs.' + SUB_KEYS[k]))}">${esc(t('metro.subGlyphs.' + SUB_KEYS[k]))}</button>`,
    )
    .join('');
  let html = `<p class="mlbl msub-lbl">${esc(t('metro.subClicks'))}</p><div class="msub">${subs}</div>`;
  if (M.s.subdiv !== 'none')
    html += `${barsHtml({ subs: true })}<p class="mhint">${esc(t('metro.levelHint'))}</p>`;
  if (swingApplies(M.s))
    html += `<div class="metro-rows"><label class="mrow"><span class="mlbl">${esc(t('metro.swing'))} <output id="mSwingVal">${esc(swingLabel(M.s.swing))}</output></span><input type="range" min="${SWING_MIN}" max="${SWING_MAX}" step="1" data-k="swing" value="${M.s.swing}"></label></div>`;
  return html;
}

/**
 * A list of choices, one checked (sound and jazz pages).
 * @param {string} name Radio group name and `data-k`.
 * @param {Array.<{v: string, label: string}>} items
 * @param {string} value Checked value.
 * @returns {string}
 */
function choiceList(name, items, value) {
  return `<ul class="mlist mchoices">${items
    .map(
      (x) =>
        `<li><label class="mitem"><span class="mitem-lbl">${esc(x.label)}</span><input type="radio" name="${name}" data-k="${name}" value="${esc(x.v)}"${x.v === value ? ' checked' : ''}></label></li>`,
    )
    .join('')}</ul>`;
}

/**
 * Sound page.
 * @returns {string}
 */
function soundBody() {
  return choiceList(
    'sound',
    SOUNDS.map((k) => ({ v: k, label: t('metro.sounds.' + k) })),
    M.s.sound,
  );
}

/**
 * Jazz page: off, 2 and 4, once per bar (with its beat and "every other bar").
 * @returns {string}
 */
function jazzBody() {
  const items = [
    { v: 'off', label: t('metro.jazzOff') },
    ...(canTwoFour(M.s) ? [{ v: '24', label: t('metro.jazz24') }] : []),
    { v: 'once', label: t('metro.jazzOnce') },
  ];
  let html = choiceList('jazz', items, M.s.jazz);
  if (!canTwoFour(M.s)) html += `<p class="mhint">${esc(t('metro.jazz24Hint'))}</p>`;
  if (M.s.jazz === 'once') {
    const onceOpts = Array.from(
      { length: M.s.num },
      (_, i) => `<option value="${i}"${i === M.s.onceBeat ? ' selected' : ''}>${i + 1}</option>`,
    ).join('');
    html += `<div class="metro-rows"><label class="mrow"><span class="mlbl">${esc(t('metro.onceBeat'))}</span><select data-k="onceBeat">${onceOpts}</select></label></div><p class="mhint">${esc(t('metro.onceHint'))}</p>`;
  }
  return html;
}

/**
 * Options page: vibration, flash, screen on.
 * @returns {string}
 */
function optionsBody() {
  return `<ul class="mlist mchoices">${['vibrate', 'flash', 'wake']
    .map(
      (k) =>
        `<li><label class="mitem"><span class="mitem-lbl">${esc(t('metro.' + k))}<small>${esc(t('metro.' + k + 'Hint'))}</small></span><input type="checkbox" class="switch" data-k="${k}"${M.s[k] ? ' checked' : ''}></label></li>`,
    )
    .join('')}</ul>`;
}

/**
 * A labelled menu of numbers.
 * @param {string} k `data-k` of the menu.
 * @param {string} label
 * @param {Array.<number>} values
 * @param {number} value Selected value.
 * @param {function(number): string} [fmt] Shown text of each value.
 * @returns {string}
 */
function numberMenu(k, label, values, value, fmt = String) {
  return `<label class="mrow mrow-inline"><span class="mlbl">${esc(label)}</span><select data-k="${k}">${values
    .map((v) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(fmt(v))}</option>`)
    .join('')}</select></label>`;
}

/**
 * Integers from `a` to `b` by `step`.
 * @param {number} a
 * @param {number} b
 * @param {number} [step=1]
 * @returns {Array.<number>}
 */
const range = (a, b, step = 1) =>
  Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);

/**
 * Silences page: the four modes, and the settings of the chosen one.
 * @returns {string}
 */
function gapBody() {
  const g = M.s.gap;
  const pct = (n) => t('metro.pctN', { n });
  let html = choiceList(
    'gapMode',
    GAP_MODES.map((m) => ({ v: m, label: t('metro.gapModes.' + m) })),
    g.mode,
  );
  let rows = '';
  if (g.mode === 'bars')
    rows =
      numberMenu('gap.on', t('metro.gapOn'), range(1, 8), g.on) +
      numberMenu('gap.off', t('metro.gapOff'), range(1, 8), g.off);
  if (g.mode === 'random') rows = numberMenu('gap.pct', t('metro.gapPct'), range(10, 90, 10), g.pct, pct);
  if (g.mode === 'grow')
    rows =
      numberMenu('gap.from', t('metro.gapFrom'), range(0, 80, 10), g.from, pct) +
      numberMenu('gap.to', t('metro.gapTo'), range(g.from + 10, 90, 10), g.to, pct) +
      numberMenu('gap.minutes', t('metro.gapMinutes'), GROW_MINUTES.slice(), g.minutes, (n) =>
        t('metro.minutesN', { n }),
      );
  if (rows) html += `<div class="metro-rows">${rows}</div>`;
  return html + `<p class="mhint">${esc(t('metro.gapHint'))}</p>`;
}

/**
 * Tempo ramp page: switch, target, step, bars per step, end, summary.
 * @returns {string}
 */
function rampBody() {
  const r = M.s.ramp;
  const up = r.to >= M.s.tempo;
  const html = `<ul class="mlist mchoices"><li><label class="mitem"><span class="mitem-lbl">${esc(t('metro.rampOn'))}<small>${esc(t('metro.rampOnHint'))}</small></span><input type="checkbox" class="switch" data-k="rampOn"${r.on ? ' checked' : ''}></label></li></ul>
<div class="metro-rows${r.on ? '' : ' dim'}">
<div class="mrow mrow-inline"><span class="mlbl">${esc(t('metro.rampFrom'))}</span><strong><span class="mglyph">${unitGlyph(M.s)}</span> ${M.s.tempo}</strong></div>
${numberMenu('ramp.to', t('metro.rampTo'), range(TEMPO_MIN, TEMPO_MAX), r.to)}
${numberMenu('ramp.step', t('metro.rampStep'), range(1, 20), r.step, (n) => (up ? '+' : '−') + n)}
${numberMenu('ramp.every', t('metro.rampEvery'), range(1, 16), r.every, (n) => t('metro.barsN', { n }))}
<label class="mrow mrow-inline"><span class="mlbl">${esc(t('metro.rampEnd'))}</span><select data-k="ramp.end">${RAMP_ENDS.map(
    (e) => `<option value="${e}"${e === r.end ? ' selected' : ''}>${esc(t('metro.rampEnds.' + e))}</option>`,
  ).join('')}</select></label>
</div>`;
  return (
    html +
    `<p class="mhint">${esc(t('metro.rampSummary', { a: M.s.tempo, b: r.to, bars: t('metro.barsN', { n: rampBars(M.s) }) }))}</p>`
  );
}

/**
 * Polyrhythm page: switch, hits, bars, sound, a level bar per hit, summary.
 * @returns {string}
 */
function polyBody() {
  const p = M.s.poly;
  const bars = p.levels
    .map((v, k) => barHtml(`data-mpolybar="${k}"`, v, t('metro.polyHitN', { n: k + 1, l: audible(v) })))
    .join('');
  const w = p.n <= 4 ? 44 : p.n <= 8 ? 32 : 20;
  return `<ul class="mlist mchoices"><li><label class="mitem"><span class="mitem-lbl">${esc(t('metro.polyOn'))}<small>${esc(t('metro.polyOnHint'))}</small></span><input type="checkbox" class="switch" data-k="polyOn"${p.on ? ' checked' : ''}></label></li></ul>
<div class="metro-rows${p.on ? '' : ' dim'}">
${numberMenu('poly.n', t('metro.polyN'), range(POLY_N_MIN, POLY_N_MAX), p.n)}
${numberMenu('poly.bars', t('metro.polyBars'), range(1, POLY_BARS_MAX), p.bars, (n) => t('metro.barsN', { n }))}
<label class="mrow mrow-inline"><span class="mlbl">${esc(t('metro.polySound'))}</span><select data-k="poly.sound">${SOUNDS.map(
    (k) => `<option value="${k}"${k === p.sound ? ' selected' : ''}>${esc(t('metro.sounds.' + k))}</option>`,
  ).join('')}</select></label>
</div>
<div class="mbars mpolybars${p.on ? '' : ' dim'}" style="--cw:${w}px">${bars}</div>
<p class="mhint">${esc(t('metro.polySummary', { n: p.n, bars: t('metro.barsN', { n: p.bars }), p: M.s.num * p.bars, r: polyRatio(M.s) }))}</p>`;
}

/** Content of each sub-page. */
export const PAGE_BODIES = {
  meter: meterBody,
  subdiv: subdivBody,
  sound: soundBody,
  jazz: jazzBody,
  poly: polyBody,
  gap: gapBody,
  ramp: rampBody,
  options: optionsBody,
};

/**
 * Swing value as shown: "straight", "triplet" or a percentage.
 * @param {number} v
 * @returns {string}
 */
export function swingLabel(v) {
  if (v <= SWING_MIN) return t('metro.swingStraight');
  if (v === 67) return t('metro.swingTriplet');
  if (v === SWING_DOTTED) return t('metro.swingDotted');
  return t('metro.swingValue', { n: v });
}

/**
 * Short description of a preset: tempo, time signature, jazz mode.
 * @param {Object} p Settings (or the stored part of them).
 * @returns {string}
 */
function presetSummary(p) {
  const ps = sanitizeMetro(p);
  const jazz =
    ps.jazz === '24' ? ' · ' + t('metro.jazz24') : ps.jazz === 'once' ? ' · ' + t('metro.jazzOnce') : '';
  return `${unitGlyph(ps)} ${ps.tempo} · ${meterLabel(ps)}${jazz}`;
}

/**
 * Preset page.
 * @returns {string}
 */
export function presetsHtml() {
  const rows = M.presets
    .map((p) => {
      if (p.id === M.editing)
        return `<li class="mpreset"><form class="mp-form" data-rename="${esc(p.id)}"><input type="text" name="name" maxlength="${PRESET_NAME_MAX}" value="${esc(p.name)}" aria-label="${esc(t('metro.presetName'))}" required><button type="submit" class="btn primary">${esc(t('metro.ok'))}</button></form></li>`;
      return `<li class="mpreset"><button type="button" class="mp-load" data-load="${esc(p.id)}"><span>${esc(p.name)}</span><small>${esc(presetSummary(p.s))}</small></button><button type="button" class="btn icon-btn" data-edit="${esc(p.id)}" aria-label="${esc(t('metro.presetRename'))}">&#9998;</button><button type="button" class="btn icon-btn" data-del="${esc(p.id)}" aria-label="${esc(t('metro.presetDelete'))}">&#x2715;</button></li>`;
    })
    .join('');
  const full = M.presets.length >= PRESETS_MAX;
  return pageHtml(
    'presets',
    `${lists.tabsHtml('presets')}
<form class="mp-form" id="mpSave"><input type="text" name="name" maxlength="${PRESET_NAME_MAX}" placeholder="${esc(t('metro.presetName'))}" aria-label="${esc(t('metro.presetName'))}"${full ? ' disabled' : ''}><button type="submit" class="btn primary"${full ? ' disabled' : ''}>${esc(t('metro.presetSave'))}</button></form>
<p class="mhint">${esc(t('metro.presetCurrent', { s: presetSummary(M.s) }))}</p>
${rows ? `<ul class="mpresets">${rows}</ul>` : `<p class="mhint">${esc(t('metro.presetEmpty'))}</p>`}`,
  );
}

/**
 * Pulse levels to edit: the stored ones, or the pattern of the jazz mode
 * (which is then turned off: its pattern becomes the starting point; its
 * silent pulses come back at 3).
 * @returns {Array.<number>}
 */
export function editableLevels() {
  if (M.s.jazz === 'off') return M.s.levels.slice();
  return pulseLevels(M.s).map((v) => (v > 0 ? v : -3));
}
