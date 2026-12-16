/**
 * @module ui/staff-size
 * @description Size (zoom), spacing and measures per line of the staves (2.24),
 * chosen in Settings > Display. Since 2.39 the size is a zoom from 50 to 140 %, also changed
 * with a slider on the note and sheet screens ({@link module:ui/zoom|ui/zoom}); the four sizes
 * stored before (`staffSize`) are read as 85, 100, 120 and 140 %. The spacing and measures per line are a
 * {@link module:layout~LayoutFormat} ({@link staffFormat}): the render and the
 * hit testing must lay out with the same one.
 *
 * A staff is laid out narrower than its box, then drawn at the box's width
 * (`width: 100%` in CSS): everything is larger, and fewer measures fit on a
 * line, so nothing ever goes past the edge of the screen. Taps are read back
 * in layout units by dividing by the drawn scale ({@link drawnScale}).
 */
import { getMeta, setMeta } from '../storage.js';
import { formatOf } from '../layout.js';

/**
 * Zooms offered, in percent, smallest first (2.39). Below 100 %, more measures fit on a line.
 * @type {ReadonlyArray.<number>}
 */
export const ZOOMS = Object.freeze([50, 60, 70, 85, 100, 120, 140]);

/** Zoom of the sizes stored before 2.39. */
const LEGACY = { s: 85, l: 120, xl: 140 };

/**
 * Zoom chosen, in percent.
 * @returns {number}
 */
export function zoomPercent() {
  const m = getMeta();
  if (m.zoom && ZOOMS.includes(m.zoom)) return m.zoom;
  return LEGACY[m.staffSize] || 100;
}

/**
 * Changes the zoom of every staff.
 * @param {number} percent One of {@link ZOOMS}.
 */
export function setZoom(percent) {
  setMeta({ zoom: percent === 100 ? undefined : percent, staffSize: undefined });
}

/** Narrowest layout width (layout units). */
const MIN_W = 220;

/**
 * Zoom of the size chosen in Settings.
 * @returns {number}
 */
export function staffZoom() {
  return zoomPercent() / 100;
}

/**
 * Layout width of a staff drawn in `el`.
 * @param {HTMLElement} el Box the staff fills.
 * @param {number} [extra=1] Extra zoom of the screen (practice screens read on a music stand).
 * @returns {number}
 */
export function staffWidth(el, extra = 1) {
  return Math.max(MIN_W, Math.round((el.clientWidth || 300) / (staffZoom() * extra)));
}

/**
 * Scale at which a staff of layout width `W` is drawn in `el` (screen pixels
 * per layout unit).
 * @param {HTMLElement} el
 * @param {number} W
 * @returns {number}
 */
export function drawnScale(el, W) {
  const svg = el.querySelector('svg');
  const w = svg ? svg.getBoundingClientRect().width : el.clientWidth;
  return w > 0 && W > 0 ? w / W : 1;
}

/**
 * Spacing and measures per line chosen in Settings.
 * @returns {module:layout~LayoutFormat}
 */
export function staffFormat() {
  return formatOf(getMeta());
}
