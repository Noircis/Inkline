/**
 * @module ui/icons
 * @description
 * SVG pictograms of the interface, as strings to insert into HTML. They are
 * colored with `currentColor` (they take the text color). The equivalent
 * Unicode characters (⚙, 📌) are not used: Android shows them as colored
 * emoji. Pure module (no DOM), usable in Node.
 */

/** Pin icon (SVG, colored with currentColor). */
export const PIN_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.5 2.5 21.5 8.5 19.4 9.3 15.9 12.8 16.3 17.6 14.6 19.3 10.4 15.1 4.6 20.9 3.1 20.9 3.1 19.4 8.9 13.6 4.7 9.4 6.4 7.7 11.2 8.1 14.7 4.6Z"/></svg>';

/** Gear icon (SVG: the ⚙ character would show as a colored emoji on Android). */
export const GEAR =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.84 10.41 L22.42 10.74 L22.42 13.26 L19.84 13.59 L18.67 16.42 L20.26 18.48 L18.48 20.26 L16.42 18.67 L13.59 19.84 L13.26 22.42 L10.74 22.42 L10.41 19.84 L7.58 18.67 L5.52 20.26 L3.74 18.48 L5.33 16.42 L4.16 13.59 L1.58 13.26 L1.58 10.74 L4.16 10.41 L5.33 7.58 L3.74 5.52 L5.52 3.74 L7.58 5.33 L10.41 4.16 L10.74 1.58 L13.26 1.58 L13.59 4.16 L16.42 5.33 L18.48 3.74 L20.26 5.52 L18.67 7.58 Z M15.4 12 A3.4 3.4 0 1 0 8.6 12 A3.4 3.4 0 1 0 15.4 12 Z"/></svg>';

/** Magnifier of the search field. */
export const LOUPE =
  '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13zM15.4 15.4 20 20"/></svg>';

/** Metronome (metronome button, 2.10; was the Practice button before). */
export const METRONOME =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" d="M9.2 3h5.6l4.2 18H5L9.2 3zM6.6 15h10.8M12 15l5.5-9.5"/></svg>';

/**
 * Practice (2.10): a loop arrow around a quarter note, practice is
 * repetition. Replaces the metronome on the Practice button.
 */
export const PRACTICE =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" d="M20.5 12a8.5 8.5 0 1 1-2.5-6M14.6 6H18V2.6M12.6 14V8.2"/><ellipse fill="currentColor" cx="10.6" cy="14.2" rx="2.1" ry="1.6" transform="rotate(-20 10.6 14.2)"/></svg>';

/**
 * Sheets library (2.37): a page with staff lines and a note, the score you read from.
 */
export const SHEETS =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" d="M6 2.8h9l4 4V21.2H6zM15 2.8v4h4M8.6 11h7.8M8.6 14h7.8M14.4 17.2V9.6"/><ellipse fill="currentColor" cx="12.6" cy="17.3" rx="2" ry="1.5" transform="rotate(-20 12.6 17.3)"/></svg>';

/**
 * A pictogram next to a word in a button (2.41): 18 px, outlined, 24-unit drawing.
 * @param {string} d Path data.
 * @returns {string}
 */
const outline = (d) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" d="${d}"/></svg>`;

/** Chevron up: open what is folded at the bottom of the screen. */
export const CHEVRON_UP = outline('M6 14.5l6-6 6 6');

/** Chevrons: fold the sheet, go on, go back. */
export const CHEVRON_DOWN = outline('M6 9.5l6 6 6-6');
export const CHEVRON_RIGHT = outline('M9 5l7 7-7 7');

/** Sliders: options of a screen. */
export const TUNE = outline('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4');

/** Lines and a note: presets and lists. */
export const SAVED = outline('M4 6h11M4 12h11M4 18h7M18 5v9M18 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z');

/** Previous and next step. */
export const SKIP_BACK = outline('M17 5v14L7 12zM5 5v14');
export const SKIP_NEXT = outline('M7 5v14l10-7zM19 5v14');

/** Cross: close, remove. */
export const CROSS = outline('M6 6l12 12M18 6L6 18');

/** Play: a filled triangle. */
export const PLAY =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l12.5-7.5z"/></svg>';

/** Stop: a filled square. */
export const STOP =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 6h12v12H6z"/></svg>';

/** Loop: play again and again. */
export const LOOP = outline(
  'M17 2.5 20.5 6 17 9.5M3.5 11.5V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5M20.5 12.5V15a3 3 0 0 1-3 3h-14',
);

/** Ear: recognize by ear. */
export const EAR = outline(
  'M6.5 9a5.5 5.5 0 0 1 11 0c0 4-3.6 4.6-3.6 8.2a3.4 3.4 0 0 1-6.2 1.9M9.7 9.3a2.4 2.4 0 0 1 4.7 0c0 1.7-1.9 2-1.9 3.7',
);

/** Pencil: write down. */
export const PENCIL = outline(
  'M4 20l1-4.4L16.2 4.4a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.9L8.4 19 4 20zM14 6.6l3.5 3.5',
);

/** Light bulb: a hint. */
export const BULB = outline('M9 17.5h6M10 21h4M9 17.5c0-2.4-3-3.8-3-7.7a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.7');

/** Sparkle: something the app proposes. */
export const SPARK = outline(
  'M11 4l1.9 5.1L18 11l-5.1 1.9L11 18l-1.9-5.1L4 11l5.1-1.9zM18.5 16.5v4M16.5 18.5h4',
);

/** Flame: right answers in a row. */
export const FLAME = outline(
  'M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4.5-4-5.7-4.5-11.5C10 5 8.5 8 9 11c-1.2-.4-1.8-1.3-2-2.5C6 10 5.5 12.5 5.5 14.5A6.5 6.5 0 0 0 12 21z',
);
