/**
 * @module ui/staff-size
 * @description Size, spacing and measures per line of the staves (2.24),
 * chosen in Settings > Display. The spacing and measures per line are a
 * {@link module:layout~LayoutFormat} ({@link staffFormat}): the render and the
 * hit testing must lay out with the same one.
 *
 * A staff is laid out narrower than its box, then drawn at the box's width
 * (`width: 100%` in CSS): everything is larger, and fewer measures fit on a
 * line, so nothing ever goes past the edge of the screen. Taps are read back
 * in layout units by dividing by the drawn scale ({@link drawnScale}).
 */
import { getMeta } from '../storage.js';
import { formatOf } from '../layout.js';

/**
 * Sizes offered, smallest first.
 * @type {ReadonlyArray.<{key: string, zoom: number}>}
 */
export const STAFF_SIZES = Object.freeze([
  Object.freeze({ key: 's', zoom: 0.85 }),
  Object.freeze({ key: 'm', zoom: 1 }),
  Object.freeze({ key: 'l', zoom: 1.2 }),
  Object.freeze({ key: 'xl', zoom: 1.4 }),
]);

/** Size used when none is chosen. */
export const STAFF_SIZE_DEFAULT = 'm';

/** Narrowest layout width (layout units). */
const MIN_W = 220;

/**
 * Zoom of the size chosen in Settings.
 * @returns {number}
 */
export function staffZoom() {
  const key = getMeta().staffSize || STAFF_SIZE_DEFAULT;
  const size = STAFF_SIZES.find((x) => x.key === key);
  return size ? size.zoom : 1;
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
