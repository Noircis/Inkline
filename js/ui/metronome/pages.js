/**
 * @module ui/metronome/pages
 * @description
 * HTML of the main page: dial, practice tools that are on, tiles, bottom bar. The sub-pages are in {@link module:ui/metronome/panels|panels}.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import { SWING_MIN, dialSvg, polyRatio, swingApplies, tempoMarking, unitGlyph } from '../../metronome.js';
import { esc } from '../../util.js';
import { CHEVRON_DOWN, CHEVRON_RIGHT, PLAY, SAVED, STOP, TUNE } from '../icons.js';
import { M, SUB_KEYS, TOOLS } from './store.js';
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
  const tiles = [
    ['meter', `${M.s.num}/${M.s.den}`, M.s.jazz !== 'off'],
    ['subdiv', swung ? t('metro.swing') : t('metro.subTiles.' + SUB_KEYS[M.s.subdiv]), M.s.subdiv !== 'none'],
    ['sound', rowValue('sound'), false],
    ['work', tools.length ? t('metro.activeN', { n: tools.length }) : t('metro.workNone'), tools.length > 0],
  ];
  return `<div class="mtiles">${tiles
    .map(
      ([p, v, act]) =>
        `<button type="button" class="mtile${act ? ' act' : ''}" data-page="${esc(p)}"><small class="mitem-lbl">${esc(t('metro.tiles.' + p))}</small><span class="mitem-val">${esc(v)}</span></button>`,
    )
    .join('')}</div>`;
}

/**
 * The practice tools that are on: their settings, and for a ramp how far it
 * is. One has a line; several share it, so that the dial stays large. A tap
 * opens the page of the tool.
 * @returns {string}
 */
function toolsHtml() {
  const detail = {
    ramp: () =>
      `${M.s.ramp.to >= M.s.tempo ? '+' : '−'}${M.s.ramp.step} / ${t('metro.barsN', { n: M.s.ramp.every })}`,
    gap: () => (M.s.gap.mode === 'off' ? '' : t('metro.gapModes.' + M.s.gap.mode)),
    poly: () => t('metro.sounds.' + M.s.poly.sound),
  };
  const tools = activeTools();
  const html = tools
    .map(
      (k) =>
        `<div class="mctx"><button type="button" class="mctx-row" data-work="${k}"><span class="mctx-lbl">${esc(t('metro.page.' + k))} <small>${esc(detail[k]())}</small></span><span class="mitem-val">${esc(rowValue(k))}</span>${CHEVRON_RIGHT}</button>${k === 'ramp' ? '<span class="mramp-bar" aria-hidden="true"><span id="mRampFill"></span></span>' : ''}</div>`,
    )
    .join('');
  return html ? `<div class="mtoolrow${tools.length > 1 ? ' many' : ''}">${html}</div>` : '';
}

/**
 * Main page: the dial, what is going on, the tiles, and the bottom bar.
 * @returns {string}
 */
export function mainHtml() {
  const mark = esc(tempoMarking(M.s.tempo));
  return `<div class="metro-main">
<header class="metro-head"><button type="button" class="btn ghost icon-btn" data-m="close" aria-label="${esc(t('metro.collapse'))}">${CHEVRON_DOWN}</button><h2>${esc(t('metro.title'))}</h2><span class="grow"></span><span class="mt-mark" id="mMark">${mark}</span><button type="button" class="btn ghost icon-btn" data-page="options" aria-label="${esc(t('metro.page.options'))}">${TUNE}</button>
<div class="mlive" aria-hidden="true"><span class="mglyph">${unitGlyph(M.s)}</span><span class="mlive-val" id="mLive">${M.s.tempo}</span><span id="mLiveMark">${mark}</span></div></header>
<div class="metro-stage">
<div class="mdial">${dialSvg(M.s, {
    pulse: (n, l) => t('metro.pulseN', { n, l }),
    zone: t('metro.tempoZone'),
    poly: `${t('metro.polyLights')} ${M.s.poly.on ? polyRatio(M.s) : ''}`,
  })}</div>
${M.banner ? `<div class="mbanner" role="status"><span>${esc(M.banner.text)}</span><button type="button" class="btn ghost" data-m="undo">${esc(t('metro.undo'))}</button></div>` : ''}
${targetHtml()}
${lists.lineHtml()}
${toolsHtml()}
</div>
${tilesHtml()}
${dockHtml()}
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
