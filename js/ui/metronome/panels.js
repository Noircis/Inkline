/**
 * @module ui/metronome/panels
 * @description
 * Sub-pages of the metronome (2.43): a panel between the beats and the
 * bottom bar, so that the tempo, the lights and Start stay in reach while
 * settings are changed. Time signature, subdivision, sound, practice tools
 * (ramp, silences, polyrhythm, grouping), options, presets.
 *
 * Volumes: a tap chooses a beat, a click or a hit (sliding it up or down
 * also sets its level), then five buttons set its level, from mute to loud.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as lists from './lists.js';
import { t } from '../../i18n.js';
import {
  DENS,
  GAP_MODES,
  GAP_PER,
  GROUP_BARS_MAX,
  GROUP_SIZES,
  GROUP_VALUES,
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
  barRows,
  canCountGroups,
  canTwoFour,
  gapByClick,
  groupChoices,
  groupHeads,
  grouped,
  groupingBlock,
  groupingCycle,
  groupingSwings,
  hasSeries,
  meterLabel,
  polyRatio,
  pulseLevels,
  rampBars,
  sanitizeMetro,
  seriesBars,
  subCount,
  subdivsFor,
  swingApplies,
  unitGlyph,
  wheelSvg,
} from '../../metronome.js';
import { esc } from '../../util.js';
import { CROSS, PENCIL } from '../icons.js';
import { scoreHtml, showsWritten, valueGlyph, viewChoice } from './grouping.js';
import { activeTools, dockHtml, keptHtml, lightsHtml, tempoHtml, wideHtml } from './pages.js';
import { editorHtml, eqHtml, kindHtml, lineChoiceHtml } from './series.js';
import { M, SUB_KEYS, TOOLS, isWide, picked } from './store.js';

// ---------- Frame ----------

/**
 * A sub-page: the beats and the tempo, the panel (title, close, content),
 * the bottom bar. On a wide screen, the panel is beside the dial.
 * @param {string} page
 * @param {string} body
 * @returns {string}
 */
export function pageHtml(page, body) {
  const tool = TOOLS.includes(page);
  // The main page of a wide screen shows the time signature: nothing to close.
  const close =
    M.view === 'main'
      ? ''
      : `<button type="button" class="btn ghost icon-btn" data-m="back" aria-label="${esc(t('metro.close'))}">${CROSS}</button>`;
  const panel = `<div class="mpanel">
<header class="metro-head"><h2>${esc(t('metro.page.' + (tool ? 'work' : page)))}</h2><span class="grow"></span>${close}</header>
<div class="mscroll">${keptHtml()}${tool ? toolTabs(page) : ''}
${body}</div>
</div>`;
  if (isWide()) return wideHtml(panel);
  return `<div class="metro-main sub">
<div class="mtop">${page === 'meter' ? pulsesHtml(true) : lightsHtml()}
${tempoHtml()}</div>
${panel}
${dockHtml()}
</div>`;
}

/**
 * Choice between the practice tools, at the top of their pages.
 * @param {string} on Tool shown.
 * @returns {string}
 */
function toolTabs(on) {
  const active = activeTools();
  return `<div class="seg mtabs mtools" role="tablist">${TOOLS.map(
    (k) =>
      `<button type="button" role="tab" data-wtab="${k}" aria-selected="${k === on}">${esc(t('metro.page.' + k))}${active.includes(k) ? '<i class="mon" aria-hidden="true"></i>' : ''}</button>`,
  ).join('')}</div>`;
}

// ---------- Pieces ----------

/**
 * A setting on one line: its name, its control.
 * @param {string} label
 * @param {string} control HTML.
 * @param {string} [hint='']
 * @returns {string}
 */
function field(label, control, hint = '') {
  return `<label class="mfield"><span class="mfield-lbl">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}</span>${control}</label>`;
}

/**
 * A setting on two lines: its name and its value, then its control.
 * @param {string} label
 * @param {string} control HTML.
 * @param {string} [value=''] HTML.
 * @returns {string}
 */
function block(label, control, value = '') {
  return `<div class="mblk"><div class="mblk-top"><span>${esc(label)}</span><span class="mblk-val">${value}</span></div>${control}</div>`;
}

/**
 * One choice among a few, as a segmented control or as chips.
 * @param {string} name Radio group name and `data-k`.
 * @param {Array.<{v: (string|number), label: string, aria: (string|undefined)}>} items
 * @param {?(string|number)} value Checked value.
 * @param {string} [cls='mseg'] `mseg` or `mchips`.
 * @returns {string}
 */
function choice(name, items, value, cls = 'mseg') {
  return `<div class="${cls}" role="radiogroup">${items
    .map(
      (x) =>
        `<label><input type="radio" name="${esc(name)}" data-k="${esc(name)}" value="${esc(x.v)}"${x.v === value ? ' checked' : ''}${x.aria ? ` aria-label="${esc(x.aria)}"` : ''}><span>${esc(x.label)}</span></label>`,
    )
    .join('')}</div>`;
}

/**
 * A list of choices, one checked (sound page).
 * @param {string} name Radio group name and `data-k`.
 * @param {Array.<{v: string, label: string}>} items
 * @param {string} value Checked value.
 * @returns {string}
 */
function choiceList(name, items, value) {
  return `<div class="mcard" role="radiogroup">${items
    .map((x) =>
      field(
        x.label,
        `<input type="radio" name="${esc(name)}" data-k="${esc(name)}" value="${esc(x.v)}"${x.v === value ? ' checked' : ''}>`,
      ),
    )
    .join('')}</div>`;
}

/**
 * A switch.
 * @param {string} k `data-k`.
 * @param {boolean} on
 * @returns {string}
 */
const switchHtml = (k, on) =>
  `<input type="checkbox" class="switch" data-k="${esc(k)}"${on ? ' checked' : ''}>`;

/**
 * A menu.
 * @param {string} k `data-k`.
 * @param {Array.<(string|number)>} values
 * @param {(string|number)} value Selected value.
 * @param {function(*): string} [fmt] Shown text of each value.
 * @param {string} [label] Accessible name, when it has no visible one.
 * @returns {string}
 */
function menu(k, values, value, fmt = String, label = '') {
  return `<select data-k="${esc(k)}"${label ? ` aria-label="${esc(label)}"` : ''}>${values
    .map((v) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(fmt(v))}</option>`)
    .join('')}</select>`;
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

// ---------- Volumes ----------

/**
 * Pulse levels to edit: the stored ones, or the pattern of the jazz mode
 * (which is then turned off: its pattern becomes the starting point; its
 * silent pulses come back at 3).
 * @returns {Array.<number>}
 */
export function editableLevels() {
  if (picked().jazz === 'off') return picked().levels.slice();
  return pulseLevels(picked()).map((v) => (v > 0 ? v : -3));
}

/**
 * Bar being edited: the one chosen on this page, else its first one.
 * @param {'levels'|'subLevels'|'poly'} dflt Field of the page.
 * @returns {{field: string, i: number}}
 */
function selection(dflt) {
  const sel = M.sel || { field: dflt, i: 0 };
  const n =
    sel.field === 'poly'
      ? picked().poly.n
      : sel.field === 'levels'
        ? picked().num
        : picked().subLevels.length;
  return sel.i < n ? sel : { field: dflt, i: 0 };
}

/**
 * One level bar: its fill shows the level (0 to 4). A muted bar keeps a
 * faint fill at the level it will come back to.
 * @param {string} attr `data-mbar="3"`…
 * @param {number} v Stored level (-4 to 4).
 * @param {string} label Accessible name.
 * @param {number} n Number written on it.
 * @param {boolean} sel It is the one being edited.
 * @param {string} [cls='']
 * @returns {string}
 */
function barHtml(attr, v, label, n, sel, cls = '') {
  return `<button type="button" class="mbar${cls}${v > 0 ? '' : ' off'}${sel ? ' sel' : ''}" ${attr} style="--lv:${Math.abs(v) / LEVEL_MAX}" aria-label="${esc(label)}" aria-pressed="${sel}"><span class="fill"></span><b>${n}</b></button>`;
}

/**
 * The pulses of the bar, by group, in rows a finger can use.
 * @param {boolean} lights They are the lights too (at the top of a phone).
 * @returns {string}
 */
function pulsesHtml(lights) {
  const levels = editableLevels();
  const sel = selection('levels').i;
  const rows = barRows(picked());
  const bar = (i) =>
    barHtml(
      `data-mbar="${i}"`,
      levels[i],
      t('metro.pulseN', { n: i + 1, l: audible(levels[i]) }),
      i + 1,
      i === sel,
    );
  return `<div class="mbars${grouped(picked().den) ? ' grouped' : ''}${rows.length > 1 ? ' many' : ''}"${lights ? ` id="mBeats" data-ln="${M.pick}"` : ''}>${rows
    .map(
      (r) =>
        `<div class="mbrow">${r.map((g) => `<div class="mgrp" style="--n:${g.length}">${g.map(bar).join('')}</div>`).join('')}</div>`,
    )
    .join('')}</div>`;
}

/**
 * The clicks of the subdivision, by pulse (the pulse itself first).
 * @returns {string}
 */
function clicksHtml() {
  const levels = editableLevels();
  const sel = selection('subLevels');
  const sc = subCount(picked().subdiv);
  const pulse = (i) => {
    let html = barHtml(
      `data-mbar="${i}" data-click="${i}.0"`,
      levels[i],
      t('metro.pulseN', { n: i + 1, l: audible(levels[i]) }),
      i + 1,
      sel.field === 'levels' && sel.i === i,
    );
    for (let k = 0; k < sc; k++) {
      const j = i * sc + k;
      const v = picked().subLevels[j];
      html += barHtml(
        `data-msubbar="${j}" data-click="${i}.${k + 1}"`,
        v,
        t('metro.subN', { k: k + 1, n: i + 1, l: audible(v) }),
        k + 2,
        sel.field === 'subLevels' && sel.i === j,
        ' small',
      );
    }
    return `<div class="mgrp" style="--n:${sc + 1}">${html}</div>`;
  };
  return `<div class="mbars grouped many mclicks${sc === 1 && picked().num % 2 === 0 ? ' pairs' : ''}" data-ln="${M.pick}">${range(
    0,
    picked().num - 1,
  )
    .map(pulse)
    .join('')}</div>`;
}

/**
 * The five levels of the bar being edited.
 * @param {'levels'|'subLevels'|'poly'} dflt Field of the page.
 * @param {string} pick Text saying what to tap.
 * @param {string} [bars=''] The bars, when they are in the panel.
 * @returns {string}
 */
function levelEditor(dflt, pick, bars = '') {
  const { field: f, i } = selection(dflt);
  const levels = f === 'levels' ? editableLevels() : f === 'poly' ? picked().poly.levels : picked().subLevels;
  const sc = subCount(picked().subdiv);
  const label =
    f === 'levels'
      ? t('metro.volPulse', { n: i + 1 })
      : f === 'poly'
        ? t('metro.volHit', { n: i + 1 })
        : t('metro.volClick', { k: (i % sc) + 2, n: Math.floor(i / sc) + 1 });
  const items = range(0, LEVEL_MAX).map((v) => ({
    v,
    label: v === 0 ? t('metro.mute') : v === LEVEL_MAX ? t('metro.loud') : String(v),
  }));
  return block(label, bars + choice('level', items, audible(levels[i])), esc(pick));
}

// ---------- Pages ----------

/**
 * Time signature: usual ones, any other, groups, what the tempo counts,
 * beats played, volume of each beat.
 * @returns {string}
 */
function meterBody() {
  // One chip per time signature; its other groupings are just below.
  const usual = SHORTCUTS.map((x, k) => ({ ...x, v: k, label: `${x.num}/${x.den}` })).filter(
    (x, k, all) => all.findIndex((y) => y.label === x.label) === k,
  );
  const cur = usual.find((x) => x.num === picked().num && x.den === picked().den);
  const series = hasSeries(M.s);
  let first = block(
    series ? t('metro.series.chosen', { m: `${picked().num}/${picked().den}` }) : t('metro.page.meter'),
    `${choice('shortcut', usual, cur ? cur.v : null, 'mchips')}<div class="mfrac">${menu('num', range(1, NUM_MAX), picked().num, String, t('metro.num'))}<b>/</b>${menu('den', DENS.slice(), picked().den, String, t('metro.den'))}</div>`,
  );
  const sel = selection('levels').i;
  if (grouped(picked().den)) {
    const key = picked().groups.join('+');
    const choices = groupChoices(picked().num, picked().den).map((g) => g.join('+'));
    if (!choices.includes(key)) choices.unshift(key);
    first += block(
      t('metro.groups'),
      choice(
        'groups',
        choices.map((c) => ({ v: c, label: c })),
        key,
        'mchips',
      ),
    );
    if (sel > 0)
      first += field(
        t('metro.cutN', { n: sel + 1 }),
        switchHtml('cut', groupHeads(picked().groups).includes(sel)),
      );
  }
  first += eqHtml();
  // In a series, the tempo counts the same note on every line.
  if (!series && canCountGroups(picked()))
    first += block(
      t('metro.tempoCounts'),
      choice(
        'unit',
        ['pulse', 'group'].map((u) => ({
          v: u,
          label: `${unitGlyph({ ...picked(), unit: /** @type {'pulse'|'group'} */ (u) })} ${t(u === 'group' ? 'metro.unitGroup' : 'metro.unitPulse')}`,
        })),
        picked().unit,
      ),
    );
  const modes = [
    { v: 'off', label: t('metro.jazzOff') },
    ...(canTwoFour(picked()) ? [{ v: '24', label: t('metro.jazz24') }] : []),
    { v: 'once', label: t('metro.jazzOne') },
  ];
  let second =
    levelEditor('levels', t('metro.pickPulse'), isWide() ? pulsesHtml(false) : '') +
    block(t('metro.played'), choice('jazz', modes, picked().jazz));
  if (picked().jazz === 'once')
    second += field(
      t('metro.onceBeat'),
      menu('onceBeat', range(0, picked().num - 1), picked().onceBeat, (i) => String(i + 1)),
      t('metro.onceHint'),
    );
  return `${kindHtml()}${editorHtml()}<div class="mcard">${first}</div><div class="mcard">${second}</div>`;
}

/**
 * Subdivision: clicks per beat, swing, volume of each click.
 * @returns {string}
 */
function subdivBody() {
  if (grouped(picked().den)) return `<p class="mhint mempty">${esc(t('metro.noSubdiv'))}</p>`;
  const items = subdivsFor(picked().den).map((k) => ({
    v: k,
    label: t('metro.subGlyphs.' + SUB_KEYS[k]),
    aria: t('metro.subs.' + SUB_KEYS[k]),
  }));
  let html = block(
    t('metro.subClicks'),
    choice('subdiv', items, picked().subdiv),
    esc(t('metro.subs.' + SUB_KEYS[picked().subdiv])),
  );
  if (swingApplies(picked())) html += swingBlock();
  if (picked().subdiv !== 'none')
    html += lineChoiceHtml() + levelEditor('subLevels', t('metro.pickClick'), clicksHtml());
  const paused = picked().grouping.on ? `<p class="mhint">${esc(t('metro.subPaused'))}</p>` : '';
  return `${paused}<div class="mcard">${html}</div>`;
}

/**
 * The swing slider: subdivision in eighths, grouping of eighths.
 * @returns {string}
 */
function swingBlock() {
  return block(
    t('metro.swing'),
    `<input type="range" min="${SWING_MIN}" max="${SWING_MAX}" step="1" data-k="swing" value="${picked().swing}" aria-label="${esc(t('metro.swing'))}">`,
    `<output id="mSwingVal">${esc(swingLabel(picked().swing))}</output>`,
  );
}

/**
 * Sound of the click.
 * @returns {string}
 */
function soundBody() {
  return choiceList(
    'sound',
    SOUNDS.map((k) => ({ v: k, label: t('metro.sounds.' + k) })),
    picked().sound,
  );
}

/**
 * Options: vibration, flash, screen on.
 * @returns {string}
 */
function optionsBody() {
  return `<div class="mcard">${['vibrate', 'flash', 'wake']
    .map((k) => field(t('metro.' + k), switchHtml(k, picked()[k]), t('metro.' + k + 'Hint')))
    .join('')}</div>`;
}

/**
 * Silences: the four modes, and the settings of the chosen one. Drawn at
 * random, they cut whole pulses or each click (2.53).
 * @returns {string}
 */
function gapBody() {
  const g = picked().gap;
  const pct = (n) => t('metro.pctN', { n });
  let html = block(
    t('metro.page.gap'),
    choice(
      'gapMode',
      GAP_MODES.map((m) => ({ v: m, label: t('metro.gapModes.' + m) })),
      g.mode,
    ),
  );
  if (g.mode === 'bars')
    html +=
      field(t('metro.gapOn'), menu('gap.on', range(1, 8), g.on)) +
      field(t('metro.gapOff'), menu('gap.off', range(1, 8), g.off));
  const drawn = g.mode === 'random' || g.mode === 'grow';
  if (drawn)
    html += block(
      t('metro.gapPer'),
      choice(
        'gapPer',
        GAP_PER.map((v) => ({ v, label: t('metro.gapPers.' + v) })),
        g.per || 'pulse',
      ) + (g.per && !gapByClick(M.s) ? `<p class="mhint">${esc(t('metro.gapNoSub'))}</p>` : ''),
    );
  if (g.mode === 'random')
    html += field(
      t(g.per ? 'metro.gapPctClick' : 'metro.gapPct'),
      menu('gap.pct', range(10, 90, 10), g.pct, pct),
    );
  if (g.mode === 'grow')
    html +=
      field(t('metro.gapFrom'), menu('gap.from', range(0, 80, 10), g.from, pct)) +
      field(t('metro.gapTo'), menu('gap.to', range(g.from + 10, 90, 10), g.to, pct)) +
      field(
        t('metro.gapMinutes'),
        menu('gap.minutes', GROW_MINUTES.slice(), g.minutes, (n) => t('metro.minutesN', { n })),
      );
  return `<div class="mcard">${html}</div><p class="mhint">${esc(t('metro.gapHint'))}</p>`;
}

/**
 * Tempo ramp: switch, target, step, bars per step, end, summary.
 * @returns {string}
 */
function rampBody() {
  const r = picked().ramp;
  const up = r.to >= picked().tempo;
  return `<div class="mcard${r.on ? '' : ' dim'}">${field(t('metro.rampOn'), switchHtml('rampOn', r.on), t('metro.rampOnHint', { n: picked().tempo }))}
${field(t('metro.rampTo'), menu('ramp.to', range(TEMPO_MIN, TEMPO_MAX), r.to))}
${field(
  t('metro.rampStep'),
  menu('ramp.step', range(1, 20), r.step, (n) => (up ? '+' : '−') + n),
)}
${field(
  t('metro.rampEvery'),
  menu('ramp.every', range(1, 16), r.every, (n) => t('metro.barsN', { n })),
)}
${field(
  t('metro.rampEnd'),
  menu('ramp.end', RAMP_ENDS.slice(), r.end, (e) => t('metro.rampEnds.' + e)),
)}</div>
<p class="mhint">${esc(t('metro.rampSummary', { a: picked().tempo, b: r.to, bars: t('metro.barsN', { n: rampBars(picked()) }) }))}</p>`;
}

/**
 * Polyrhythm: switch, hits, bars, sound, volume of each hit, summary.
 * @returns {string}
 */
function polyBody() {
  const p = picked().poly;
  const sel = selection('poly').i;
  const bars = p.levels
    .map((v, k) =>
      barHtml(
        `data-mpolybar="${k}"`,
        v,
        t('metro.polyHitN', { n: k + 1, l: audible(v) }),
        k + 1,
        k === sel,
        ' mhit',
      ),
    )
    .join('');
  return `<div class="mcard${p.on ? '' : ' dim'}">${field(t('metro.polyOn'), switchHtml('polyOn', p.on), t('metro.polyOnHint'))}
${field(t('metro.polyN'), menu('poly.n', range(POLY_N_MIN, POLY_N_MAX), p.n))}
${field(
  t('metro.polyBars'),
  menu('poly.bars', range(1, POLY_BARS_MAX), p.bars, (n) => t('metro.barsN', { n })),
)}
${field(
  t('metro.polySound'),
  menu('poly.sound', SOUNDS.slice(), p.sound, (k) => t('metro.sounds.' + k)),
)}
${levelEditor('poly', t('metro.pickHit'), `<div class="mbars many mclicks" id="mPoly">${bars}</div>`)}</div>
<p class="mhint">${esc(t('metro.polySummary', { n: p.n, bars: t('metro.barsN', { n: p.bars }), p: picked().num * p.bars, r: polyRatio(picked()) }))}</p>`;
}

/**
 * Grouping: what it looks like, value, notes of the group and those that
 * sound, bars of the phrase, accent, swing, sound, clicks of the beats.
 * @returns {string}
 */
function groupingBody() {
  const g = picked().grouping;
  const played = g.heard.filter(Boolean).length;
  // Over a series, the group starts again with each round.
  const series = hasSeries(M.s);
  const cycle = t('metro.barsN', { n: series ? seriesBars(M.s) : groupingCycle(picked()) });
  const sound = (k) => t('metro.sounds.' + k);
  const values = GROUP_VALUES.map(
    (v) =>
      `<label><input type="radio" name="grouping.value" data-k="grouping.value" value="${esc(v)}"${v === g.value ? ' checked' : ''} aria-label="${esc(t('metro.groupVals.' + v))}"><span>${valueGlyph(v)}</span></label>`,
  ).join('');
  // Only the first notes sound: their number is one of the choices.
  const inOrder = g.heard.lastIndexOf(true) === played - 1;
  const pads = g.heard
    .map(
      (on, i) =>
        `<button type="button" class="gpad${on ? '' : ' off'}${i === g.heard.indexOf(true) ? ' first' : ''}" data-gnote="${i}" aria-pressed="${on}" aria-label="${esc(t('metro.groupNoteN', { n: i + 1 }))}">${i + 1}</button>`,
    )
    .join('');
  const step = (d) =>
    `<button type="button" class="btn" data-gbars="${d}" aria-label="${esc(t(d > 0 ? 'metro.groupBarsMore' : 'metro.groupBarsLess'))}">${d > 0 ? '+' : '&minus;'}</button>`;
  const length = g.bars
    ? block(
        t('metro.groupBars'),
        `<div class="glen">${step(-1)}${menu('grouping.bars', range(1, GROUP_BARS_MAX), g.bars, String, t('metro.groupBars'))}${step(1)}</div>${choice(
          'groupBarsQuick',
          [4, 8, 12, 16, 32, 64].map((v) => ({ v, label: String(v) })),
          g.bars,
        )}`,
        esc(t('metro.groupBarsRange', { n: GROUP_BARS_MAX })),
      )
    : '';
  const fixed = series
    ? ''
    : `<div class="mcard">${field(
        t('metro.groupFixed'),
        switchHtml('groupFixed', g.bars > 0),
        g.bars
          ? t('metro.groupFixedOn', { bars: t('metro.barsN', { n: g.bars }) })
          : t('metro.groupFixedOff', { bars: cycle }),
      )}${length}</div>`;
  const written = showsWritten();
  // On a wide screen, the dial or the rhythm is already on the left.
  const see = isWide() ? '' : written ? scoreHtml() : wheelSvg(picked());
  const view = isWide() ? '' : block(t('metro.groupView'), viewChoice());
  const unwritten = groupingBlock(picked())
    ? ''
    : `<small>${esc(t(series ? 'metro.series.noWriting' : 'metro.groupNoWriting'))}</small>`;
  const add = M.keeper
    ? ''
    : `<button type="button" class="btn wide" data-m="toProgram">+ ${esc(t('metro.toProgram'))}</button>`;
  return `<div class="mcard">${field(t('metro.page.grouping'), switchHtml('groupingOn', g.on), t('metro.groupHint'))}
${view}
<div class="gsee${written ? ' col' : ''}">${see}<p><b>${esc(t('metro.groupOf', { a: played, n: g.n }))} · ${esc(t('metro.groupVals.' + g.value))}</b><small>${esc(t(series ? 'metro.series.group' : 'metro.groupCycle', { bars: cycle }))}</small>${unwritten}</p></div></div>
<div class="mcard">${block(t('metro.groupValue'), `<div class="mchips gvals" role="radiogroup">${values}</div>`, esc(t('metro.groupVals.' + g.value)))}
${block(
  t('metro.groupSize'),
  `<div class="gcount">${choice(
    'grouping.n',
    GROUP_SIZES.map((v) => ({ v, label: String(v) })),
    g.n,
  )}</div>`,
)}
${block(
  t('metro.groupPlayed'),
  `<div class="gcount">${choice(
    'groupCount',
    range(1, g.n).map((v) => ({ v, label: String(v) })),
    inOrder ? played : null,
  )}</div><div class="gpads">${pads}</div>`,
  esc(t('metro.groupPick')),
)}</div>
${fixed}
<div class="mcard">${field(t('metro.groupAccent'), switchHtml('grouping.stress', g.stress))}
${groupingSwings(picked()) ? swingBlock() : ''}
${field(t('metro.polySound'), menu('grouping.sound', SOUNDS.slice(), g.sound, sound))}
${field(t('metro.groupBeats'), switchHtml('grouping.pulses', g.pulses))}</div>
${add}
<p class="mhint">${esc(t('metro.groupNote'))}</p>`;
}

/** Content of each sub-page. */
export const PAGE_BODIES = {
  meter: meterBody,
  subdiv: subdivBody,
  sound: soundBody,
  poly: polyBody,
  gap: gapBody,
  ramp: rampBody,
  grouping: groupingBody,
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
 * Short description of a preset: tempo, time signature, jazz mode, grouping.
 * @param {Object} p Settings (or the stored part of them).
 * @returns {string}
 */
function presetSummary(p) {
  const ps = sanitizeMetro(p);
  const jazz =
    ps.jazz === '24' ? ' · ' + t('metro.jazz24') : ps.jazz === 'once' ? ' · ' + t('metro.jazzOnce') : '';
  const g = ps.grouping;
  const group = g.on ? ' · ' + t('metro.groupShort', { a: g.heard.filter(Boolean).length, n: g.n }) : '';
  return `${unitGlyph(ps)} ${ps.tempo} · ${meterLabel(ps)}${jazz}${group}`;
}

/**
 * Presets.
 * @returns {string}
 */
export function presetsHtml() {
  const rows = M.presets
    .map((p) => {
      if (p.id === M.editing)
        return `<li class="mpreset"><form class="mp-form" data-rename="${esc(p.id)}"><input type="text" name="name" maxlength="${PRESET_NAME_MAX}" value="${esc(p.name)}" aria-label="${esc(t('metro.presetName'))}" required><button type="submit" class="btn primary">${esc(t('metro.ok'))}</button></form></li>`;
      return `<li class="mpreset"><button type="button" class="mp-load" data-load="${esc(p.id)}"><span>${esc(p.name)}</span><small>${esc(presetSummary(p.s))}</small></button><button type="button" class="btn ghost icon-btn" data-edit="${esc(p.id)}" aria-label="${esc(t('metro.presetRename'))}">${PENCIL}</button><button type="button" class="btn ghost icon-btn" data-del="${esc(p.id)}" aria-label="${esc(t('metro.presetDelete'))}">${CROSS}</button></li>`;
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
