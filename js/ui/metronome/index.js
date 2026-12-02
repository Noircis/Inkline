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
 * - The sheet shows only what is used every time; everything else is in
 *   **sub-pages** (time signature, subdivision, sound, jazz, options,
 *   presets), each opened from a row that shows its current value. A
 *   sub-page has its own history entry: Android's back button returns to the
 *   main page.
 * - Collapsed while playing, the metronome becomes a **mini-bar** at the
 *   bottom of every screen (above an open palette): beat lights, tempo − +,
 *   stop, expand. Its height is reserved (`--metro-h`) so it never hides
 *   content.
 *
 * ```
 * ┌ ⌄  Metronome                 ★ ┐
 * │   ▆ ▂ ▂ ▂                      │  bars = lights; tap: on/off, slide: level
 * │  (TAP)     ♩ = 120      [−][+] │  tap the number too; drag it up/down
 * │             Allegro            │  − + : hold for steps of 5
 * │  Time signature   7/8 2+2+3  › │
 * │  Subdivision      none       › │
 * │  Sound            Click      › │
 * │  Jazz             off        › │
 * │  Options                     › │
 * │        [  ▶  Start  ]          │  stuck to the bottom
 * ```
 *
 * TAP is small and outlined, away from the wide filled Start button, so the
 * two are never confused.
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
 * `store` (shared state, elements, hooks), `settings`, `sheet`, `pages`,
 * `targets`, `display`, `events`, `lists`; this index wires them together
 * and holds what other screens use.
 */
import * as engine from '../../metro-engine.js';
import * as lists from './lists.js';
import { t } from '../../i18n.js';
import { applyPreset, meterLabel, sameAsStored } from '../../metronome.js';
import { setMeta } from '../../storage.js';
import { kick, renderMini, syncWake } from './display.js';
import { onChange, onClick, onInput, onPointerDown, onSubmit, tap, togglePlay } from './events.js';
import { pageHtml } from './pages.js';
import { save, setTempo } from './settings.js';
import { openPage, openSheet, render } from './sheet.js';
import { M, hooks, listeners, mini, sheet } from './store.js';
import { openFromBlock, targetHtml } from './targets.js';

export { registerMetroTarget } from './targets.js';

hooks.render = render;
hooks.openSheet = openSheet;
hooks.targetHtml = targetHtml;

for (const el of [sheet, mini]) el.addEventListener('click', onClick);
sheet.addEventListener('submit', onSubmit);
sheet.addEventListener('input', onInput);
sheet.addEventListener('change', onChange);
sheet.addEventListener('pointerdown', onPointerDown);
sheet.addEventListener('keydown', (e) => {
  // The tempo number is a tap zone for the keyboard too.
  if (/** @type {HTMLElement} */ (e.target).id === 'mTempo' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    tap();
  }
});

// The ♩ button of every screen header (headers are redrawn often).
document.addEventListener('click', (e) => {
  const tgt = /** @type {HTMLElement} */ (e.target);
  if (tgt.closest('[data-metro-open]')) return openSheet(true);
  const blk = /** @type {HTMLElement} */ (tgt.closest('[data-metro-block]'));
  if (blk) openFromBlock(blk.dataset.metroBlock);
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
