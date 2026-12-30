/**
 * @module ui/metronome/pages
 * @description
 * HTML of the main page: dial, practice tools that are on, tiles, bottom bar. The sub-pages are in {@link module:ui/metronome/panels|panels}.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import {
  LEVEL_MAX,
  SWING_MIN,
  dialSvg,
  gapByClick,
  groupHeads,
  grouped,
  heardLevels,
  polyRatio,
  swingApplies,
  tempoMarking,
  unitGlyph,
} from '../../metronome.js';
import { esc } from '../../util.js';
import { CHEVRON_DOWN, CHEVRON_RIGHT, PLAY, SAVED, STOP, TUNE } from '../icons.js';
import { phraseHtml, phraseText, scoreHtml, showsWritten, valueGlyph, viewChoice } from './grouping.js';
import { M, SUB_KEYS, TOOLS, isWide } from './store.js';
import { targetHtml } from './targets.js';

/**
 * Short value of a setting, shown on the main page.
 * @param {string} page
 * @returns {string}
 */
function rowValue(page) {
  switch (page) {
    case 'sound':
      return t('metro.sounds.' + M.s.sound);
    case 'gap':
      if (M.s.gap.mode === 'bars') return `${M.s.gap.on} + ${M.s.gap.off}`;
      if (M.s.gap.mode === 'random') return t('metro.pctN', { n: M.s.gap.pct });
      if (M.s.gap.mode === 'grow')
        return `${t('metro.pctN', { n: M.s.gap.from })} → ${t('metro.pctN', { n: M.s.gap.to })}`;
      return t('metro.gapModes.off');
    case 'ramp':
      return `${M.s.tempo} → ${M.s.ramp.to}`;
    case 'poly':
      return polyRatio(M.s);
    case 'grouping':
      return t('metro.groupOf', { a: M.s.grouping.heard.filter(Boolean).length, n: M.s.grouping.n });
    default:
      return '';
  }
}

/**
 * Tools of the "Practice" tile that are on.
 * @returns {Array.<string>} Pages of {@link TOOLS}.
 */
export function activeTools() {
  return TOOLS.filter((k) => (k === 'gap' ? M.s.gap.mode !== 'off' : M.s[k].on));
}

/**
 * The four tiles under the dial: what is set, and the way to change it.
 * @returns {string}
 */
function tilesHtml() {
  const tools = activeTools();
  const swung = swingApplies(M.s) && M.s.swing > SWING_MIN;
  // On a wide screen, the panel of one of them is always open.
  const wide = isWide();
  const shown = M.view === 'main' ? 'meter' : TOOLS.includes(M.view) ? 'work' : M.view;
  const tiles = [
    ['meter', `${M.s.num}/${M.s.den}`, M.s.jazz !== 'off'],
    [
      'subdiv',
      swung ? t('metro.swing') : t('metro.subTiles.' + SUB_KEYS[M.s.subdiv]),
      M.s.subdiv !== 'none' && !M.s.grouping.on,
    ],
    ['sound', rowValue('sound'), false],
    ['work', tools.length ? t('metro.activeN', { n: tools.length }) : t('metro.workNone'), tools.length > 0],
  ];
  return `<div class="mtiles">${tiles
    .map(
      ([p, v, act]) =>
        `<button type="button" class="mtile${act ? ' act' : ''}" data-page="${esc(p)}"${wide && p === shown ? ' aria-current="true"' : ''}><small class="mitem-lbl">${esc(t('metro.tiles.' + p))}</small><span class="mitem-val">${esc(v)}</span></button>`,
    )
    .join('')}</div>`;
}

/**
 * The practice tools that are on: their settings, and for a ramp and a
 * grouping how far they are. One has a line; several share it, so that the dial stays large. A tap
 * opens the page of the tool.
 * @returns {string}
 */
function toolsHtml() {
  const detail = {
    ramp: () =>
      `${M.s.ramp.to >= M.s.tempo ? '+' : '−'}${M.s.ramp.step} / ${t('metro.barsN', { n: M.s.ramp.every })}`,
    gap: () => t((gapByClick(M.s) ? 'metro.gapClickModes.' : 'metro.gapModes.') + M.s.gap.mode),
    poly: () => t('metro.sounds.' + M.s.poly.sound),
    grouping: () => phraseText(0),
  };
  const tools = activeTools();
  const html = tools
    .map(
      (k) =>
        `<div class="mctx"><button type="button" class="mctx-row" data-work="${k}"><span class="mctx-lbl">${esc(t('metro.page.' + k))} <small${k === 'grouping' ? ' id="mPhraseText" class="gphrase"' : ''}>${esc(detail[k]())}</small></span><span class="mitem-val">${esc(rowValue(k))}</span>${k === 'grouping' ? valueGlyph(M.s.grouping.value) : ''}${CHEVRON_RIGHT}</button>${k === 'ramp' ? '<span class="mramp-bar" aria-hidden="true"><span id="mRampFill"></span></span>' : k === 'grouping' ? phraseHtml() : ''}</div>`,
    )
    .join('');
  return html ? `<div class="mtoolrow${tools.length > 1 ? ' many' : ''}">${html}</div>` : '';
}

/**
 * Header: fold, title, tempo marking, options. During a drag, the tempo.
 * @returns {string}
 */
function headHtml() {
  const mark = esc(tempoMarking(M.s.tempo));
  return `<header class="metro-head"><button type="button" class="btn ghost icon-btn" data-m="close" aria-label="${esc(t('metro.collapse'))}">${CHEVRON_DOWN}</button><h2>${esc(t('metro.title'))}</h2><span class="grow"></span><span class="mt-mark" id="mMark">${mark}</span><button type="button" class="btn ghost icon-btn" data-page="options" aria-label="${esc(t('metro.page.options'))}">${TUNE}</button>
<div class="mlive" aria-hidden="true"><span class="mglyph">${unitGlyph(M.s)}</span><span class="mlive-val" id="mLive">${M.s.tempo}</span><span id="mLiveMark">${mark}</span></div></header>`;
}

/**
 * The beats as lights only.
 * @returns {string}
 */
export function lightsHtml() {
  const heads = grouped(M.s.den) ? groupHeads(M.s.groups) : [];
  const html = heardLevels(M.s)
    .map(
      (v, i) =>
        `<span class="mlight${v ? '' : ' off'}${i && heads.includes(i) ? ' head' : ''}" style="--lv:${v / LEVEL_MAX}"><span class="fill"></span></span>`,
    )
    .join('');
  return `<div class="mlights" id="mBeats" aria-hidden="true">${html}</div>`;
}

/**
 * The tempo without the dial: a drag changes it, a tap is a tap in time.
 * @returns {string}
 */
export function tempoHtml() {
  return `<div class="mtempo" id="mTempo" role="button" tabindex="0" aria-label="${esc(t('metro.tempoZone'))}"><span class="mglyph">${unitGlyph(M.s)}</span><span id="mTempoVal">${M.s.tempo}</span></div>`;
}

/**
 * While a grouping of a program is edited: every change is kept there (2.46).
 * @returns {string}
 */
export function keptHtml() {
  if (!M.keeper) return '';
  return `<p class="mkeep" role="status">&#10003; ${esc(t('metro.keptIn', { name: M.keeper }))}</p>`;
}

/**
 * The dial; or, for a grouping shown written, the beats, the tempo and the
 * rhythm (2.46).
 * @returns {string}
 */
function dialHtml() {
  if (M.s.grouping.on && showsWritten())
    return `<div class="mwritten">${lightsHtml()}${tempoHtml()}${scoreHtml()}</div>`;
  return `<div class="mdial">${dialSvg(M.s, {
    pulse: (n, l) => t('metro.pulseN', { n, l }),
    zone: t('metro.tempoZone'),
    poly: `${t('metro.polyLights')} ${M.s.poly.on ? polyRatio(M.s) : ''}`,
  })}</div>`;
}

/**
 * The dial, and what is going on: settings loaded, note, list, practice tools.
 * @returns {string}
 */
function stageHtml() {
  return `<div class="metro-stage">
${M.s.grouping.on ? viewChoice() : ''}
${dialHtml()}
${keptHtml()}
${M.banner ? `<div class="mbanner" role="status"><span>${esc(M.banner.text)}</span><button type="button" class="btn ghost" data-m="undo">${esc(t('metro.undo'))}</button></div>` : ''}
${targetHtml()}
${lists.lineHtml()}
${toolsHtml()}
</div>`;
}

/**
 * Main page on a phone: the dial, what is going on, the tiles, the bottom bar.
 * @returns {string}
 */
export function mainHtml() {
  return `<div class="metro-main">
${headHtml()}
${stageHtml()}
${tilesHtml()}
${dockHtml()}
</div>`;
}

/**
 * Every page on a wide screen (2.44): what is played on the left, always the
 * same; the tiles and a panel of settings on the right.
 * @param {string} panel HTML of the panel.
 * @returns {string}
 */
export function wideHtml(panel) {
  return `<div class="metro-main wide">
${headHtml()}
<div class="mleft">${stageHtml()}
${dockHtml()}</div>
<div class="mright">${tilesHtml()}
${panel}</div>
</div>`;
}

/**
 * The bottom bar: TAP, − and +, Start in the middle, the presets.
 * @returns {string}
 */
export function dockHtml() {
  const on = engine.isRunning();
  const step = (n) =>
    `<button type="button" class="btn mstep" data-step="${n}" aria-label="${esc(t('metro.stepN', { n: n > 0 ? '+' + n : String(n) }))}">${n > 0 ? '+' : '&minus;'}</button>`;
  return `<div class="mdock"><button type="button" class="btn mtap" data-m="tap">${esc(t('metro.tap'))}</button>${step(-1)}<button type="button" class="btn primary metro-play${on ? ' on' : ''}" data-m="play" aria-label="${esc(t(on ? 'metro.stop' : 'metro.start'))}">${on ? STOP : PLAY}</button>${step(1)}<button type="button" class="btn ghost mpre" data-m="presets">${SAVED}<small>${esc(t('metro.presets'))}</small></button></div>`;
}
