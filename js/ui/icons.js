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

/**
 * A pictogram of the navigation: 22 px, outlined, 24-unit drawing. One line width for the whole set.
 * @param {string} d Path data.
 * @param {string} [filled=''] Filled shapes added to the outline.
 * @returns {string}
 */
const navIcon = (d, filled = '') =>
  `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>${filled}</svg>`;

/** Gear: options. Drawn here, the ⚙ character would show as a colored emoji on Android. */
export const GEAR = navIcon(
  'M19.84 10.41 22 10.74V13.26L19.84 13.59 18.67 16.42 20.26 18.48 18.48 20.26 16.42 18.67 13.59 19.84 13.26 22H10.74L10.41 19.84 7.58 18.67 5.52 20.26 3.74 18.48 5.33 16.42 4.16 13.59 2 13.26V10.74L4.16 10.41 5.33 7.58 3.74 5.52 5.52 3.74 7.58 5.33 10.41 4.16 10.74 2H13.26L13.59 4.16 16.42 5.33 18.48 3.74 20.26 5.52 18.67 7.58ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
);

/** Magnifier of the search field. */
export const LOUPE =
  '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13zM15.4 15.4 20 20"/></svg>';

/** Notes: a pencil. */
export const NOTES = navIcon(
  'M4 20l1-4.4L16.2 4.4a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.9L8.4 19 4 20zM14 6.6l3.5 3.5',
);

/** Metronome: the case, its foot, and the arm swung to the right with its weight. */
export const METRONOME = navIcon(
  'M8.9 2.8h4.2c.6 0 1.1.4 1.2 1l3.2 16c.2.8-.4 1.5-1.2 1.5H5.7c-.8 0-1.4-.7-1.2-1.5l3.2-16c.1-.6.6-1 1.2-1zM5.5 15.6c2.3 0 3-2 5.5-2s3.2 2 5.5 2M13 13.8 18.4 5.6M18.6 2.3l2.8 1.8-1.9 2.4-2.2-1.4z',
);

/** Practice: a target and its arrow (2.10 to 2.46: a loop arrow around a note). */
export const PRACTICE = navIcon(
  'M14.6 5a9 9 0 1 0 4.4 4.4M13.1 8.7a5 5 0 1 0 2.2 2.2M10.8 13.2 17 7M17 7V4.3l3-3 .6 2.1 2.1.6-3 3z',
);

/** Sheets library (2.37): two sheets of music, the front one with a curled corner and a note. */
export const SHEETS = navIcon(
  'M4.8 5.4h10.4a2 2 0 0 1 2 2v12.4a2 2 0 0 1-2 2H8.2a5.4 5.4 0 0 1-5.4-5.4V7.4a2 2 0 0 1 2-2zM2.9 16.8h2.2a1.7 1.7 0 0 1 1.7 1.7v3M6.6 2.2h12.2a2.4 2.4 0 0 1 2.4 2.4v13.6M11.7 14.8v-6l2.7-.7',
  '<ellipse fill="currentColor" cx="9.7" cy="15.3" rx="2.2" ry="1.7" transform="rotate(-20 9.7 15.3)"/>',
);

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

/** Pause: two bars. */
export const PAUSE =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';

/** Two seconds back. */
export const BACK = outline('M11 6l-6 6 6 6M19 6l-6 6 6 6');

/** Marking a passage, and its end. */
export const MARK = outline('M5 5v14M19 5v14M9 12h6M12 9v6');
export const MARK_OUT = outline('M18 4v16M4 12h10M10 8l4 4-4 4');

/** Speech bubble: a comment. */
export const COMMENT = outline('M4 5h16v11H11l-4 4v-4H4z');

/** Bin: delete. */
export const TRASH = outline('M5 7h14M10 4h4M7 7l1 13h8l1-13');

/** Three dots: other actions. */
export const DOTS =
  '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 12h.01M12 12h.01M18 12h.01"/></svg>';

/** List of passages. */
export const LIST = outline('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01');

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
