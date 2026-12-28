/**
 * @module ui/nav
 * @description
 * **Navigation between screens**: home (`list`), note (`note`), settings (`options`).
 *
 * ## Screen registry
 *
 * Each screen module registers at load time with
 * {@link module:ui/nav.registerScreen|registerScreen}; navigation then calls
 * the screen by name. This module therefore imports **no** screen: this is
 * what removed the circular imports from before 2.0 (the list view imported
 * the note, which imported the list…). Dependencies always go from screens
 * to `nav`, never the other way.
 *
 * ## Android back button
 *
 * Home is the root screen; note, settings and practice are "sub-screens".
 * Entering a sub-screen adds an entry to the browser history
 * (`history.pushState`) that remembers the screen. Android's back button
 * then fires a `popstate` event (listened to in `main.js`) that shows again
 * the screen stored in the previous entry (or home), instead of closing the
 * app.
 *
 * - {@link module:ui/nav.go|go} opens a top-level sub-screen; going from one
 *   sub-screen to another **replaces** the entry (`replaceState`).
 * - {@link module:ui/nav.goChild|goChild} opens a **child** screen (Rhythm in
 *   Practice): new entry, back returns to the parent.
 *
 * ## Leaving a screen (2.16)
 *
 * A screen may register a `leave` function, called whenever another screen
 * replaces it (button, Android back): the practice session uses it to record
 * the time spent on the current item.
 */

import { state } from './state.js';

/**
 * Screen render options.
 * @typedef {Object} RenderOptions
 * @property {boolean} [keepScroll] Keep the scroll position (re-render after a change).
 * @property {boolean} [focusTitle] Note screen: put the cursor in the title.
 */

/**
 * Screen render function. Returns `false` if the screen cannot be shown (a
 * note that disappeared, for example): we then fall back to home.
 * @typedef {function(RenderOptions): (boolean|void)} ScreenRenderer
 */

/** @type {Object.<string, ScreenRenderer>} */
const screens = {};

/** @type {Object.<string, function()>} */
const leaves = {};

/**
 * Screen names.
 * @typedef {'list'|'note'|'sheets'|'options'|'training'|'rhythm'|'gen'|'genPlay'|'rgrid'|'rgridPlay'|'scales'|'scalesPlay'|'ear'|'earQuiz'|'bass'|'bassRun'|'dict'|'dictQuiz'|'cad'|'cadCard'|'program'|'session'|'history'|'curve'|'transcription'} ScreenName
 */

/**
 * Registers a screen.
 * @param {ScreenName} name
 * @param {ScreenRenderer} fn
 * @param {function()} [leave] Called when another screen replaces this one.
 */
export function registerScreen(name, fn, leave) {
  screens[name] = fn;
  if (leave) leaves[name] = leave;
}

/**
 * Sets the screen shown, telling the previous one it is left.
 * @param {ScreenName} name
 * @param {string|null} id
 */
function setView(name, id) {
  const prev = state.view.name;
  if (prev !== name && leaves[prev]) leaves[prev]();
  state.view = { name, id };
}

/** Called after each screen is drawn (2.34.2: the notes on the side). */
const viewHooks = [];

/**
 * Calls a function after each screen is drawn.
 * @param {function(): void} fn
 */
export function onView(fn) {
  viewHooks.push(fn);
}

/**
 * Redraws the current screen (`state.view`).
 * @param {RenderOptions} [opts={}]
 */
export function renderScreen(opts = {}) {
  const fn = screens[state.view.name];
  if (!fn || fn(opts) === false) {
    state.view = { name: 'list', id: null };
    screens.list(opts);
  }
  viewHooks.forEach((h) => h());
}

/**
 * To be called when entering a top-level sub-screen.
 * @param {ScreenName} name
 * @param {string|null} id
 */
function enterSubView(name, id) {
  const entry = { inkline: 1, view: name, id };
  if (history.state && history.state.inkline) history.replaceState(entry, '');
  else history.pushState(entry, '');
}

/**
 * Shows a screen (without touching history).
 * @param {ScreenName} name
 * @param {string|null} id
 * @param {RenderOptions} opts
 */
function show(name, id, opts) {
  setView(name, id);
  state.activeId = null;
  state.sel = null;
  renderScreen(opts);
  window.scrollTo(0, 0);
}

/**
 * Opens a top-level sub-screen: history, state, render, back to top of page.
 * @param {ScreenName} name
 * @param {string|null} [id=null] Note to show (`note` screen).
 * @param {RenderOptions} [opts={}]
 */
export function go(name, id = null, opts = {}) {
  if (name !== 'list') enterSubView(name, id);
  show(name, id, opts);
}

/**
 * Opens a child screen of the current sub-screen: back will return to the parent.
 * @param {ScreenName} name
 * @param {string|null} [id=null] What the screen shows (a program, an item…).
 */
export function goChild(name, id = null) {
  history.pushState({ inkline: 1, view: name, id }, '');
  show(name, id, {});
}

/** Close functions of the open overlays (metronome sheet), newest last. */
const overlays = [];

/**
 * Opens an overlay drawn over the current screen (2.11): it gets its own
 * history entry, so Android's back button closes it and leaves the screen
 * under it as it was (no re-render, same scroll position).
 * @param {function()} close Hides the overlay.
 */
export function openOverlay(close) {
  history.pushState({ ...(history.state || {}), overlay: overlays.length + 1 }, '');
  overlays.push(close);
}

/**
 * Closes the newest overlay through history (the `popstate` calls its close
 * function).
 */
export function closeOverlay() {
  if (overlays.length) history.back();
}

/**
 * Android back button (`popstate`): shows again the screen stored in the
 * history entry we return to, or home.
 * @param {*} entry `history.state` after going back.
 */
export function onHistoryBack(entry) {
  if (overlays.length) {
    // `history.go(-n)` fires one event: close every overlay above the entry.
    const keep = entry && Number.isInteger(entry.overlay) ? entry.overlay : 0;
    do overlays.pop()();
    while (overlays.length > keep);
    return;
  }
  if (entry && entry.inkline && entry.view) show(entry.view, entry.id || null, {});
  else if (state.view.name !== 'list') showList();
}

/**
 * Opens a note.
 * @param {string} id
 * @param {boolean} [focusTitle] Put the cursor in the title.
 */
export function openNote(id, focusTitle) {
  go('note', id, { focusTitle });
}

/**
 * Shows home (without touching history).
 */
function showList() {
  setView('list', null);
  renderScreen();
  window.scrollTo(0, 0);
}

/**
 * A screen's "back" button: go back in history if an entry was added (the
 * `popstate` will show the previous screen), otherwise show home directly.
 */
export function backToList() {
  if (history.state && history.state.inkline) history.back();
  else showList();
}
