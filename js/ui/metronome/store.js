/**
 * @module ui/metronome/store
 * @description
 * Shared state of the metronome interface: settings shown, presets, current page, timers, the sheet, mini-bar and flash elements, and the hooks that let lower modules redraw without importing the sheet.
 * Part of {@link module:ui/metronome|ui/metronome}.
 */

import { getMeta } from '../../storage.js';
import { METRO_DEFAULTS, lineIn, lineView, sanitizeMetro } from '../../metronome.js';

/**
 * State of the interface, shared by the modules of the folder.
 * @type {{s: module:metronome~MetroSettings, presets: Array.<module:metronome~MetroPreset>, view: string, tool: string, editing: ?string, sel: ?{field: ('levels'|'subLevels'|'poly'), i: number}, taps: Array.<number>, sheetOpen: boolean, raf: number, lastK: ?number, wake: ?WakeLockSentinel, configTimer: number, banner: ?{text: string, prev: module:metronome~MetroSettings}, loadedFor: ?Object, stoppedAt: number, stoppedTempo: number, liveTempo: number, wasRunning: boolean, miniAllowed: boolean, pendingRestart: boolean, repeat: number, lastPolyK: ?number, lastClick: number, lastNote: number, keeper: string, line: number, pick: number, held: boolean}}
 */
export const M = {
  s: sanitizeMetro(getMeta().metro || METRO_DEFAULTS),
  presets: getMeta().metroPresets || [],
  /** Sheet page: `main`, a sub-page, `presets`, `lists` or `list` (2.23). */
  view: 'main',
  /** Practice tool shown last (page of the "Practice" tile). */
  tool: 'ramp',
  /** Level bar being edited in a sub-page (null: the first one). */
  sel: null,
  /** Preset being renamed (id). */
  editing: null,
  /** Tap tempo series (ms). */
  taps: [],
  sheetOpen: false,
  raf: 0,
  lastK: null,
  wake: null,
  configTimer: 0,
  /** Banner of the main page after settings were loaded: its text and the settings to go back to. */
  banner: null,
  /** Visit of a note (its `state.view` object) whose settings were already loaded or saved. */
  loadedFor: null,
  /** When the metronome last stopped (ms), and its tempo then (2.16). */
  stoppedAt: 0,
  stoppedTempo: 0,
  /** Tempo heard last while playing (follows a ramp). */
  liveTempo: 0,
  /** Was it playing at the last engine change? */
  wasRunning: false,
  /** The mini-bar may show (a session screen has its own controls). */
  miniAllowed: true,
  /** A change waiting for the throttled hand-over asks to start the session again. */
  pendingRestart: false,
  /** Timer of a held − or + button. */
  repeat: 0,
  /** Last polyrhythm hit lit. */
  lastPolyK: null,
  /** Last click of the subdivision lit. */
  lastClick: 0,
  /** Last note of the grouping lit. */
  lastNote: -1,
  /** Program that keeps every change made here (its name), while one of its groupings is edited (2.46). */
  keeper: '',
  /** Line of the series shown by the lights and the dial (2.54): the one playing. */
  line: 0,
  /** Line of the series being set. */
  pick: 0,
  /** A finger is on the sheet: the dial under it is not drawn again. */
  held: false,
};

/**
 * Settings of the line shown (all of them without a series).
 * @returns {module:metronome~MetroSettings}
 */
export const shown = () => lineView(M.s, M.line);

/**
 * Settings of the line being set (all of them without a series).
 * @returns {module:metronome~MetroSettings}
 */
export function picked() {
  M.pick = lineIn(M.s, M.pick);
  return lineView(M.s, M.pick);
}

/**
 * Elements of other screens that show the grouping (practice session, 2.46):
 * they are lit like the sheet.
 * @type {Set.<HTMLElement>}
 */
export const views = new Set();

/**
 * Functions of higher modules, set by the index: lower modules call them
 * without importing them (no import cycle).
 */
export const hooks = {
  /** Redraws the sheet and the mini-bar. */
  render: () => {},
  /** Opens the sheet. @param {boolean} [_fromHeader] */
  openSheet: (_fromHeader) => {},
  /** HTML of the "save in the note" line. @returns {string} */
  targetHtml: () => '',
  /** Shows another line of the series. @param {number} [_k] */
  showLine: (_k) => {},
  /** The sheet was closed. */
  onClose: () => {},
};

export const sheet = document.createElement('section');
sheet.id = 'metroSheet';
sheet.className = 'metro-sheet';
sheet.hidden = true;
sheet.setAttribute('role', 'dialog');
sheet.setAttribute('aria-modal', 'true');
export const mini = document.createElement('div');
mini.id = 'metroMini';
mini.className = 'metro-mini';
mini.hidden = true;
export const flashEl = document.createElement('div');
flashEl.className = 'metro-flash';
flashEl.setAttribute('aria-hidden', 'true');
document.body.append(sheet, mini, flashEl);

/** Subdivision → dictionary key suffix (keys cannot hold dots). */
export const SUB_KEYS = { none: 'none', 8: 's8', 3: 's3', 16: 's16', 5: 's5', 6: 's6', 7: 's7' };

/** Practice tools: pages of the "Practice" tile, in the order of their tabs. */
export const TOOLS = ['ramp', 'gap', 'poly', 'grouping'];

/**
 * Room for the dial and the settings side by side (2.44): a tablet, a
 * computer, a phone on its side. The same condition is in `css/metronome.css`.
 */
export const WIDE = window.matchMedia('(min-width: 700px), (min-width: 560px) and (max-height: 480px)');

/**
 * Is the metronome drawn in two columns?
 * @returns {boolean}
 */
export const isWide = () => WIDE.matches;

/** Tempo drag: pixels per BPM. */
export const DRAG_PX = 6;

/** Bar drag: pixels per level. */
export const LEVEL_PX = 14;

/** Movement (px) under which a press is a tap, not a drag. */
export const SLOP = 6;

/** @type {Array.<function()>} */
export const listeners = [];

/** Tells the screens that follow the metronome (practice session) that it changed. */
export function notify() {
  listeners.forEach((fn) => fn());
}
