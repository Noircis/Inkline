/**
 * @module ui/metronome/events
 * @description
 * Taps, drags and form changes of the sheet and of the mini-bar.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import {
  DIAL_STEP,
  GROUP_BARS_MAX,
  LEVEL_MAX,
  PRESETS_MAX,
  applyPreset,
  audible,
  beatsMuted,
  cleanPresetName,
  cutOrJoin,
  firstNotes,
  presetPart,
  pulseFill,
  pulseIsLow,
  sanitizeMetro,
  tapTempo,
  toggleGroupNote,
  toggleLevel,
  withGrouping,
  withGroups,
  withMeter,
  withPoly,
  withShortcut,
  withSharedSubdiv,
  withUnit,
} from '../../metronome.js';
import { setMeta } from '../../storage.js';
import { uid } from '../../util.js';
import { confirmTap } from '../common.js';
import { closeOverlay } from '../nav.js';
import { openAddTo } from '../practice/add-to.js';
import { groupingName } from '../practice/shared.js';
import { syncWake } from './display.js';
import { editableLevels, swingLabel } from './panels.js';
import {
  putBack,
  replace,
  replaceAll,
  save,
  savePresets,
  scheduleConfigure,
  setTempo,
  update,
} from './settings.js';
import { openSheet, render, showPage } from './sheet.js';
import { onSeriesChange, onSeriesClick, pick } from './series.js';
import { DRAG_PX, LEVEL_PX, M, SLOP, isWide, picked, sheet } from './store.js';
import { saveToTarget, target } from './targets.js';

/** Starts or stops the metronome. */
export function togglePlay() {
  if (lists.togglePlayList()) return;
  if (engine.isRunning()) engine.stop();
  else {
    engine.configure(M.s);
    engine.start();
  }
}

/**
 * Sets the level of a pulse, subdivision or polyrhythm bar.
 * @param {'levels'|'subLevels'|'poly'} field
 * @param {number} i
 * @param {function(number): number} fn New level from the current one.
 * @returns {Object} Patch for {@link update}.
 */
function levelPatch(field, i, fn) {
  const arr =
    field === 'levels'
      ? editableLevels()
      : field === 'poly'
        ? picked().poly.levels.slice()
        : picked().subLevels.slice();
  arr[i] = fn(arr[i]);
  if (field === 'poly') return { poly: { ...picked().poly, levels: arr } };
  return field === 'levels' ? { levels: arr, jazz: 'off' } : { subLevels: arr };
}

/**
 * Which levels a bar sets, and its index.
 * @param {HTMLElement} bar
 * @returns {{field: ('levels'|'subLevels'|'poly'), i: number}}
 */
function barTarget(bar) {
  const d = bar.dataset;
  if (d.mbar !== undefined) return { field: 'levels', i: Number(d.mbar) };
  if (d.mpolybar !== undefined) return { field: 'poly', i: Number(d.mpolybar) };
  return { field: 'subLevels', i: Number(d.msubbar) };
}

/**
 * Current level of a bar.
 * @param {{field: ('levels'|'subLevels'|'poly'), i: number}} tg
 * @returns {number}
 */
function barLevel(tg) {
  if (tg.field === 'levels') return editableLevels()[tg.i];
  return tg.field === 'poly' ? picked().poly.levels[tg.i] : picked().subLevels[tg.i];
}

/**
 * Switches a bar on or off (it keeps its level). When the grouping plays
 * without the beats, it brings them back.
 * @param {HTMLElement} bar
 */
export function toggleBar(bar) {
  onShownLine(bar);
  if (beatsMuted(picked())) return replace(withGrouping(picked(), { pulses: true }));
  const tg = barTarget(bar);
  update(levelPatch(tg.field, tg.i, toggleLevel));
}

/**
 * On the dial, one sets the line it shows.
 * @param {HTMLElement} el
 */
function onShownLine(el) {
  if (el.closest('.mdial')) M.pick = M.line;
}

/**
 * Chooses the bar to edit.
 * @param {HTMLElement} bar
 */
function selectBar(bar) {
  M.sel = barTarget(bar);
  render();
}

/**
 * Sets the level of the bar being edited. Muted, it keeps its level: it
 * comes back at it on the dial.
 * @param {number} lv 0 to 4.
 */
function setLevel(lv) {
  const { field, i } = M.sel || { field: PAGE_FIELDS[M.view] || 'levels', i: 0 };
  M.sel = { field, i };
  update(levelPatch(field, i, (v) => lv || (v > 0 ? -v : v)));
}

/** Levels edited by each page, before a bar is chosen. */
const PAGE_FIELDS = /** @type {Object.<string, ('levels'|'subLevels'|'poly')>} */ ({
  meter: 'levels',
  subdiv: 'subLevels',
  poly: 'poly',
});

/** Adds a tap to the tap tempo series. */
export function tap() {
  const r = tapTempo(M.taps, performance.now());
  M.taps = r.taps;
  for (const el of sheet.querySelectorAll('.mtap, #mTempo')) {
    el.classList.remove('hit');
    void (/** @type {HTMLElement} */ (el).offsetWidth); // restart the animation
    el.classList.add('hit');
  }
  if (r.bpm) setTempo(r.bpm);
}

/**
 * Taps on the sheet and the mini-bar.
 * @param {MouseEvent} e
 */
export function onClick(e) {
  const el = /** @type {HTMLElement} */ (e.target).closest('button');
  if (!el || el.disabled) return;
  if (lists.onListClick(/** @type {HTMLButtonElement} */ (el))) return;
  const d = el.dataset;
  if (onSeriesClick(d)) return;
  if (d.sline) {
    // A line under the dial: its page.
    pick(Number(d.sline));
    return M.view === 'main' ? (isWide() ? render() : showPage('meter')) : showPage('meter');
  }
  // Pointer gestures (steps, TAP, bars) act on pointerdown; a click with
  // detail 0 comes from the keyboard.
  if (d.step) return e.detail === 0 && setTempo(M.s.tempo + Number(d.step));
  if (d.m === 'tap') return e.detail === 0 && tap();
  if (d.mbar !== undefined || d.msubbar !== undefined || d.mpolybar !== undefined)
    return e.detail === 0 && selectBar(el);
  if (d.gnote) return replace(toggleGroupNote(picked(), Number(d.gnote)));
  if (d.gview) return update({ written: d.gview === 'rhythm' });
  if (d.m === 'toProgram') return openAddTo({ metro: presetPart(M.s), title: groupingName(M.s) });
  if (d.gbars) return setGroupBars(picked().grouping.bars + Number(d.gbars));
  if (d.m === 'close' || d.m === 'back') return closeOverlay();
  if (d.m === 'open') return openSheet();
  if (d.m === 'play' || d.m === 'stop') return togglePlay();
  if (d.m === 'minus') return setTempo(M.s.tempo - 1);
  if (d.m === 'plus') return setTempo(M.s.tempo + 1);
  if (d.m === 'presets') return showPage('presets');
  if (d.m === 'undo' && M.banner) {
    M.s = M.banner.prev;
    M.banner = null;
    save();
    return render();
  }
  if (d.m === 'targetSave') return saveToTarget();
  if (d.m === 'targetForget')
    return confirmTap(/** @type {HTMLButtonElement} */ (el), t('metro.noteForgetConfirm'), () => {
      const tg = target();
      if (!tg) return;
      tg.forget();
      render();
    });
  if (d.work || d.wtab) M.tool = d.work || d.wtab;
  if (d.wtab) {
    M.sel = null;
    M.view = M.tool; // same place in the history: back returns to the main page
    return render();
  }
  if (d.work || d.page === 'work') return showPage(M.tool);
  if (d.page) return showPage(d.page);
  if (d.load) {
    const p = M.presets.find((x) => x.id === d.load);
    if (p) {
      M.s = applyPreset(M.s, p);
      pick(0);
      save();
      closeOverlay(); // back to the main page
    }
    return;
  }
  if (d.edit) {
    M.editing = d.edit;
    render();
    /** @type {HTMLInputElement} */ (sheet.querySelector('[data-rename] input'))?.focus();
    return;
  }
  if (d.del)
    confirmTap(/** @type {HTMLButtonElement} */ (el), t('metro.presetDeleteConfirm'), () => {
      M.presets = M.presets.filter((x) => x.id !== d.del);
      savePresets();
      render();
    });
}

/**
 * Sets the bars of the phrase of the grouping, within the bounds.
 * @param {number} n
 */
function setGroupBars(n) {
  replace(withGrouping(picked(), { bars: Math.min(GROUP_BARS_MAX, Math.max(1, n)) }));
}

/**
 * Changes on the page of the grouping.
 * @param {string} k `data-k` of the control.
 * @param {HTMLInputElement} el
 * @returns {boolean} Done.
 */
function onGroupingChange(k, el) {
  const s = picked();
  const set = (patch) => {
    replace(withGrouping(s, patch));
    return true;
  };
  switch (k) {
    case 'groupingOn':
      return set({ on: el.checked });
    case 'grouping.value':
    case 'grouping.sound':
      return set({ [k.slice(9)]: el.value });
    case 'grouping.stress':
    case 'grouping.pulses':
      return set({ [k.slice(9)]: el.checked });
    case 'grouping.n':
      return set({ n: Number(el.value) });
    case 'groupCount':
      return set({ heard: firstNotes(s.grouping.n, Number(el.value)) });
    case 'groupFixed':
      // A phrase of eight bars to start with; off, the natural cycle.
      return set({ bars: el.checked ? 8 : 0 });
    case 'grouping.bars':
    case 'groupBarsQuick':
      setGroupBars(Number(el.value));
      return true;
    default:
      return false;
  }
}

/**
 * Form submissions: save a preset, rename a preset.
 * @param {SubmitEvent} e
 */
export function onSubmit(e) {
  e.preventDefault();
  const form = /** @type {HTMLFormElement} */ (e.target);
  if (lists.onListSubmit(form)) return;
  const name = cleanPresetName(/** @type {HTMLInputElement} */ (form.elements.namedItem('name')).value);
  if (!name) return;
  if (form.dataset.rename) {
    M.presets = M.presets.map((p) => (p.id === form.dataset.rename ? { ...p, name } : p));
    M.editing = null;
  } else {
    // Same name: the preset is updated instead of duplicated.
    const same = M.presets.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same) M.presets = M.presets.map((p) => (p === same ? { ...p, s: presetPart(M.s) } : p));
    else if (M.presets.length < PRESETS_MAX)
      M.presets = [...M.presets, { id: uid(), name, s: presetPart(M.s) }];
  }
  savePresets();
  render();
}

/**
 * Swing slider while moving (no redraw: the finger keeps the slider).
 * @param {Event} e
 */
export function onInput(e) {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (el.dataset.k !== 'swing') return;
  M.s = { ...M.s, swing: Number(el.value) };
  const out = sheet.querySelector('#mSwingVal');
  if (out) out.textContent = swingLabel(picked().swing);
  scheduleConfigure();
}

/**
 * Menus, choices, switches, end of a slider move: saved.
 * @param {Event} e
 */
export function onChange(e) {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (el.dataset.lk && lists.onListChange(/** @type {any} */ (el))) return;
  const k = el.dataset.k;
  if (k && (onSeriesChange(k, el) || onGroupingChange(k, el))) return;
  if (k === 'level') return setLevel(Number(el.value));
  if (k === 'cut') return replace(withGroups(picked(), cutOrJoin(picked().groups, M.sel.i)));
  if (k === 'subdiv') {
    M.sel = null;
    return replaceAll(withSharedSubdiv(M.s, el.value));
  }
  if (k === 'sound' || k === 'jazz') return update({ [k]: el.value });
  if (k === 'onceBeat') return update({ onceBeat: Number(el.value) });
  if (k === 'gapMode') return update({ gap: { ...picked().gap, mode: el.value } });
  if (k === 'gapPer') return update({ gap: { ...picked().gap, per: el.value } });
  if (k && k.startsWith('gap.')) return update({ gap: { ...picked().gap, [k.slice(4)]: Number(el.value) } });
  if (k === 'polyOn') return replace(withPoly(picked(), { on: el.checked }));
  if (k === 'poly.sound') return replace(withPoly(picked(), { sound: el.value }));
  if (k === 'poly.n' || k === 'poly.bars')
    return replace(withPoly(picked(), { [k.slice(5)]: Number(el.value) }));
  if (k === 'rampOn') return update({ ramp: { ...picked().ramp, on: el.checked } });
  if (k === 'ramp.end') return update({ ramp: { ...picked().ramp, end: el.value } });
  if (k && k.startsWith('ramp.'))
    return update({ ramp: { ...picked().ramp, [k.slice(5)]: Number(el.value) } });
  if (k === 'vibrate' || k === 'flash' || k === 'wake') {
    update({ [k]: el.checked });
    return syncWake();
  }
  if (k === 'num') return replace(withMeter(picked(), Number(el.value), picked().den));
  if (k === 'den') return replace(withMeter(picked(), picked().num, Number(el.value)));
  if (k === 'shortcut') return el.value !== '' && replace(withShortcut(picked(), Number(el.value)));
  if (k === 'groups') return replace(withGroups(picked(), el.value.split('+').map(Number)));
  if (k === 'unit') return replace(withUnit(picked(), /** @type {'pulse'|'group'} */ (el.value)));
  if (k === 'swing') save();
}

/**
 * Pointer down: TAP (on the press, more precise than the click), − and +
 * (a tap = 1, held = steps of 5), the tempo number (tap or drag), the bars.
 * @param {PointerEvent} e
 */
export function onPointerDown(e) {
  hold();
  const tgt = /** @type {HTMLElement} */ (e.target);
  if (tgt.closest('[data-m="tap"]')) return tap();
  const st = /** @type {HTMLElement} */ (tgt.closest('[data-step]'));
  if (st) return holdStep(Math.sign(Number(st.dataset.step)));
  const bar = /** @type {HTMLElement} */ (tgt.closest('[data-mbar], [data-msubbar], [data-mpolybar]'));
  if (bar) return bar.closest('svg') ? dragPulse(bar, e) : dragBar(bar, e);
  const zone = /** @type {HTMLElement} */ (tgt.closest('#mTempo'));
  if (zone) dragTempo(zone, e);
}

/** Until the finger leaves, what is under it is not drawn again. */
function hold() {
  M.held = true;
  const release = () => {
    M.held = false;
    window.removeEventListener('pointerup', release, true);
    window.removeEventListener('pointercancel', release, true);
  };
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);
}

/**
 * − or + held: one step right away, then steps of 5 while held.
 * @param {number} dir -1 or 1.
 */
function holdStep(dir) {
  setTempo(M.s.tempo + dir);
  const stopRepeat = () => {
    clearTimeout(M.repeat);
    M.repeat = 0;
    window.removeEventListener('pointerup', stopRepeat);
    window.removeEventListener('pointercancel', stopRepeat);
  };
  const again = () => {
    setTempo(M.s.tempo + 5 * dir);
    M.repeat = setTimeout(again, 220);
  };
  M.repeat = setTimeout(again, 450);
  window.addEventListener('pointerup', stopRepeat);
  window.addEventListener('pointercancel', stopRepeat);
}

/**
 * Bar gesture (sub-pages): a tap chooses the bar to edit; sliding up or down sets its
 * level, snapped to the steps 0 to 4 ({@link LEVEL_PX} px per step).
 * @param {HTMLElement} bar
 * @param {PointerEvent} e
 */
function dragBar(bar, e) {
  const { field, i } = barTarget(bar);
  const y0 = e.clientY;
  const start = audible(barLevel({ field, i }));
  let moved = false;
  bar.setPointerCapture(e.pointerId);
  const move = (ev) => {
    const dy = y0 - ev.clientY;
    if (!moved && Math.abs(dy) < SLOP) return;
    moved = true;
    const lv = Math.max(0, Math.min(LEVEL_MAX, start + Math.round(dy / LEVEL_PX)));
    putBack(sanitizeMetro({ ...picked(), ...levelPatch(field, i, () => lv) }));
    bar.style.setProperty('--lv', String(lv / LEVEL_MAX));
    bar.classList.toggle('off', lv === 0);
    M.sel = { field, i };
    scheduleConfigure();
  };
  const end = () => {
    bar.removeEventListener('pointermove', move);
    bar.removeEventListener('pointerup', end);
    bar.removeEventListener('pointercancel', end);
    if (moved) {
      save();
      render();
    } else selectBar(bar);
  };
  bar.addEventListener('pointermove', move);
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
}

/**
 * Gesture on a pulse of the dial: a tap switches it on or off; sliding away
 * from the center or towards it sets its level, as the fill goes.
 * @param {HTMLElement} el
 * @param {PointerEvent} e
 */
function dragPulse(el, e) {
  onShownLine(el);
  if (beatsMuted(picked())) return toggleBar(el);
  const { field, i } = barTarget(el);
  const box = el.closest('svg').getBoundingClientRect();
  // Direction from the center to the finger: the move is measured along it.
  const ux = e.clientX - box.x - box.width / 2;
  const uy = e.clientY - box.y - box.height / 2;
  const r = Math.hypot(ux, uy) || 1;
  const start = audible(barLevel({ field, i }));
  let moved = false;
  el.setPointerCapture(e.pointerId);
  const move = (ev) => {
    const d = ((ev.clientX - e.clientX) * ux + (ev.clientY - e.clientY) * uy) / r;
    if (!moved && Math.abs(d) < SLOP) return;
    moved = true;
    const lv = Math.max(0, Math.min(LEVEL_MAX, start + Math.round(d / LEVEL_PX)));
    putBack(sanitizeMetro({ ...picked(), ...levelPatch(field, i, () => lv) }));
    el.querySelector('.sf').setAttribute('d', pulseFill(picked(), i, lv));
    el.classList.toggle('off', lv === 0);
    el.classList.toggle('low', pulseIsLow(picked(), lv));
    scheduleConfigure();
  };
  const end = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    if (moved) {
      save();
      render();
    } else toggleBar(el);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

/**
 * Gesture in the middle of the dial: a drag changes the tempo, up = faster,
 * one BPM every {@link DRAG_PX} px (the header shows it, the finger hides the
 * number). A tap on the number above or below goes there; elsewhere it is a
 * tap-tempo tap (timed at the press).
 * @param {HTMLElement} zone
 * @param {PointerEvent} e
 */
function dragTempo(zone, e) {
  const y0 = e.clientY;
  const t0 = M.s.tempo;
  const pressed = performance.now();
  const box = zone.getBoundingClientRect();
  const side = (e.clientY - box.y) / box.height;
  const onDial = !!zone.querySelector('#mUp'); // not with a grouping: its spiral takes their place
  const jump = !onDial ? 0 : side < 0.27 ? DIAL_STEP : side > 0.73 ? -DIAL_STEP : 0;
  const head = sheet.querySelector('.metro-head');
  let moved = false;
  zone.setPointerCapture(e.pointerId);
  const move = (ev) => {
    if (!moved && Math.abs(y0 - ev.clientY) < SLOP) return;
    moved = true;
    zone.classList.add('drag');
    head.classList.add('drag');
    setTempo(t0 + Math.round((y0 - ev.clientY) / DRAG_PX), false);
  };
  const end = () => {
    zone.classList.remove('drag');
    head.classList.remove('drag');
    zone.removeEventListener('pointermove', move);
    zone.removeEventListener('pointerup', end);
    zone.removeEventListener('pointercancel', end);
    if (moved) setMeta({ metro: M.s });
    else if (jump) setTempo(M.s.tempo + jump);
    else {
      // Timed at the press, like the TAP button.
      const r = tapTempo(M.taps, pressed);
      M.taps = r.taps;
      if (r.bpm) setTempo(r.bpm);
    }
  };
  zone.addEventListener('pointermove', move);
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
}
