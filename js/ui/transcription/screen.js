/**
 * @module ui/transcription/screen
 * @description
 * **Where the video is shown** (2.50). A frame that moves in the page loads again: the video therefore has
 * one box, never moved, laid over an empty place that the editing table or the dock keeps for it
 * ({@link slotHtml}).
 *
 * YouTube asks that nothing covers its player and that nothing plays unseen: sheets open under it
 * (`--video-b`), and the video is paused as soon as something hides it ({@link isSeen}).
 */

const box = document.createElement('div');
box.className = 'tr-video';
box.hidden = true;
document.body.appendChild(box);

/** The box to put the player in. */
export const videoBox = () => box;

/** @returns {boolean} There is a video. */
const filled = () => !!box.firstChild;

/**
 * Place kept for the video, empty if there is none.
 * @returns {string}
 */
export const slotHtml = () => (filled() ? '<div class="tr-slot" data-slot></div>' : '');

/** The place on the screen now. */
const slot = () =>
  /** @type {HTMLElement} */ (
    document.querySelector('.tr-dock:not([hidden]) [data-slot], .tr-table [data-slot]')
  );

/** Lays the video over its place. Called after each drawing, and when the window changes. */
export function placeVideo() {
  const el = filled() ? slot() : null;
  box.hidden = !el;
  document.documentElement.classList.toggle('has-video', !!el);
  if (!el) return;
  const r = el.getBoundingClientRect();
  const fixed = !!el.closest('.tr-dock');
  const set = (name, value) => box.style.setProperty(name, value);
  set('position', fixed ? 'fixed' : 'absolute');
  set('top', `${r.top + (fixed ? 0 : scrollY)}px`);
  set('left', `${r.left + (fixed ? 0 : scrollX)}px`);
  set('width', `${r.width}px`);
  set('height', `${r.height}px`);
  under();
  if (watched === el) return;
  sizes.disconnect();
  sizes.observe(el);
  watched = el;
}

/** The place may change without a drawing: the columns of a wide screen come after it. */
const sizes = new ResizeObserver(() => placeVideo());
/** @type {?HTMLElement} */
let watched = null;

/** Tells the sheets where the video ends. */
function under() {
  const bottom = Math.max(0, box.getBoundingClientRect().bottom);
  document.documentElement.style.setProperty('--video-b', `${bottom}px`);
}

/**
 * Can the video be seen? Its middle must be on the screen, with nothing over it.
 * @returns {boolean}
 */
export function isSeen() {
  if (box.hidden || document.hidden) return false;
  const r = box.getBoundingClientRect();
  return box.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
}

addEventListener('resize', placeVideo);
addEventListener('scroll', () => box.hidden || under(), { passive: true });
