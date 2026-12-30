/**
 * @module ui/metronome
 * @description
 * **Metronome** interface (2.11; pared-down layout 2.13), reachable from
 * every screen.
 *
 * - The ♩ button of each screen header ({@link module:ui/common.metroButton|metroButton})
 *   opens a full-height **sheet** over the current screen. It is an overlay,
 *   not a screen: Android's back button closes it and the screen under it is
 *   left as it was ({@link module:ui/nav.openOverlay|openOverlay}).
 * - The main page (2.42) holds on one screen, without scrolling: the
 *   **dial** ({@link module:metronome/dial|metronome/dial}), one line per
 *   practice tool that is on, four **tiles** (time signature, subdivision,
 *   sound, practice tools) and the bottom bar. A tile shows its current value
 *   and opens a **sub-page**: a panel between the beats and the bottom bar,
 *   so that the tempo and Start stay in reach. A sub-page has its own history entry: Android's
 *   back button returns to the main page.
 * - A series of time signatures (2.54): its lines are under the dial, which shows
 *   the one playing; the page of the time signature sets the one chosen
 *   ({@link module:ui/metronome/series|ui/metronome/series}).
 * - On a wide screen (2.44), the dial stays on the left and the pages open in
 *   a panel on the right, the time signature first.
 * - Collapsed while playing, the metronome becomes a **mini-bar** at the
 *   bottom of every screen (above an open palette): beat lights, tempo − +,
 *   stop, expand. Its height is reserved (`--metro-h`) so it never hides
 *   content.
 *
 * On the dial, a tap on a pulse switches it on or off, sliding away from the
 * center or towards it sets its level. In the middle, dragging up or down
 * changes the tempo (the header shows it, since the finger hides the number),
 * a tap on the number above or below goes there, a tap on the tempo itself
 * is a tap-tempo tap. − + in the bottom bar: held, steps of 5.
 *
 * Settings are remembered (`meta.metro`), as are the presets
 * (`meta.metroPresets`) and the lists of presets (`meta.metroLists`, 2.23,
 * {@link module:ui/metronome/lists|ui/metronome/lists}). What to play is computed by
 * {@link module:metronome|metronome}, played by {@link module:metro-engine|metro-engine}.
 *
 * ## Notes, blocks and practice items (2.15, 2.16)
 *
 * - The metronome button of a staff or chart block sets the tempo, time
 *   signature and swing of that block ({@link module:metronome.fromBlock|fromBlock}).
 * - The main page offers to save the settings in what the screen under the
 *   sheet shows: the note (`note.metro`), or the item of a practice session.
 *   Screens declare it with {@link registerMetroTarget}. Opened again from
 *   that note later, the settings are loaded; a session loads each item's.
 * - A banner says so, with Undo (the settings from before).
 *
 * While playing and visible, the lights follow the audio clock; the
 * vibration and flash options fire on audible beats; the "keep the screen on"
 * option holds a Wake Lock.
 *
 * ## Files
 *
 * `store` (shared state, elements, hooks), `settings`, `sheet`, `pages` (main
 * page), `panels` (sub-pages), `series`, `targets`, `display`, `events`, `lists`; this index wires them together
 * and holds what other screens use.
 */
import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import { applyPreset, meterLabel, presetPart, sameAsStored, withGrouping } from '../../metronome.js';
import { setMeta } from '../../storage.js';
import { kick, paintLights, renderMini, syncWake } from './display.js';
import { onChange, onClick, onInput, onPointerDown, onSubmit, tap, toggleBar, togglePlay } from './events.js';
import { pageHtml } from './panels.js';
import { groupingViewHtml } from './grouping.js';
import { save, setTempo, update } from './settings.js';
import { openPage, openSheet, render, showLine } from './sheet.js';
import { M, hooks, listeners, mini, sheet, shown, views } from './store.js';
import { targetHtml } from './targets.js';

export { registerMetroTarget } from './targets.js';

hooks.render = render;
hooks.openSheet = openSheet;
hooks.showLine = showLine;
hooks.targetHtml = targetHtml;

for (const el of [sheet, mini]) el.addEventListener('click', onClick);
sheet.addEventListener('submit', onSubmit);
sheet.addEventListener('input', onInput);
sheet.addEventListener('change', onChange);
sheet.addEventListener('pointerdown', onPointerDown);
sheet.addEventListener('keydown', (e) => {
  // The dial is drawn: its tempo and its pulses are buttons for the keyboard too.
  const el = /** @type {HTMLElement} */ (e.target);
  const drawn = el.id === 'mTempo' || !!el.closest('svg');
  if (!drawn || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  if (el.id === 'mTempo') tap();
  else if (el.dataset.mbar) toggleBar(el);
});

// The ♩ button of every screen header (headers are redrawn often).
document.addEventListener('click', (e) => {
  const tgt = /** @type {HTMLElement} */ (e.target);
  if (tgt.closest('[data-metro-open]')) openSheet(true);
  // The block buttons ([data-metro-block]) are handled by ui/block-click (2.33).
});

document.addEventListener('visibilitychange', () => {
  kick();
  syncWake();
});

/** Notes when the metronome stops, and at which tempo (practice history). */
function trackUse() {
  const running = engine.isRunning();
  if (M.wasRunning && !running) {
    M.stoppedAt = Date.now();
    M.stoppedTempo = M.liveTempo || M.s.tempo;
    M.line = 0; // it starts again on the first line
  }
  if (running && !M.wasRunning) M.liveTempo = M.s.tempo;
  M.wasRunning = running;
}

/**
 * Did the metronome play since `since`, and at which tempo (the one heard
 * last)?
 * @param {number} since Timestamp (ms).
 * @returns {{played: boolean, tempo: number}}
 */
export function metroUsage(since) {
  if (engine.isRunning()) return { played: true, tempo: M.liveTempo || M.s.tempo };
  return { played: M.stoppedAt >= since, tempo: M.stoppedTempo };
}

/**
 * Current settings and state.
 * @returns {{settings: module:metronome~MetroSettings, running: boolean}}
 */
export function metroNow() {
  return { settings: M.s, running: engine.isRunning() };
}

/**
 * Loads settings (preset part) without asking: a practice item's. While
 * playing, the metronome goes on with them.
 * @param {Object} part
 */
export function applyMetro(part) {
  if (sameAsStored(M.s, part)) return;
  M.s = applyPreset(M.s, { s: part });
  save();
  render();
}

/** Starts or stops the metronome. */
export function toggleMetro() {
  togglePlay();
}

/**
 * Changes the tempo by a step.
 * @param {number} d
 */
export function nudgeMetro(d) {
  setTempo(M.s.tempo + d);
}

/** Opens the sheet on its main page. */
export function openMetro() {
  openSheet(false);
}

/**
 * Edits a grouping kept elsewhere (an item of a program, 2.46): its settings
 * are loaded, the sheet opens on its page, and every change is given back at
 * once, until the sheet is closed. Without settings, starts from the current
 * ones.
 * @param {?Object} part Settings (preset part).
 * @param {string} name Where they are kept, as shown.
 * @param {function(Object)} keep Stores the settings (preset part).
 * @param {function()} done The sheet was closed.
 */
export function editGrouping(part, name, keep, done) {
  applyMetro(part || presetPart(withGrouping(M.s, { on: true })));
  M.keeper = name;
  let last = '';
  const store = () => {
    // Switched off meanwhile, it stays as it was: the item is a grouping.
    if (!M.s.grouping.on) return;
    const now = presetPart(M.s);
    if (JSON.stringify(now) === last) return;
    last = JSON.stringify(now);
    keep(now);
  };
  const unlisten = onMetroChange(store);
  hooks.onClose = () => {
    hooks.onClose = () => {};
    M.keeper = '';
    unlisten();
    done();
  };
  openSheet(false);
  M.tool = 'grouping';
  openPage('grouping');
}

/**
 * Shows the current grouping in an element of another screen (practice
 * session, 2.46), lit like the metronome itself. To call again when the
 * settings change ({@link onMetroChange}).
 * @param {HTMLElement} el
 */
export function showGrouping(el) {
  if (!views.has(el)) {
    views.clear(); // one screen at a time
    views.add(el);
    el.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.target).closest('[data-gview]'));
      if (b) update({ written: b.dataset.gview === 'rhythm' });
    });
  }
  const s = shown();
  const key = JSON.stringify([s.grouping, s.num, s.den, s.groups, s.swing, s.levels, s.jazz, s.written]);
  if (el.dataset.shown === key) return;
  el.dataset.shown = key;
  el.innerHTML = groupingViewHtml();
  paintLights(engine.position());
}

/** The screen that showed the grouping is left. */
export function hideGrouping() {
  views.clear();
}

/**
 * Lets the mini-bar show while playing, or not (a screen with its own
 * metronome controls).
 * @param {boolean} on
 */
export function setMiniAllowed(on) {
  M.miniAllowed = on;
  renderMini();
}

/**
 * Calls `fn` whenever the metronome changes (settings, start, stop).
 * @param {function()} fn
 * @returns {function()} Removes the listener.
 */
export function onMetroChange(fn) {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

lists.initLists({
  settings: () => M.s,
  presets: () => M.presets,
  show: (next) => {
    // The engine already plays these settings: shown and kept, not handed over again.
    M.s = next;
    setMeta({ metro: M.s });
  },
  render,
  openPage,
  switchPage: (page) => {
    M.view = page;
    render();
  },
  toMain: () => {
    if (M.view === 'main') return render();
    history.go(M.view === 'list' ? -2 : -1);
  },
  pageHtml,
});

engine.init({
  onChange: () => {
    lists.onEngineChange();
    trackUse();
    render();
    kick();
    syncWake();
  },
  meta: () => ({ title: t('metro.title'), artist: `${M.s.tempo} BPM · ${meterLabel(M.s)}` }),
  nudge: (d) => setTempo(M.s.tempo + d),
});

engine.configure(M.s);
