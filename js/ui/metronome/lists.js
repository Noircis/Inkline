/**
 * @module ui/metronome/lists
 * @description
 * **Metronome lists** interface (2.23): presets played one after another.
 *
 * ```
 * ┌ ‹ Metronome            Presets ┐   ┌ ‹ Lists           Warm-up ✎ ┐
 * │ [ Presets | ▌Lists▐ ]          │   │ 1 Long tones   ♩ 60 · 4/4   │
 * │ Warm-up              ▶ ✎ ✕     │   │   [5 min ▾]        ↑ ↓ ✕    │
 * │ 4 steps · 18 min + ∞           │   │ 2 Scales       ♩ 80 · 4/4   │
 * │ [ + New list ]                 │   │   [32 bars ▾]      ↑ ↓ ✕    │
 * └────────────────────────────────┘   │ [ + Add a preset ]          │
 *                                      │ Pause between   [5 s ▾]     │
 * Main page, while a list is on:       │ At the end      [Stop ▾]    │
 * │ ◀  2/4  Scales   3:20   ▶   ✕ │   │ [ ▶ Play the list ]         │
 * │ ▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░ │   └─────────────────────────────┘
 * ```
 *
 * The lists are data of {@link module:metro-lists|metro-lists}; the engine
 * plays them ({@link module:metro-engine.playList|playList}). This module
 * draws the two pages (in the metronome sheet), the line of the main page
 * and the step of the mini-bar, and follows the step sounding: the settings
 * shown are the step's. It is wired into {@link module:ui/metronome|ui/metronome}
 * by {@link initLists}, which hands it what it needs from the sheet (no
 * import cycle).
 *
 * A list stays **armed** after it stops: Start plays it again from the step
 * where it stopped, from that step's start; ✕ leaves it, keeping the
 * settings of the step shown.
 */

import { t } from '../../i18n.js';
import { esc, uid } from '../../util.js';
import { getMeta, setMeta } from '../../storage.js';
import { unitGlyph, meterLabel, sanitizeMetro, applyPreset } from '../../metronome.js';
import {
  LISTS_MAX,
  STEPS_MAX,
  STEP_MINUTES,
  STEP_BARS,
  DURATION_KINDS,
  PAUSES,
  LIST_ENDS,
  LIST_NAME_MAX,
  newStep,
  stepPart,
  stepName,
  refreshCopies,
  moveStep,
  listPlan,
  listLength,
  cleanListName,
} from '../../metro-lists.js';
import * as engine from '../../metro-engine.js';
import { confirmTap } from '../common.js';
import { CHEVRON_DOWN, CHEVRON_UP, CROSS, PENCIL, PLAY, SKIP_BACK, SKIP_NEXT } from '../icons.js';

/**
 * What the sheet hands to this module.
 * @typedef {Object} ListsContext
 * @property {function(): module:metronome~MetroSettings} settings Current settings.
 * @property {function(): Array.<module:metronome~MetroPreset>} presets
 * @property {function(module:metronome~MetroSettings)} show Shows settings (the step's) without
 *   handing them to the engine, which already plays them.
 * @property {function()} render Redraws the sheet and the mini-bar.
 * @property {function(string)} openPage Opens a page of the sheet (with its history entry).
 * @property {function(string)} switchPage Shows another page in place (the Presets / Lists tabs).
 * @property {function()} toMain Back to the main page.
 * @property {function(string): string} pageHtml A sheet page: back button, title, content.
 */

/** @type {?ListsContext} */
let ctx = null;
/** @type {Array.<module:metro-lists~MetroList>} */
let lists = getMeta().metroLists || [];
/** List being edited (id), its name being typed, the preset picker open. */
let editId = null;
let renaming = false;
let picking = false;
/**
 * List armed on the main page, and the step shown.
 * @type {?{id: string, step: number}}
 */
let armed = null;
/** Step shown last while playing (to notice a change). */
let shownStep = -1;

/**
 * Connects the module to the sheet. Call once.
 * @param {ListsContext} c
 */
export function initLists(c) {
  ctx = c;
}

/** Saves the lists. */
function saveLists() {
  setMeta({ metroLists: lists });
}

/**
 * A list by id.
 * @param {?string} id
 * @returns {?module:metro-lists~MetroList}
 */
const byId = (id) => lists.find((l) => l.id === id) || null;

/**
 * Replaces a list.
 * @param {module:metro-lists~MetroList} next
 */
function putList(next) {
  lists = lists.map((l) => (l.id === next.id ? next : l));
  saveLists();
}

/**
 * Duration of a step, as shown: "5 min", "32 bars", "∞".
 * @param {module:metro-lists~StepDuration} d
 * @returns {string}
 */
function durationLabel(d) {
  if (d.kind === 'inf') return '∞';
  return d.kind === 'min' ? t('metro.minutesN', { n: d.n }) : t('metro.barsN', { n: d.n });
}

/**
 * Summary of a list: number of steps and total length.
 * @param {module:metro-lists~MetroList} l
 * @returns {string}
 */
function listSummary(l) {
  const len = listLength(l);
  const parts = [];
  if (len.minutes) parts.push(t('metro.minutesN', { n: len.minutes }));
  if (len.bars) parts.push(t('metro.barsN', { n: len.bars }));
  if (len.inf) parts.push('∞');
  return [t('lists.stepsN', { n: l.steps.length }), parts.join(' + ')].filter(Boolean).join(' · ');
}

/**
 * Tabs Presets / Lists, at the top of both pages.
 * @param {'presets'|'lists'} on
 * @returns {string}
 */
export function tabsHtml(on) {
  const tab = (v) =>
    `<button type="button" role="tab" data-ltab="${v}" aria-selected="${v === on}">${esc(t(v === 'presets' ? 'metro.presets' : 'lists.title'))}</button>`;
  return `<div class="seg mtabs" role="tablist">${tab('presets')}${tab('lists')}</div>`;
}

/**
 * Lists page.
 * @returns {string}
 */
export function listsPageHtml() {
  const rows = lists
    .map(
      (l) =>
        `<li class="mpreset"><button type="button" class="mp-load" data-lopen="${esc(l.id)}"><span>${esc(l.name)}</span><small>${esc(listSummary(l))}</small></button><button type="button" class="btn ghost icon-btn" data-lplay="${esc(l.id)}" aria-label="${esc(t('lists.playNamed', { name: l.name }))}"${l.steps.length ? '' : ' disabled'}>${PLAY}</button><button type="button" class="btn ghost icon-btn" data-ldel="${esc(l.id)}" aria-label="${esc(t('lists.delete'))}">${CROSS}</button></li>`,
    )
    .join('');
  const full = lists.length >= LISTS_MAX;
  return ctx.pageHtml(
    'presets',
    `${tabsHtml('lists')}
${rows ? `<ul class="mpresets">${rows}</ul>` : `<p class="mhint">${esc(t('lists.empty'))}</p>`}
<button type="button" class="btn wide" data-lnew${full ? ' disabled' : ''}>+ ${esc(t('lists.new'))}</button>
<p class="mhint">${esc(t('lists.hint'))}</p>`,
  );
}

/**
 * Menu of a step's duration: kind, then the number of minutes or bars.
 * @param {module:metro-lists~ListStep} st
 * @param {number} i
 * @returns {string}
 */
function durationMenus(st, i) {
  const kinds = DURATION_KINDS.map(
    (k) =>
      `<option value="${k}"${k === st.dur.kind ? ' selected' : ''}>${esc(t('lists.kinds.' + k))}</option>`,
  ).join('');
  let html = `<select data-lk="kind" data-i="${i}" aria-label="${esc(t('lists.duration'))}">${kinds}</select>`;
  if (st.dur.kind !== 'inf') {
    const values = st.dur.kind === 'min' ? STEP_MINUTES : STEP_BARS;
    html += `<select data-lk="n" data-i="${i}" aria-label="${esc(t('lists.duration'))}">${values
      .map((v) => `<option value="${v}"${v === st.dur.n ? ' selected' : ''}>${v}</option>`)
      .join('')}</select>`;
  }
  return html;
}

/**
 * Editor of a list.
 * @returns {string}
 */
export function listPageHtml() {
  const l = byId(editId);
  if (!l) return listsPageHtml();
  const presets = ctx.presets();
  const title = renaming
    ? `<form class="mp-form" data-lrename><input type="text" name="name" maxlength="${LIST_NAME_MAX}" value="${esc(l.name)}" aria-label="${esc(t('lists.name'))}" required><button type="submit" class="btn primary">${esc(t('metro.ok'))}</button></form>`
    : `<div class="ml-title"><h3>${esc(l.name)}</h3><button type="button" class="btn ghost icon-btn" data-lren aria-label="${esc(t('lists.rename'))}">${PENCIL}</button></div>`;
  const steps = l.steps
    .map((st, i) => {
      const ps = sanitizeMetro(stepPart(st, presets));
      const gone = !presets.some((p) => p.id === st.preset);
      return `<li class="ml-step"><div class="ml-step-top"><span class="ml-n">${i + 1}</span><span class="ml-name">${esc(stepName(st, presets))}${gone ? ` <small>(${esc(t('lists.presetGone'))})</small>` : ''}</span><span class="ml-meta">${esc(`${unitGlyph(ps)} ${ps.tempo} · ${meterLabel(ps)}`)}</span></div><div class="ml-step-bot">${durationMenus(st, i)}<button type="button" class="btn ghost icon-btn" data-lup="${i}" aria-label="${esc(t('common.moveUp'))}"${i ? '' : ' disabled'}>${CHEVRON_UP}</button><button type="button" class="btn ghost icon-btn" data-ldown="${i}" aria-label="${esc(t('common.moveDown'))}"${i < l.steps.length - 1 ? '' : ' disabled'}>${CHEVRON_DOWN}</button><button type="button" class="btn ghost icon-btn" data-lrm="${i}" aria-label="${esc(t('lists.removeStep'))}">${CROSS}</button></div></li>`;
    })
    .join('');
  const picker = picking
    ? presets.length
      ? `<ul class="mpresets ml-pick">${presets
          .map(
            (p) =>
              `<li class="mpreset"><button type="button" class="mp-load" data-ladd="${esc(p.id)}"><span>${esc(p.name)}</span></button></li>`,
          )
          .join('')}</ul>`
      : `<p class="mhint">${esc(t('lists.noPresets'))}</p>`
    : '';
  const full = l.steps.length >= STEPS_MAX;
  const select = (k, values, value, label) =>
    `<select data-lk="${k}">${values.map((v) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(label(v))}</option>`).join('')}</select>`;
  return ctx.pageHtml(
    'list',
    `${title}
${steps ? `<ol class="ml-steps">${steps}</ol>` : `<p class="mhint">${esc(t('lists.noSteps'))}</p>`}
<button type="button" class="btn wide" data-lpick aria-expanded="${picking}"${full ? ' disabled' : ''}>+ ${esc(t('lists.addPreset'))}</button>
${picker}
<div class="mcard">
<label class="mfield"><span class="mfield-lbl">${esc(t('lists.pause'))}</span>${select('pause', PAUSES, l.pause, (v) => (v ? t('lists.secondsN', { n: v }) : t('lists.noPause')))}</label>
<label class="mfield"><span class="mfield-lbl">${esc(t('lists.end'))}</span>${select('end', LIST_ENDS, l.end, (v) => t('lists.ends.' + v))}</label>
</div>
<button type="button" class="btn primary wide" data-lplay="${esc(l.id)}"${l.steps.length ? '' : ' disabled'}>${PLAY} ${esc(t('lists.play'))}</button>`,
  );
}

/**
 * Settings of a step of the armed list, the current display options kept.
 * @param {module:metro-lists~MetroList} l
 * @param {number} i
 * @returns {module:metronome~MetroSettings}
 */
function stepSettings(l, i) {
  return applyPreset(ctx.settings(), { s: stepPart(l.steps[i], ctx.presets()) });
}

/**
 * Arms a list on step `i` and shows its settings.
 * @param {module:metro-lists~MetroList} l
 * @param {number} i
 */
function arm(l, i) {
  armed = { id: l.id, step: i };
  ctx.show(stepSettings(l, i));
}

/**
 * Plays the armed list from its step (from that step's start).
 */
function playArmed() {
  const l = byId(armed && armed.id);
  if (!l || !l.steps.length) return;
  const fresh = refreshCopies(l, ctx.presets());
  putList(fresh);
  shownStep = armed.step;
  engine.playList(listPlan(fresh, ctx.presets(), ctx.settings(), armed.step));
}

/**
 * Start / Stop of the main page: the armed list if there is one.
 * @returns {boolean} Handled (a list is armed).
 */
export function togglePlayList() {
  if (!armed) return false;
  if (engine.isRunning()) engine.stop();
  else playArmed();
  return true;
}

/**
 * Line of the main page: ◀ step/steps name time ▶ ✕, and the progress of
 * the step.
 * @returns {string}
 */
export function lineHtml() {
  const l = byId(armed && armed.id);
  if (!l) return '';
  const st = l.steps[armed.step];
  if (!st) return '';
  const name = stepName(st, ctx.presets());
  return `<div class="ml-line" role="group" aria-label="${esc(t('lists.playing', { name: l.name }))}">
<div class="ml-line-row"><button type="button" class="btn icon-btn" data-lprev aria-label="${esc(t('lists.prev'))}">${SKIP_BACK}</button><span class="ml-pos" id="mlPos">${armed.step + 1}/${l.steps.length}</span><span class="ml-cur" id="mlCur">${esc(name)}</span><span class="ml-left" id="mlLeft">${esc(durationLabel(st.dur))}</span><button type="button" class="btn icon-btn" data-lnext aria-label="${esc(t('lists.next'))}">${SKIP_NEXT}</button><button type="button" class="btn icon-btn" data-lquit aria-label="${esc(t('lists.quit'))}">${CROSS}</button></div>
<div class="ml-progress" aria-hidden="true"><span id="mlFill"></span></div>
</div>`;
}

/**
 * Step shown in the mini-bar ("2/4"), or nothing.
 * @returns {string}
 */
export function miniStep() {
  const l = byId(armed && armed.id);
  return l ? `${armed.step + 1}/${l.steps.length}` : '';
}

/**
 * Seconds as "m:ss".
 * @param {number} sec
 * @returns {string}
 */
function clock(sec) {
  const v = Math.max(0, Math.ceil(sec));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
}

/**
 * Follows the engine while a list plays (called with each light): the step
 * sounding becomes the step shown, its settings shown; the time or bars left
 * and the progress are updated.
 * @param {?{bar: number, step: ?{seg: number, pause: boolean, elapsed: number}}} p Engine position.
 * @param {HTMLElement} sheet
 * @param {HTMLElement} mini
 */
export function tick(p, sheet, mini) {
  const l = byId(armed && armed.id);
  if (!l || !p || !p.step || !engine.listPlaying()) return;
  const { seg, pause, elapsed } = p.step;
  if (seg !== shownStep && l.steps[seg]) {
    shownStep = seg;
    armed.step = seg;
    ctx.show(stepSettings(l, seg));
    ctx.render();
    return;
  }
  const st = l.steps[seg];
  if (!st) return;
  let left = '';
  let share = 0;
  if (pause) {
    left = t('lists.nextIn', {
      name: stepName(st, ctx.presets()),
      n: Math.max(1, Math.ceil(l.pause - elapsed)),
    });
  } else if (st.dur.kind === 'min') {
    left = clock(st.dur.n * 60 - elapsed);
    share = elapsed / (st.dur.n * 60);
  } else if (st.dur.kind === 'bars') {
    left = t('lists.barOf', { n: Math.min(st.dur.n, p.bar + 1), of: st.dur.n });
    share = p.bar / st.dur.n;
  } else left = '∞';
  const el = sheet.querySelector('#mlLeft');
  if (el) el.textContent = left;
  const fill = /** @type {HTMLElement} */ (sheet.querySelector('#mlFill'));
  if (fill) fill.style.width = `${Math.round(100 * Math.min(1, share))}%`;
  const ms = mini.querySelector('.mm-step');
  if (ms) ms.textContent = `${seg + 1}/${l.steps.length}`;
}

/**
 * The engine started or stopped: after a stop, the list stays armed on the
 * step that was sounding (the first one after the end of the list).
 */
export function onEngineChange() {
  if (!armed || engine.isRunning()) return;
  const l = byId(armed.id);
  if (!l) {
    armed = null;
    return;
  }
  const i = engine.stoppedStep();
  armed.step = i >= 0 && i < l.steps.length ? i : 0;
  shownStep = -1;
}

/**
 * Taps on the list pages and the line of the main page.
 * @param {HTMLButtonElement} el
 * @returns {boolean} Handled.
 */
export function onListClick(el) {
  const d = el.dataset;
  const key = Object.keys(LIST_ACTIONS).find((k) => d[k] !== undefined);
  if (key) {
    LIST_ACTIONS[key](d[key], el);
    return true;
  }
  const l = byId(editId);
  const step = Object.keys(STEP_ACTIONS).find((k) => d[k] !== undefined);
  if (!l || !step) return false;
  STEP_ACTIONS[step](l, d[step]);
  ctx.render();
  return true;
}

/** Opens the editor of a list. @param {string} id @param {boolean} pick Preset picker open. */
function openEditor(id, pick) {
  editId = id;
  renaming = false;
  picking = pick;
  ctx.openPage('list');
}

/**
 * Buttons of the lists page and of the line of the list playing, by data
 * attribute (`data-lnew` → `lnew`): value of the attribute, button.
 * @type {Object.<string, function(string, HTMLElement)>}
 */
const LIST_ACTIONS = {
  ltab: (page) => ctx.switchPage(page),
  lnew: () => {
    const l = {
      id: uid(),
      name: t('lists.defaultName', { n: lists.length + 1 }),
      steps: [],
      pause: 0,
      end: 'stop',
    };
    lists = [...lists, l];
    saveLists();
    openEditor(l.id, true);
  },
  lopen: (id) => openEditor(id, false),
  ldel: (id, el) =>
    confirmTap(el, t('lists.deleteConfirm'), () => {
      lists = lists.filter((l) => l.id !== id);
      if (armed && armed.id === id) quit();
      saveLists();
      ctx.render();
    }),
  lplay: (id) => {
    const l = byId(id);
    if (!l || !l.steps.length) return;
    if (engine.isRunning()) engine.stop();
    arm(l, 0);
    playArmed();
    ctx.toMain(); // the main page shows the list
  },
  lprev: () => skip(-1),
  lnext: () => skip(1),
  lquit: () => {
    quit();
    ctx.render();
  },
};

/**
 * Buttons of the list editor, by data attribute: the list edited, value of
 * the attribute. The editor is drawn again after each.
 * @type {Object.<string, function(module:metro-lists~MetroList, string)>}
 */
const STEP_ACTIONS = {
  lren: () => (renaming = true),
  lpick: () => (picking = !picking),
  ladd: (l, id) => {
    const p = ctx.presets().find((x) => x.id === id);
    if (p && l.steps.length < STEPS_MAX) putList({ ...l, steps: [...l.steps, newStep(p)] });
    picking = false;
  },
  lup: (l, i) => putList(moveStep(l, Number(i), -1)),
  ldown: (l, i) => putList(moveStep(l, Number(i), 1)),
  lrm: (l, i) => putList({ ...l, steps: l.steps.filter((_, k) => k !== Number(i)) }),
};

/**
 * ◀ ▶ of the line: skip a step while playing, otherwise choose the step
 * to start from.
 * @param {number} dir
 */
function skip(dir) {
  if (engine.listPlaying()) return engine.skipList(dir);
  const l = byId(armed && armed.id);
  if (!l) return;
  arm(l, Math.max(0, Math.min(l.steps.length - 1, armed.step + dir)));
  ctx.render();
}

/** Leaves the armed list (the settings shown stay). */
function quit() {
  if (engine.listPlaying()) engine.stop();
  engine.clearList();
  armed = null;
  shownStep = -1;
}

/**
 * Menus of the list editor.
 * @param {HTMLSelectElement} el
 * @returns {boolean} Handled.
 */
export function onListChange(el) {
  const k = el.dataset.lk;
  const l = byId(editId);
  if (!k || !l) return false;
  if (k === 'pause') putList({ ...l, pause: Number(el.value) });
  else if (k === 'end') putList({ ...l, end: /** @type {'stop'|'loop'} */ (el.value) });
  else {
    const i = Number(el.dataset.i);
    const steps = l.steps.slice();
    const dur = { ...steps[i].dur };
    if (k === 'kind') {
      dur.kind = /** @type {'min'|'bars'|'inf'} */ (el.value);
      dur.n = dur.kind === 'min' ? 5 : dur.kind === 'bars' ? 16 : 0;
    } else dur.n = Number(el.value);
    steps[i] = { ...steps[i], dur };
    putList({ ...l, steps });
  }
  ctx.render();
  return true;
}

/**
 * Rename form of the list editor.
 * @param {HTMLFormElement} form
 * @returns {boolean} Handled.
 */
export function onListSubmit(form) {
  if (form.dataset.lrename === undefined) return false;
  const l = byId(editId);
  const name = cleanListName(/** @type {HTMLInputElement} */ (form.elements.namedItem('name')).value);
  if (l && name) putList({ ...l, name });
  renaming = false;
  ctx.render();
  return true;
}
