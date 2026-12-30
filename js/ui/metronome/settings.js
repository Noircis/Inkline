/**
 * @module ui/metronome/settings
 * @description
 * Changes to the settings: save and hand to the engine, tempo changes without a full redraw (drags, steps, tap), throttled hand-over to the engine, presets saved.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import * as engine from '../../metro-engine.js';
import {
  clampTempo,
  neighbours,
  noteGlyph,
  pulseSeconds,
  sanitizeMetro,
  tempoMarking,
  unitGlyph,
  withView,
} from '../../metronome.js';
import { setMeta } from '../../storage.js';
import { M, hooks, mini, notify, picked, sheet } from './store.js';

/** Saves the settings and hands them to the engine. */
export function save() {
  setMeta({ metro: M.s });
  engine.configure(M.s);
}

/**
 * Changes settings (those of the line being set, in a series), then redraws.
 * @param {Object} patch
 */
export function update(patch) {
  replace(sanitizeMetro({ ...picked(), ...patch }));
}

/**
 * Puts back settings derived from those of the line being set
 * ({@link module:ui/metronome/store.picked|picked}), without redrawing.
 * @param {module:metronome~MetroSettings} next
 */
export function putBack(next) {
  M.s = withView(M.s, M.pick, next);
}

/**
 * The same, then saves and redraws.
 * @param {module:metronome~MetroSettings} next
 */
export function replace(next) {
  replaceAll(withView(M.s, M.pick, next));
}

/**
 * Replaces all the settings, then saves and redraws.
 * @param {module:metronome~MetroSettings} next
 */
export function replaceAll(next) {
  M.s = next;
  save();
  hooks.render();
}

/**
 * Writes a tempo on the dial (with the ones around it) and in the header,
 * where it shows during a drag.
 * @param {number} v
 */
export function paintTempo(v) {
  const near = neighbours(v);
  const texts = {
    mTempoVal: v,
    mUp: near.up,
    mDown: near.down,
    mMark: tempoMarking(v),
    mLive: v,
    mLiveMark: tempoMarking(v),
  };
  for (const [id, text] of Object.entries(texts)) {
    const el = sheet.querySelector('#' + id);
    if (el) el.textContent = String(text);
  }
}

/**
 * Tempo of the line being set, in its own note: what its equivalence gives.
 * @returns {string} "♩ = 150".
 */
export function lineTempo() {
  const s = picked();
  return `${noteGlyph(1 / s.den)} = ${Math.round(600 / pulseSeconds(s)) / 10}`;
}

/**
 * Changes the tempo without redrawing everything (drag, steps, tap): only the
 * numbers change; the engine gets the new tempo at most every 60 ms.
 * @param {number} bpm
 * @param {boolean} [persist=true] Save now (false during a drag).
 */
export function setTempo(bpm, persist = true) {
  const v = clampTempo(bpm);
  if (v === M.s.tempo && !persist) return;
  M.s = { ...M.s, tempo: v };
  if (engine.isRunning() && !M.s.ramp.on) M.liveTempo = v;
  paintTempo(v);
  const mt = mini.querySelector('.mm-tempo');
  if (mt) mt.textContent = `${M.s.ramp.on ? '\u2934 ' : ''}${unitGlyph(M.s)} ${v}`;
  const line = sheet.querySelector('#mLineTempo');
  if (line) line.textContent = lineTempo();
  const here = sheet.querySelector('.mnote');
  if (here) here.outerHTML = hooks.targetHtml(); // saved / to update
  notify();
  // During a ramp, a tempo set by hand starts the ramp again from there.
  scheduleConfigure(M.s.ramp.on);
  if (persist) setMeta({ metro: M.s });
}

/**
 * Hands the settings to the engine, at most every 60 ms (drags, sliders).
 * @param {boolean} [restart=false] Start the session again (see {@link module:metro-engine.configure|configure}).
 */
export function scheduleConfigure(restart = false) {
  M.pendingRestart = M.pendingRestart || restart;
  if (M.configTimer) return;
  M.configTimer = setTimeout(() => {
    M.configTimer = 0;
    engine.configure(M.s, { restart: M.pendingRestart });
    M.pendingRestart = false;
  }, 60);
}

/** Saves the preset list. */
export function savePresets() {
  setMeta({ metroPresets: M.presets });
}
