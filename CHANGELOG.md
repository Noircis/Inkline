# Changelog

All notable changes to Inkline are listed here.
Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [SemVer](https://semver.org/).
Entries are written in English since 2.9.1; earlier entries are kept in French, as they were published.

## [2.54.0] - 2026-12-30

### Added

- **Series of time signatures** in the metronome: 4 bars of 4/4 then 4 bars of 3/4, in a loop, or up to 16 lines of 1 to 64 bars in any time signature. On the page of the time signature, Series; each line has its groups, its levels and the beats it plays. The tempo, the subdivision, the sound and the practice tools are shared.
- **Equivalence** of a line: a quarter lasts as long on every line by default; ♩ = ♩., ♩. = ♩ or any other pair of notes changes it. It refers to the tempo shown on the dial, not to the line before, so moving or removing a line never changes the speed of the others.
- The lines are under the dial and in the mini-bar, with one mark a bar: the one playing, and the next one during its last bar. The dial shows the beats of the line playing.
- Ramp and silences count the bars through the changes. A polyrhythm starts again with each line, a grouping with each round of the series.
- Presets, notes, practice programs and the steps of a list keep a series. An older version of the app plays its first line.
- Axiom A39: every bar of a series starts exactly where the one before ends, for any time signatures and equivalences.

## [2.53.0] - 2026-12-30

### Added

- **Random silences, click by click**: in the Silences of the metronome, Random and Growing can now cut each click of the subdivision on its own, the click of the beat included, instead of whole beats. Whole beats stay the default. The lights show each cut click in grey, on the inner ring of the dial and on the Subdivision page.
- A hit of the polyrhythm is cut with the click it falls on. Without a subdivision (/8 and /16, grouping), a beat has a single click: whole beats are cut, as before.

### Changed

- The Subdivision page shows in grey the clicks of a beat cut by any silence, as the dial does.

## [2.52.0] - 2026-12-28

### Added

- **The sound of a video**: a new transcription takes an MP4 or MOV video of the phone. Only its sound is kept, as it is, without converting it; the video is never stored. The place, the dates and the titles of the video are not kept either. The limit of 100 MB is that of the sound.

### Security

- A video is read by parts, and every number it claims is checked against its real size: a crafted file is refused, and cannot make the app freeze nor fill the memory (axioms A37 and A38).

## [2.51.0] - 2026-12-28

### Added

- **Searching YouTube in the app**: the field of a new transcription takes words as well as a link. The results are listed in the same sheet, and a tap opens the video. It needs a free Google key of your own, given once; it stays on the device, and can be removed in the Settings.

### Security

- Review of every place that takes a text. No way to run code was found. What was found and fixed:
  - a crafted iReal link or ABC tempo could freeze the app for minutes: reading time is now in proportion to the length;
  - a small compressed score (`.mxl`) could inflate to gigabytes: refused above 50 MB;
  - fields without a limit: a huge paste could freeze a note for good. Every field now has one, that of a shared note for titles and texts.
- New tests type a hostile text in the fields and show it on the main screens, and prove that every field has a limit (axiom A36).
- The policy of the page allows one more address, Google's search service (`www.googleapis.com`).

## [2.50.0] - 2026-12-28

### Added

- **Transcription of a YouTube video**: paste a link, and mark, loop, slow down and comment passages as with a file. The video stays above the note while writing.
- Nothing is asked of YouTube before you accept it, once. This can be taken back in the Settings.
- The player is in a frame of its own: no script from YouTube runs in Inkline, and it receives neither notes nor passages. The title and length of the video are shown, never stored.
- Video refused, no connection, or no answer: a message says so, and the passages stay usable.
- **Speed by sliding**: slide a finger on the speed control, right for faster, left for slower. The value is shown large under it.

### Changed

- A video is paused when it cannot be seen (other app, screen off, something over it), as YouTube asks. Sheets open under it.

### Fixed

- The name suggested for a passage said "Passage 0".

## [2.49.0] - 2026-12-28

Editing table of the transcriptions, revised after a trial on a phone.

### Added

- **Waveform**: the sound is drawn in the timeline and in the strip of the whole recording, also above the note while writing. The selected passage is a window on it. Worked out once, then kept with the file; recordings already in the notebook get theirs when opened. Files other than mp3 longer than 10 minutes stay without one.

### Changed

- **One large button marks a passage**: "Mark a passage", then "End here" at the same place, with the length so far. "Give up" leaves no trace.
- The bar at the bottom keeps its three places. Until now, "Delete" took the place of "Speed" as soon as a passage was made.
- **Deleting a passage** is in the menu of its card, and a message offers to undo it for 8 seconds.
- **Speed** is one control beside Play: − and + by 5 %, and the usual speeds with a tap on the number.
- The loop belongs to the passage: its button is on the card, and it follows the passage you choose.
- A passage is also selected by a tap on its sound.

## [2.48.0] - 2026-12-28

### Added

- **Transcriptions** ("Relevé" in French): a new block in a note, to work out a solo or a tune from an audio file. Choose an mp3 (or m4a, wav, ogg, flac; 100 MB at most): it is copied into Inkline and works offline.
  - **Editing table**, laid out like a video editor: slide the timeline under the line of now, pinch to zoom. Start and End, while listening, mark a passage, which loops at once. Its ends move with a finger or by 0.1 s.
  - **Speed** from 25 to 200 % by steps of 5 %, with the pitch kept.
  - Passages have a name and a comment, shown in the note and found by the search. One tap plays a passage in a loop.
  - **Write**: the recording stays above the note, with its loop, while you write the staff.
  - The sound goes on with the screen locked; the lock screen can pause it or go back 2 seconds.
  - PNG and PDF exports list the passages and their comments.
- Settings › Sounds of the transcriptions: room taken by the files, and a button to remove each one.

### Notes

- Backups and shared notes hold the passages and the comments, not the sounds: Inkline asks for the file again, and says so if it is a different one.
- A sound that no note uses any more is deleted at a later launch.

## [2.47.1] - 2026-12-28

### Changed

- In French, the sheets library is now called "Répertoire" (it was "Partitions"): tab, title and back button.

### Fixed

- The header of an open sheet stays on the screen on narrow phones (under 380 px).

## [2.47.0] - 2026-12-28

### Added

- **Navigation bar**: Notes, Sheets, Practice, Metronome and Settings, each one with its name. On a phone it is at the bottom of the screen, under the thumb; from 900 px wide it is in the header. It stays on the four main screens, shows where you are, and goes away in a note or an exercise. The metronome mini-bar sits just above it, and the bar leaves its place to the results when the keyboard is open.

### Changed

- **New pictograms**: a target for Practice, a metronome with its arm and weight, two sheets of music for Sheets, an outlined gear for Settings.
- The row of unnamed buttons at the top of home is gone. "‹ Notes" in Sheets, Practice and Settings is replaced by the Notes tab; Android's back button still goes back to the notes.
- The backup reminder (the dot on Settings) shows on the four main screens, and goes away as soon as the backup is made.

## [2.46.0] - 2026-12-27

### Added

- **Grouping written as a rhythm**: choose Spiral or Written as a rhythm above the dial. The whole phrase is written with the simplified rules of the placements exercises (each beat on its own, no ties), an accent under the first note of each group. The note played lights up, and the lines follow. Triplets are written over quarter-note beats only; elsewhere the spiral stays.
- **Grouping in a practice program**: "+ Add", then "A grouping". It is set in the metronome, and every change is kept in the program. A session brings back all its settings (tempo, time signature, group, bars, sounds) and shows the spiral or the rhythm. The Grouping page of the metronome can also add the current one to a program.

### Changed

- **The spiral moves on with every beat**, not only on beat 1: what was just played leaves, the next bar takes its place outside. There is always a whole bar to read ahead.

## [2.45.0] - 2026-12-27

### Added

- **Metronome: grouping**, on the Practice page. A group of equal notes repeats across the barline, as jazz players practise it: five eighths over 4/4 are back on beat 1 after five bars. Choose the value (half, quarter, eighth, sixteenth notes, and their triplets), 2 to 9 notes per group, and which of them sound.
- **The spiral**: inside the dial, one turn is one bar. The bar playing is outside, the next two follow inside, so you see the shift come. The graduation around it follows the value of the group.
- **Number of bars**: the group runs for its whole cycle, or starts again on beat 1 after 1 to 64 bars.
- The group has its own sound, an accent on its first note, and swing for eighths. The click of the beats can be switched off.
- The grouping is kept in the presets, the lists and the metronome of a note. The mini-bar shows its notes.

### Changed

- While a grouping plays, the subdivision is silent (its settings are kept), and the tempos above and below on the dial leave their place to the spiral: use − and +, or slide. Grouping and polyrhythm take each other's place.

## [2.44.0] - 2026-12-27

### Changed

- **Metronome on a tablet, a computer or a phone on its side**: the dial, the tempo and Start stay on the left, the settings are on the right. The time signature is open from the start; a tile replaces it with another page.

## [2.43.0] - 2026-12-27

### Changed

- **Metronome settings**: each page is now a panel between the beats and the bottom bar. You hear and see what you change, with the tempo, TAP and Start always in reach.
- **Volumes**: tap a beat, a click of the subdivision or a hit of the polyrhythm, then choose its volume, from Mute to Loud. Sliding a bar up or down still works.
- **Time signature**: the usual ones and the groups are one tap away. To make a group start on a beat, tap the beat, then the switch.
- Choices with a few values (subdivision, silences, beats played, what the tempo counts) are buttons instead of lists.
- The clicks of the subdivision and the hits of the polyrhythm light up on their page too.
- The presets open from any page of the metronome.

### Fixed

- Changing a setting at the bottom of a page no longer scrolls it, and the keyboard stays on the setting.

## [2.42.0] - 2026-12-27

### Changed

- **Metronome: a new main page**, on one screen without scrolling. The bar is a dial: each beat fills with its volume and lights up when it sounds. The tempo is in the middle.
- **Tempo**: slide up or down in the middle of the dial; the header shows the number your finger hides. The numbers above and below are 5 BPM away: tap one to go there.
- **Subdivision on the dial**: a ring inside shows every click, and lights them one by one. With swing, the second eighth moves to its real place. A muted click is empty.
- **Bottom bar**: TAP, −, Start or Stop, + and the presets, always in reach.
- **Four tiles** instead of eight rows: time signature, subdivision, sound, practice. The ramp, the silences and the polyrhythm share the Practice page; each one that is on has its line under the dial. "2 and 4" and "once per bar" are on the time signature page, the options in the header.
- To set the volume of a beat, slide it away from the center or towards it.

### Fixed

- At the bottom of the metronome, Start covered some of the rows.

## [2.41.1] - 2026-12-27

### Changed

- **Metronome, mini-bar**: the beats run across the whole width, for any time signature. The tempo opens the metronome, and Stop is the main button.

### Fixed

- Mini-bar: in 7/8 the button that opens the metronome was cut, and in 12/8 Stop was off the screen.

## [2.41.0] - 2026-12-27

First step of the interface redesign: the foundations. Every screen keeps its layout.

### Changed

- **New colors**, light and dark: neutral grays, and plum as the only accent. The accent now only shows what is chosen, live or playing; the main button of a screen is in ink.
- **One set of text sizes** (30, 17, 15, 13 and 12 px) instead of 25, one set of corners instead of 15, and one shadow. The title of a note, of a program and of an item being practised is larger.
- **One look for a choice**: buttons that switch on, segmented choices, menus and text fields are the same on every screen.
- **Section titles** are no longer in capitals, and have the same space above them everywhere.
- **Larger touch areas**: buttons, choices, menus and fields are at least 44 px high. Still smaller: the folder colors (38 px on a phone), the block headers and the input palettes, which come with their own redesign.
- Program, history, tempo curve and session screens have the same side margins as the others.
- The colored emoji of the buttons (loop, hint, recognize, write down, proposed analysis, right answers in a row, pinned note) are drawn like the other icons.

### Fixed

- Metronome, Time signature page: an empty frame was shown under the bars.
- The menus of the cadence card and of the scales looked like those of the browser.

### Technical

- Tokens for text (`--t-*`), signs (`--g-*`), corners (`--r*`), `--shadow`, `--fill`, `--tap` in `css/base.css`. Axiom A28 checks that nothing is written outside them and that text can be read in both themes.

## [2.40.8] - 2026-12-27

### Fixed

- **Treble clef on its line**: it was drawn one line too high. Its curl now turns around the G line.
- **Bass clef and key signature**: the first sharp or flat touched the dots of the clef.
- **Chord symbols, triplet numbers and ending brackets** are no longer drawn over very high or very low notes: the staff takes the height its notes, stems and beams really need.
- **Notes close together**: a flag, a ledger line, a whole note or a chord with a shifted note no longer touches its neighbour, even with tight spacing.
- From measure 100, the measure number touched the clef.

### Technical

- New module `stems`: stems, beams and triplet marks, computed once for the layout and the drawing.
- Axioms A25 to A27. `tests/e2e/ink.js` measures the ink of every sign in the browser and finds the ones that touch.

## [2.40.7] - 2026-12-27

### Fixed

- **Click of a staff with a pickup**: the accent fell on the pickup, and stayed out of place for the whole tune. The click now follows the measures as they are written, also after an incomplete measure or a measure cut in two by a repeat sign.
- **Count-in with a pickup**: the pickup takes its place in the measure counted ("1 2 3", pickup). A long pickup gets one more measure of count.
- **Loop**: when the last measure and the pickup make a whole measure, the next pass comes right away, without extra beats.

### Technical

- `block-click.clickTimeline` gives the clicks of a playback; axiom A24 checks them, and `tests/e2e/click.spec.js` checks what the audio engine schedules.

## [2.40.6] - 2026-12-27

### Fixed

- **English interface**: a few texts were still in French: the name of the "add a bar" button for screen readers, and three examples in the cadence cards.

### Technical

- `AXIOMS.md`: the rules that are always true of Inkline, each with its test.
- Axiom tests A17 to A21 (`tests/axioms/project.test.js`): languages, escaping of every value put in the page (its origin is followed through the whole app), offline cache, layers, documentation.
- Three selectors built from page data go through `CSS.escape()`. Internal error messages are in English.

## [2.40.5] - 2026-12-27

### Fixed

- **Importing scores with several staves**: the staves could drift apart. A clef change on the left hand only moved the rest of that hand to another block, a measure where a staff has nothing was dropped, and a skipped rest (`forward`) was lost. The staves now always hold the same measures.
- A damaged or hostile ABC or MusicXML file can no longer freeze or stop the import (billions of beats or staves, meter `4/0`, tuplet `(0`, a voice named `constructor`…).
- MusicXML: attributes holding a `>`, octave 0, and a chord note after a rest are read properly. A chord symbol repeated over one note no longer splits it.
- ABC: a note of no length (`A0`) passes its chord symbol on to the next note.
- A note longer than its measure is split at the barline on import, as it was on the first edit.

### Technical

- Axiom tests A14 and A15 (`tests/axioms/imports.test.js`): damaged files, random scores, and the 502 scores of the OpenEWLD corpus when it is there (`node scripts/fetch-corpus.mjs`).

## [2.40.4] - 2026-12-27

### Fixed

- **Write mode on a crowded line** (small screen, large zoom, short notes): a tap on the note next to the cursor could write a note instead of moving the cursor. The blue zone is now as narrow as the gap drawn on the line.
- A control character pasted in a text or a chord symbol no longer makes the image or PDF export fail.

### Technical

- The hit test of the staff is a pure function, `layout.hitAt`, and its zones are shared with the drag zones (`layout.writeZone`).
- Axiom tests A11 to A13 (`tests/axioms/drawing.test.js`), and the same taps in a browser at 50, 100 and 140 % (`tests/e2e/axioms.spec.js`).

## [2.40.3] - 2026-12-27

### Fixed

- **Repeats and endings**: a chart and a staff with the same signs are now played the same way.
  - On a chart, an end repeat without a start repeat goes back to the measure after the previous repeat (`A :| B :|` was played A A B A B, it is A A B B); three endings are played one after the other (the 2nd one came back in place of the 3rd).
  - A 1st ending whose 2nd ending belongs to another repeat no longer skips the measures in between.
  - A long chart with many repeats stopped before its end.
- **Swing after a pickup**: an incomplete first measure shifted the swing of the whole tune (the notes on the beat were played as offbeats). Beats now start with the measure; a pickup eighth is an offbeat.
- **Chord symbols** written on a tied note are played: the harmony often changes under a held note. Imported scores write several chords over one note this way.
- An accidental no longer holds after the start of a 1st or 2nd ending, which opens a new measure.
- Changing the instrument of a staff: a chord split at a barline was moved twice; two notes of a chord could end up on the same position, and one was lost; the highest notes could go off the staff.

### Technical

- New pure module `play-order`, shared by `score` and `grid`. `rhythm.staffPlayOrder` (unused) is gone.
- Axiom tests A6 to A10 and A23 (`tests/axioms/music.test.js`): pitches, measures, play order, sound events.

## [2.40.2] - 2026-12-27

### Fixed

- A crafted file could stop an import, or the opening of the notebook, with an error (an object where a text was expected). It is now read like any other wrong value.
- Two blocks of a note with the same id (in an edited or merged file): the second one gets a new id, so that editing one no longer changes the other.
- A name cut at its maximum length keeps no trailing space. A sheet book named `constructor` no longer breaks the library.
- A backup refused because it holds no note adds nothing: its folders were added anyway.

### Technical

- **Axiom tests** (`tests/axioms`): rules that must always hold, checked on random data from a seeded generator (`gen.js`), with the smallest failing example printed. This version: data and file formats. `tests/fixtures/history` holds a note of each format since 1.0 and a backup of each version.
- `scripts/fetch-corpus.mjs` downloads the OpenEWLD corpus into `tests/corpus` (ignored by git).
- `util`: `isId`, `cut`, `oneLine`, shared by every validator.

## [2.40.1] - 2026-12-27

### Fixed

- **Long notes were cut when the app was opened again**: the size limits meant for files received from someone else also applied to your own notebook. A title over 200 characters, a text over 20,000, more than 200 blocks in a note, 5,000 notes or 200 folders lost what was beyond. Your notebook and your backups have no limit any more; a received note is still bounded (with larger limits).
- A chart measure holds at most four chords, while typing too: a fifth one was shown, then lost at the next launch. A long chord symbol in a chart is no longer cut at 16 characters.

### Technical

- `sanitize*` functions take `{ own: true }` for the user's own notebook (no size limit). The MusicXML e2e test finds its file on Windows too.

## [2.40.0] - 2026-12-17

### Added

- **MusicXML import** in the sheets library: open a `.musicxml`, `.xml` or compressed `.mxl` file (exported by MuseScore, Sibelius, Finale, Dorico), or paste MusicXML text. Read: title and composer, notes and chords, accidentals, key and meter (and their changes), clefs, durations, ties, triplets, rests, chord symbols (root, kind, added and altered degrees, bass), repeats, 1st and 2nd endings, double and final barlines, tempo, swing.
  - Each staff of each part becomes a staff (at most four); on a staff, the first voice is kept. A transposing part (B♭, E♭, F, G) gets its instrument.
  - Several chord symbols over one note split it into tied notes. A score without a time signature keeps its measures and gets the meter of most of them.
  - What cannot be shown is listed after the import, as for ABC (lyrics, grace notes, ornaments, other voices, staves past the fourth…).

### Changed

- The import panel is now "Import a score" and opens any of these files.
- ABC without a meter (`M:none`) also gets the meter of most of its measures.

### Technical

- New pure modules: `xml` (a small XML reader, no DOM), `zip` (finds the files of an archive; the browser inflates them with `DecompressionStream`), `musicxml` (MusicXML to the tune structure of `abc`, then `abc-staff` builds the blocks). Tested on the 502 lead sheets of OpenEWLD; a test fixture comes from it.

## [2.39.0] - 2026-12-16

### Added

- **Zoom of the staves**, from 50 to 140 %: one setting for the whole app. On a note or a sheet, a chip under the title shows it and opens a slider; Settings > Display has the same slider (it replaces the four sizes, which are kept: Small is 85 %, Large 120 %, Very large 140 %). Smaller, more measures fit on a line; notes can still be entered with a finger.
- **Chord symbols are played** under the melody of a staff: bass and pad, as on a chord chart, each chord held until the next one, repeats and endings included. Symbols written for a transposing instrument sound at concert pitch. On by default; a "Chords" chip in the header of a staff that has chord symbols turns them off for that block.

### Fixed

- Public-domain tunebook: altered chord extensions are written `7b9` instead of `7addb9`, and `7sus4` instead of `sus4add7` (for tunes added from now on).

### Technical

- `score.chordTimeline`; `audio.pad` takes a volume factor. Staff blocks: `noComp: true` when the chords are muted.
- `ui/staff-size`: `ZOOMS`, `zoomPercent`, `setZoom` (meta `zoom`, `staffSize` still read); new `ui/zoom` module.

## [2.38.0] - 2026-12-16

### Added

- **Public-domain tunebook**: 41 tunes shipped with the app, added to the sheets library on its first visit, in a "Public domain" book. Standards from 1902 to 1930 (Maple Leaf Rag, Avalon, Mean to Me, Makin' Whoopee!, My Blue Heaven, Love Me or Leave Me, I'll Get By, Japanese Sandman, Trouble in Mind, Nobody Knows You When You're Down and Out…) and traditional tunes (Careless Love, Down by the Riverside, Just a Closer Walk with Thee…), melody and chord symbols.
  - Only tunes published before 1931 (public domain in the United States since 2026) whose authors, lyricists included, all died before 1956 (public domain in the European Union), or traditional.
  - Source: OpenEWLD (MIT licence), lead sheets of the old Wikifonia archive, turned into ABC; lyrics removed. Two chord symbols over one note split it into tied notes.
  - The book can be deleted like any other; the import panel adds back the tunes that are missing, without doubling the others.

### Technical

- `data/public-domain.abc`, in the offline cache. `sheets.newSheetsOnly` (same title in the same book), meta `pdBook` (added once).

## [2.37.0] - 2026-12-16

### Added

- **Sheets**: a library of scores of its own, apart from the notebook, opened with the new button on the home screen. Sheets are grouped by book, with a search on title and composer; the key shows next to each one.
  - A sheet opens like a note (playback, metronome, transposition, the same editing palette). Its header goes back to the library; composer and book can be changed under the title.
  - **Add**: into a note, the sheet is copied (title, composer, then its staves) and can be annotated freely; into a practice program, it is linked, so it stays up to date.
- **ABC import**: paste ABC text or open a `.abc` file. Each tune becomes a sheet; a file of several tunes becomes a book named after the file. Read: notes and octaves, accidentals, key signatures and modes, lengths, broken rhythm, triplets, ties, chords, chord symbols, rests and whole-measure rests, barlines, repeats, 1st and 2nd endings, voices (up to four staves), key and meter changes (a new block each), tempo, swing. A pickup or a free meter keeps the measures of the file.
  - What cannot be shown is listed after the import ("Ignored: lyrics (12), ornaments (3)"): lyrics, ornaments, grace notes, tuplets other than triplets, voice overlays, endings past the 2nd, voices past the 4th, values shorter than a sixteenth.
- **1st and 2nd endings on staves**: new "1st/2nd ending" button in the barline menu (each tap: 1st, 2nd, none). The bracket is drawn above the staff, cut at line breaks; playback takes the 2nd ending on the second pass.

### Changed

- The barline menu is laid out on two rows.

### Technical

- New pure modules `abc` (ABC to musical events), `abc-staff` (events to staff blocks) and `sheets` (library, import, copy into a note).
- A sheet is a note with a `sheet` field (`composer`, `book`, `key`), stored, backed up and shared like a note; `notebookNotes` keeps the notebook's lists (home, folders, side list, note pickers) free of them. A sheet is never filed nor pinned.
- Staff items: `end: 1|2` opens a measure like `rs`. `score.endingSpans`, `scorePlayOrder` with endings (same rules as the chord chart), `layout` room above the first staff (`VOLTA_H`) and `voltas` segments, `shareBarline` copies the ending to every staff.

## [2.36.0] - 2026-12-12

### Added

- **Sixteenths and triplets** in Practice › Placements and in the random exercises: the "Subdivision" choice is no longer greyed out. In 2/4, 3/4, 4/4 and 5/4, a measure can be split into sixteenths (4 positions per beat, up to 16 notes per bar in 4/4) or into eighth-note triplets (3 per beat). Compound and odd meters stay in eighths; the choice comes back when going back to simple time.
  - Same writing rules as for eighths: a note lasts until the next one without crossing the beat, two empty beats make a half rest. A beat of sixteenths is written as players read it (sixteenth rest and dotted eighth, dotted eighth and sixteenth…); a beat of triplets as an eighth-note triplet, except a lone note on the beat, a plain quarter.
  - Random exercises: the first notes are chosen on one row per beat, and remembered for each subdivision. The settings sit right above them.
  - Swing is greyed out in sixteenths and triplets.
- Placements: a section shows its measures **48 at a time**, with "Show more" (in 4/4 sixteenths, eight notes give 12 870 measures).

### Technical

- `placements`: `SUBS`, `subOk`, `subFor`, `swingOk`, `gridKey`; `slotsOf`, `placementItems`, `seriesBlock`, `startGlyphs` and `startLabel` take the subdivision. `placementSeries` returns `{ start, count }` and `seriesMeasure` computes the `j`-th measure (`binom`, `unrank`): the measures are no longer listed.
- `exercise`: measures counted and drawn by rank (`measureClasses`, `countMeasures`; `candidates` removed), up to 2^20 in 5/4 sixteenths. Same draws as before for the same number in eighths (checked against the old version).
- Settings: `drill.sub`, `gen.sub`; first notes stored per `gridKey` (`'4/4|16'`).

## [2.35.2] - 2026-12-12

### Changed

- Scales, settings lighter: family, mode, tonic and instrument stay in view; range, height, direction, rhythm and clef are folded in **Options**, their values shown in one line ("1 octave · Medium · Up and down · Eighths · Treble"). The explanation of the key signatures under the settings is gone.

## [2.35.1] - 2026-12-12

### Added

- Scales: the **note sets of the symmetric scales**, as for the diminished ones. On the circle of tonics, the tonics that share their notes get the same colour and number, joined by a polygon:
  - whole tone: two sets (two hexagons), the tonics a whole tone apart;
  - augmented: four sets (triangles), the tonics a major third apart.
- The **inverse augmented scale** (semitone / minor third: 1 ♭2 3 4 ♯5 6), second mode of the augmented family; its notes are those of the augmented scale a semitone above.

### Technical

- `scales.noteSet(family, tonic, mode)` and `SET_COUNTS`, for the diminished, whole-tone and augmented families (`diminishedSet` kept). A fourth set colour (`.sc-set3`).

## [2.35.0] - 2026-12-12

### Added

- **Scales**: five new families, on every tonic, with their degrees and the chords they fit.
  - **Harmonic minor** and its modes: harmonic minor, locrian ♮6, ionian ♯5, dorian ♯4, phrygian dominant, lydian ♯2, ultralocrian. Key signature of the parent minor key, the raised 7th in the staff.
  - **Harmonic major** and its modes: harmonic major, dorian ♭5, phrygian ♭4, lydian ♭3, mixolydian ♭9, lydian augmented ♯2, locrian ♭♭7. Key signature of the parent major key, the ♭6 in the staff.
  - **Whole tone** and **augmented** (1 ♯2 3 5 ♯5 7): six notes, no key signature; no mode to choose.
  - **Bebop**: dominant, major, dorian and melodic minor, eight notes, so that in eighth notes the chord tones fall on the beats and the octave on the next downbeat. Key signature of the scale they come from (G bebop dominant: C major, the F♯ in the staff).
  - "At random" draws among every family.

### Technical

- `scales.FAMILIES`: `harmonic`, `harmonicMajor`, `wholeTone`, `augmented`, `bebop`. Key kinds: `'parent'` (parent major key unless it needs seven accidentals) and `keyDegree` (bebop: the degree whose major key is the key signature). Degrees may be doubly altered (`♭♭7`).

## [2.34.2] - 2026-12-12

### Added

- **Tablet and PC.** The interface follows the size of the screen; on a phone, nothing changes.
  - From 700 px (tablet): a wider column, so more measures per line, and the staff palette on a single row.
  - From 1100 px (PC, tablet in landscape): with a note open, the **notes stay on the left** (search, "+" for a new note, the open note highlighted, its title following as it is typed); the **staff palette is docked on the right**, full height, and the staff takes the width left between the two.
- **Computer keyboard**, for a tablet with a keyboard or a PC, while a staff is edited: A to G write the note near the previous one (Edit: rename the selected note), ↑ ↓ one step higher or lower, ← → previous or next, 1 to 5 the durations, `.` dot, R rest, T tie, `#` `+` / `-` / `=` sharp / flat / natural, ⌫ erase, Ctrl+Z undo, Tab Write / Edit. Space plays or stops the active block; `?` shows the list. Nothing happens while typing in a field.

### Technical

- New `css/wide.css` (breakpoints 700 and 1100 px), `ui/side.js` (`#side`, `body.with-side`), `ui/keys.js`.
- `nav.onView`: functions called after each screen is drawn. `home.newNote` is exported.
- `pitch.stepForDegree`. `ui/staff/input.js`: `typeNote`, `nudgeNote`; `insertNote` takes a staff position instead of a tap.
- `syncPaletteSpace`: nothing reserved under a docked palette. The staves are redrawn when the column changes width (`ResizeObserver`), not only the window.

## [2.34.1] - 2026-12-12

### Fixed

- The **bass clef** was drawn half a space too high: its dots now sit on either side of the F line (4th line from the bottom), its head on that line.

## [2.34.0] - 2026-12-12

### Added

- **Update available**: a banner at the top of the app when a new version has been downloaded in the background. "Reload" opens the new version; ✕ hides the banner (the new version then comes at the next opening). The app looks for a new version when it starts and each time it comes back to the foreground.

### Changed

- **Chord mode, Edit mode**: no note is added to a chord there any more. A tap on a note of a chord picks it (drawn in blue, the chord staying highlighted); it follows the finger, and ♯ ♭ ♮ and ⌫ act on it alone. A tap where there is no note adds nothing. To add notes, go back to Write.

### Technical

- `noteheads`: `headNear`, `toggleHeadAccidental`. `state.head`, `shared.selectedHead`; `render-staff` draws the picked head (`selHead`, class `hpick`).
- New `ui/update.js`: service worker registration, `controllerchange` (only when a worker already controlled the page), `reg.update()` on `visibilitychange`.

## [2.33.2] - 2026-12-12

### Fixed

- Chord mode on a staff, on a phone: dragging the note just added scrolled the page, and the note was lost after a moment. The note the chord is built on, and the add zone, now block the page scrolling under the finger, as the zones where a note is written already did.

### Technical

- `dragZonesHtml`: zones in chord mode too (the target note and its pieces, plus the Write zone).

## [2.33.1] - 2026-12-12

### Fixed

- Chord mode on a staff: a note added to a chord can now be **dragged** like the first one, keeping the finger down after the tap. Only that note moves; the rest of the chord stays. It skips a position already taken by another note of the chord. The tap and the drag make one undo. A tap that removes a note, or that picks another note, starts no drag.

### Technical

- `noteheads.moveHead`: moves one note of an item (its own or a stacked one), keeping its accidental.
- `ui/staff/input.js`: in chord mode, the tap is handled on `pointerdown` (`stackGesture`), so the note added can follow the finger.

## [2.33.0] - 2026-12-05

### Added

- **Click on playback** for staves, rhythm lines and charts. The metronome button of the block header:
  - a **tap** turns the click on or off (the button is lit while it is on): Listen then plays the block with a metronome click, after a count-in measure;
  - a **long press** opens its settings: click on or off, the beats that click (tap 1 and 3 off for 2 and 4), accent on the first beat, count-in measure, and "Metronome at this tempo" (what a tap did before).
  - The settings belong to the block and are kept in the note. "Play from here" (long press on the measures) clicks too.
  - On a chart, the click takes the place of the hi-hat on 2 and 4 of the swing styles.

### Technical

- New pure module `block-click.js`: optional `click` field of staff and chart blocks (only what differs from the defaults is stored; beats follow the grouping of the measure), validated in `sanitizeBlock`.
- New `ui/block-click.js`: header button, tap and long press (delegated), settings sheet. `common.metroBlockButton` is gone; the metronome no longer handles the block button.
- `audio.playGrid` takes `beats` and `accent`.

## [2.32.4] - 2026-12-05

### Changed

- Fixed bass, singing: **low voices measured as well as high ones.** A phone microphone cuts most of the fundamental of a low voice, and a short window holds few of its periods, so a low note wavered more on the tuner than a high one. Below 200 Hz (about G3), the pitch is now measured over a window twice as long (170 ms), with a looser threshold: on a low note, the measure wavers about half as much. The tolerance stays ±35 cents at every pitch.

### Technical

- `pitch-detect.js`: `detectVoice` (short window, then the long one for a low or unclear note); `detectPitch` takes a threshold. `mic.js` reads 8192 samples.

## [2.32.3] - 2026-12-05

### Fixed

- Fixed bass: the arpeggio is sung **from the bass**, as in the method: over C, CΔ7 is C E G B, A♭Δ7/C is C E♭ G A♭, FΔ7/C is C E F A, D♭Δ7/C is C D♭ F A♭. Every chord of a series starts on the same note; only the inversion changes. The chord played (help, imitate, quiz) is that inversion over the bass, and so are the arpeggios played back.

## [2.32.2] - 2026-12-05

### Changed

- Fixed bass, singing: while a note is held in tune, the **outline of the tuner turns green** from the middle out to both ends; full, the note is validated. You see how long is left to hold it.
- A chord missed no longer gets a red cross: the app does not judge. A chord sung right still gets its check mark.

### Technical

- `pitch-detect.js`: `holdProgress`, from 0 to 1, how far the expected note is held in tune. The tuner gets it in the CSS variable `--hold`.

## [2.32.1] - 2026-12-05

### Changed

- **Fixed bass, sing and imitate: series of chords.** The exercise is now the method itself: one bass, and every chord of a quality over it, sung in turn (CΔ7, A♭Δ7/C, FΔ7/C, D♭Δ7/C). A level gives one series per quality.
  - Only the bass sounds. **Help** plays the chord (the chord then counts as missed).
  - The symbols are hidden (`?/C`) until the chord is sung: which chord it is, you work it out.
  - With the microphone, the next chord comes as soon as an arpeggio is sung; Skip shows the chord and plays it. Without it, Check, then "Missed" or "I had it".
  - At the end of a series: its score, and "Listen to the series" (every arpeggio over the bass).
  - Imitate plays each chord and its arpeggio, symbols shown. Recognize is unchanged.
- **Steadier pitch detection**: frames of 85 ms (40 before), the median of the last seven frames (about 350 ms), kept only when five of them agree within half a semitone, octave errors folded back. A note is validated held 0.5 s within ±35 cents; a wrong note counts held 0.7 s.

### Technical

- `pitch-detect.js`: `smoothPitch`. `mic.js`: 4096 samples, averaged two by two before the detection.
- `ear-bass.js`: `seriesOf`, `sessionSeries`, `maskedSymbol`, `seriesEvents`; a question knows its position (`idx`).
- `ui/ear-bass.js` split: settings in `ui/ear-bass.js`, series in `ui/ear-bass-sing.js`, quiz in `ui/ear-bass-quiz.js`, shared pieces in `ui/ear-bass-kit.js`.

## [2.32.0] - 2026-12-05

### Added

- **Fixed bass**, in the Ear section, between the intervals and the chords: one bass note, chords above it, and you find the root. With C in the bass and major sevenths: CΔ7, A♭Δ7/C, FΔ7/C, D♭Δ7/C. Singing the arpeggio from the root is the way in.
  - **Path** of seven levels, from the major triad (bass as root or fifth) to six seventh chords mixed, each with its best score; or **free**: your qualities and the positions of the bass.
  - Three **modes**, from the easiest: **imitate** (the chord, then its arpeggio from the root, you sing it back), **sing** (the chord over the bass, you sing the arpeggio, then check), **recognize** (a quiz: the role of the bass, or the root among twelve).
  - **Listens to your voice**: with the microphone, a tuner shows the note sung and how far it is (cents); each note held in tune fills its slot, a wrong note held shows in red. Nothing plays while you sing. The whole arpeggio sung: the app plays it back. Without the microphone, Check plays it and you say if you had it.
  - Bass on C or random (spelled as in the chord: C♯ under A, D♭ under B♭−), replay, bass alone, root as a hint, series of 10, 20 or endless, success by position.
  - Diminished sevenths, augmented triads, sixths and sus2 are left out: over the same bass, they sound like another chord of the list.

### Technical

- New pure module `ear-bass.js`: levels, roles of the bass, questions spelled from the bass, sound events, best scores.
- New pure module `pitch-detect.js`: YIN pitch detection, and `feedSung`, which follows a sung arpeggio frame by frame (held in tune for 300 ms, a wrong note held for 400 ms is a mistake).
- New browser module `mic.js`: microphone to an analyser of the shared audio context (echo cancellation, noise suppression and gain control off), a frame every 50 ms.
- New `ui/ear-bass.js` (screens `bass`, `bassRun`). Settings, results and best scores in the metadata (`earBass`, `earBassStats`, `earBassBest`).
- `chords.transposeName` is exported.

## [2.31.0] - 2026-12-04

### Added

- **Cadences**, in the Ear section: the catalogue of a jazz harmony class, eight families and 22 cadences, from the ii-V-I to the diminished chords standing for secondary dominants (Anatole and its variants, Lady Bird, minor plagal, Coltrane, line clichés, modal cadences…), with the tunes to listen to.
  - **Card** of a cadence: its chart in any of the 12 keys, its analysis on demand (degrees, brackets, arrows), listen, loop, tempo, and **chain the keys** in the loop (down a fifth, chromatic, random) to go through every key. "+ Add" puts it in a note or a program.
  - **Recognize**: the quiz of the Ear section, with cadences (by family, in C or any key).
  - **Write down**: chart dictation, new **level 6** "catalogue of cadences" (chord keyboard).

### Fixed

- A chord on C♭ (or any root whose name goes below C) got a wrong pitch class (-1) in a few places.

### Technical

- New pure module `cadences.js`: catalogue, charts read (`/` between measures), cadence in a key, next key of a loop, quiz questions.
- `chords.js`: `spellDegree(deg, key)` spells a root from its degree, as a musician would (♭VI in D is B♭, ♯iv° in C is F♯); used by the dictation and the cadences.
- `ear-grid.js`: `barsNotes` plays any measures of chord symbols; level 6.
- New `ui/cadences.js` (screens `cad`, `cadCard`); `ui/ear.js` gets the `cad` module. Settings in the metadata (`cadCard`, `earCad`, `earCadStats`).

## [2.30.0] - 2026-12-04

### Added

- **Chart dictation**, in the Ear section: the app plays a progression, you write down its chart.
  - Five levels: 1. I IV V (4 measures); 2. diatonic seventh chords (4); 3. ii-V-I and turnarounds, two chords a measure (8); 4. secondary dominants (8); 5. modulations: ii-V-I into two other keys and back (8). The progressions are generated by rules, so they sound like real tunes.
  - Answer by **degrees** (one button per chord of the level, levels 1 to 3) or by **chords** with the usual chord keyboard (always from level 4). Key on C or random, tempo 50 to 160.
  - The chart shows one slot per chord. Play all (the measure heard lights up), loop, one measure, the tonic, and a **hint**: the bass of a measure alone.
  - **Check**: each chord green, or red with the right one under it. A chord is right whatever its spelling (`CΔ7` = `Cmaj7`).
  - A series has 5 progressions; the best score of each level is shown in the settings. A progression can be added to a note or a program.
- The cadences module is left out: the dictation covers it.

### Changed

- Chord keyboard: the text field key only shows where the screen offers a text field.

### Technical

- New pure module `ear-grid.js`: levels, progression generators, chord symbols in a key, piano voicing with the bass, notes played (whole or one measure, bass alone), checking chord by chord (`sameChord`: same root, same notes).
- New `ui/ear-grid.js` (screens `dict`, `dictQuiz`). Settings and best scores in the metadata (`earGrid`, `earGridBest`).

## [2.29.0] - 2026-12-03

### Added

- **Ear training: chords.** Second module of the Ear section: which quality is it?
  - qualities in three families: triads (major, minor, diminished, augmented, sus2, sus4), sevenths (Δ7, 7, −7, ø7, °7, −Δ7, 7sus4), colors (6, −6, 9, Δ9, −9, 13, 7♭9, 7♯9, 7♯11, 7alt). By default the five sevenths of jazz;
  - voicing: root position, inversions (any chord tone in the bass), or **jazz**: the root low in the bass and a rootless voicing in the middle, from the third or from the seventh, as a pianist comps;
  - played block, arpeggio, or both (arpeggio then block); root on C or random;
  - the same quiz as the intervals: adaptive draw, "Root" button for a reference, score and detail by quality, results kept apart from the intervals.
- `.gitattributes`: LF line endings on every platform (no more warnings on Windows).

### Technical

- New pure module `ear-chords.js`: qualities, settings, voicings (`invert`, `rootless`), questions and notes played.
- `ear.js`: the adaptive draw (`pickWeighted`) and the results work for any items; every question carries its right answer (`answer`).
- `ui/ear.js` is generic: each module (intervals, chords) is described by an `EarModule` (items by group, settings rows, names, draw, notes, reference), the screens are shared.

## [2.28.0] - 2026-12-03

### Added

- **Ear training: intervals.** A new section **Ear** in Practice, first module **Intervals**:
  - settings: intervals to work on (minor second to octave, and compound ones up to the major thirteenth), each with its success rate; played ascending, descending, harmonic or mixed; first note fixed (C4) or random; series of 10, 20 or endless;
  - quiz: the interval is played, tap the answer. Right: the next one comes after a second. Wrong: the right answer is shown and the interval played again, then "Next". "Play again" and "First note" at any time;
  - end of a series: the score and the detail by interval;
  - **adaptive**: an interval often missed comes back more often. Results are kept between sessions and can be reset.
- A **piano-like sound** for ear training, synthesized by the app (clear attack, decay): no sound file, works offline.

### Technical

- New pure module `ear.js`: settings and results (validated), adaptive draw (`nextQuestion`, `weightOf`), notes of a question, answers recorded.
- `audio.js`: `playPiano(events)`. New `ui/ear.js` (screens `ear` and `earQuiz`), `css/ear.css`. Settings and results in the metadata (`ear`, `earStats`).

## [2.27.1] - 2026-12-02

### Technical

Cleanup, no change for the user.

- `metronome.js` (1188 lines) is split into `metronome/meter.js`, `metronome/plan.js` and `metronome/settings.js`; `metronome.js` re-exports them, so callers are unchanged.
- `ui/metronome.js` (1468 lines) becomes a folder `ui/metronome/`: `store` (shared state, elements, hooks so lower modules never import higher ones), `settings`, `sheet`, `pages`, `targets`, `display`, `events`, `lists` (was `ui/metro-lists.js`) and `index`.
- Functions that did several things are split:
  - Categories and File note panels (`ui/folder-sheet.js`): HTML, wiring and a shared backdrop apart; saving the categories moves to the pure module `folders.js` (`saveCategories`, `addCategoryDraft`, `findCategoryNamed`), now unit-tested.
  - Staff drag (`ui/staff/input.js`): the start of a gesture in Write and Edit modes are their own functions.
  - Export (`export.js`): header and each kind of block drawn by its own function.
  - Chord keyboard, settings of the random exercises, clicks of the metronome lists: HTML, ranges and actions apart (tables of actions instead of long `if` chains).

## [2.27.0] - 2026-12-02

### Added

- **✨ Propose an analysis**, at the top of the Analysis tab. Rules, the way a harmony teacher reads a chart, so the result is predictable; you correct it afterwards:
  - **key areas**: a dominant resolving onto a major or minor chord in another key starts a key area when the chart stays in that key for at least 2 measures (Autumn Leaves, All the Things You Are). The area starts at the ii of the cadence, or earlier when the measures before only fit the new key;
  - **degrees** from the key in force, spelled like a major scale (`♭VI`, `♭VII`, borrowed chords too); a diminished chord takes the sharp of the degree below (`♯iv°`);
  - **dominants**: `V` or `V/x` with an arrow when they fall a fifth, `subV` with a dashed arrow when they fall a half step;
  - **ii-V**: a bracket, and `ii/x` when the V is secondary; a ii before a subV is bracketed too;
  - **blues**: a I7 or IV7 without its ii stays I or IV.
- Only chords without an analysis and measures without a key area are filled: what you wrote is kept. The info line says how many chords and key areas were added; ↶ (new in the Analysis tab) takes it all back in one step.

### Technical

- New pure module `auto-analysis.js`: `proposeAnalysis(b)` gives the key areas and chords to add, `applyAnalysis(b, p)` writes them where nothing is set.
- `chords.js`: `chordInfo(c)` gives the root and family of a chord (major, minor, dominant, half-diminished, diminished, augmented); the quality reading is shared with `chordTones`.

## [2.26.0] - 2026-12-02

### Added

- **Harmonic analysis of chord charts**, Berklee style. A third tab in the chart palette, **Analysis**: tap a chord (or move with ◀ ▶), then give it:
  - its **degree** (I to VII, with ♭ or ♯), a **secondary dominant** (`V/IV`) or a **tritone substitute** (`subV`);
  - a **link to the next chord**: bracket for a ii-V, arrow for a resolution, dashed arrow for a resolution by subV. A link that reaches the next line continues there;
  - a **key area**: the key from that measure on (modulation), shown at the top right of the measure. The key of the chart is the starting key.
- The degree is written under its chord. **Settings > Harmonic analysis** chooses the writing: minimal (`ii V I`, the case follows the chord, `ø` and `°` added) or with the quality (`II−7 V7 IΔ7`, as in the chart). Changing it rewrites every chart, nothing to retype.
- The analysis goes into PNG and PDF exports, unless turned off in Settings. Practice items show it too.

### Changed

- With an analysis, a measure of 3 or 4 chords keeps them on one line (smaller), so the links run along it.
- The tabs of the chart palette share the width (three tabs now).

### Technical

- New pure module `analysis.js`: analysis data (`an` per chord slot, `ak` per measure, both validated), writing of a degree (`degreeText`), key in force, next chord, strokes of a link (`linkShapes`).
- `grid.js`: `gridHtml` and `gridSvg` take the analysis to show; `gridLinks` lists the links. On screen, `ui/grid-analysis.js` draws the links over the chart from the places of the degrees, and again when the width changes.

## [2.25.0] - 2026-12-02

### Added

- **More measures per line**, two new settings in Settings > Display, under the staff size:
  - **Note spacing**: Loose, Normal, Tight, Very tight. The notes keep their size, the measures get narrower, so more of them fit on a line. Accidentals, dots and chord symbols keep their room: nothing overlaps.
  - **Measures per line**: Auto, 2, 3, 4, 6 or 8. A line holds at most that many measures and fills the width; the last line takes its share (3 measures out of 4: three quarters). When the next measure does not fit, it goes to the next line rather than squeezing the notes.
  - Both apply to every staff and rhythm line, and to PNG and PDF exports. The preview in Settings follows them.

### Technical

- `layout.js`: `layout()` takes a `LayoutFormat` (`spacing`, `perLine`); `SPACINGS`, `PER_LINE` and `formatOf(meta)` describe the choices. The render and hit testing use the same format (`staffFormat()` in `ui/staff-size.js`).
- Stored in the metadata (`staffSpacing`, `perLine`), absent for the defaults.

## [2.24.0] - 2026-12-02

### Added

- **Staff size**, in Settings > Display: Small (85 %), Normal, Large (120 %), Extra large (140 %), with a live preview on the example staff. Larger staves hold fewer measures per line, so nothing goes past the edge of the screen. It applies to every staff and rhythm line: notes, Placements, random exercises, scales, practice items. Chord charts keep their size.

### Technical

- New `ui/staff-size.js`: a staff is laid out narrower than its box (`staffWidth`), then drawn at the box's width by CSS. Taps, drags and the drag zones convert between screen pixels and layout units with the drawn scale (`drawnScale`).
- Stored in the metadata (`staffSize`, absent for Normal).

## [2.23.0] - 2026-12-02

### Added

- **Metronome lists.** The ★ page has two tabs, Presets and Lists. A list chains presets, each step with its duration: minutes, bars, or "until ▶" (until you skip it). Steps can be reordered. Per list: a pause between two steps (none, 3, 5, 10 or 15 s) and what happens at the end (stop or start again).
  - "▶ Play the list" goes back to the main page, which shows a line: `◀ 2/4 Scales 3:20 ▶ ✕` with a progress bar. ◀ ▶ skip a step, ✕ leaves the list. The mini-bar shows "2/4".
  - Steps change on the beat, also with the screen locked: the whole list is planned by the audio engine, not by the screen.
  - A step plays its preset as it is now; if the preset was deleted, the step keeps the last version it played.
  - Changing the tempo by hand while a list plays lasts until the next step. Stop then Start plays the current step again from its start.
  - A tempo ramp that ends with "stop" does not cut a timed step short: the step stays at the target tempo until its time is up.

### Fixed

- Going back several pages at once (playing a list from its editor) closed only the top page of the metronome.

### Technical

- New pure module `metro-lists.js`: validation, steps, the plan given to the engine (one segment per step), length of a list.
- `metro-engine.js`: `playList`, `skipList`, `clearList`; in stream mode each step ends on a barline and the pause is silence, so step changes stay on time while the screen is off. `position()` gives the step and the time spent in it.
- `nav.js`: a `popstate` closes every overlay above the history entry it lands on.
- Lists are stored in the metadata (`metroLists`), 30 lists of 24 steps at most.

## [2.22.0] - 2026-12-02

### Added

- **Scales: the diminished note sets on the circle of fifths.** A diminished scale has only three transpositions: the scales a minor third apart share their notes (C = E♭ = F♯ = A whole-half). With the diminished family and a mode chosen, the tonics of each set get the same colour and number (① ② ③), and a square joins them on the circle. Between whole-half and half-whole the colours turn by one place: C half-whole has the notes of D♭ whole-half.

### Technical

- `scales.js`: `diminishedSet(tonic, mode)` gives the note set (0, 1 or 2) of a diminished scale.
- The colour is not the only cue: each tonic carries its number, also read by screen readers ("C, note set 1").

## [2.21.0] - 2026-11-30

### Added

- **Scales: the two diminished scales**, a third family next to major and melodic minor:
  - **whole-half** (`1 2 ♭3 4 ♭5 ♭6 6 7`), over diminished seventh chords;
  - **half-whole** (`1 ♭2 ♯2 3 ♯4 5 6 ♭7`), over dominants: 7♭9, 13♭9, 7♯9.
  - Eight notes: one letter is used twice, each note written after its degree (from C: D♭ **and D♯**, on the same line). No key signature, every accidental in the staff. One octave of eighths fills a measure.
  - "At random" for the family now draws among the three families.

### Changed

- The header of a scale shows a diminished scale by its short name ("C half-whole"); the line below starts with the family.

### Technical

- `scales.js` describes a mode by its degrees (`degreeLabels`): the sound, the letters and the line under the staff all come from them, so a scale may have eight notes. A family has either a parent scale (`steps`) or the degrees of each mode (`degrees`), and the key signature it uses (`key`).
- A mode index the family does not have (after switching family) is drawn; the settings screen falls back to the first mode.

## [2.20.0] - 2026-11-29

### Added

- **Scales: the melodic minor scale and its seven modes**: melodic minor, Dorian ♭9, Lydian augmented, Lydian ♭7, Mixolydian ♭13, Locrian ♮9, altered. Choose the family (major, melodic minor, or either at random), then the mode.
  - Written with the key signature of the parent minor key, plus the accidentals of the raised 6th and 7th (C melodic minor: three flats, A♮ and B♮). Beyond six accidentals there is no key signature and every accidental is written (G altered). An accidental is written once per measure, as in print.
  - A note that would need a double accidental is written as its neighbour (F altered: F G♭ A♭ A C♭ D♭ E♭), and a natural tonic keeps its name (C altered, not B♯ altered).
- **Degrees**: under the staff, each note of the octave with its degree (`1 ♭2 ♭3 ♭4 ♭5 ♭6 ♭7`), for every scale.
- **Chords**: the line "Over:" gives the chords each mode fits (G altered: G7alt; D Dorian: D−7).

### Changed

- The tonics are laid out on a **circle of fifths**, "At random" in the middle.
- Random draws: "At random" in the modes draws within the family; "At random" for the family draws the family and the mode.

### Technical

- `scales.js` spells any mode letter by letter (`spellScale`), with its key signature, degrees (`degreeLabels`) and chords (`modeChords`); families in `FAMILIES`. Settings gain `family` (older settings read as major).

## [2.19.0] - 2026-11-29

### Added

- **Scales** (Practice › Exercises): the seven modes of the major scale (Ionian, Dorian, Phrygian, Lydian, Mixolydian, Aeolian, Locrian) on any tonic, written on a staff, to read and play.
  - Each mode is written with the **key signature of its parent major scale**, never with accidentals in the staff; the tonic is spelled accordingly (C♯ dorian with five sharps, F locrian with six flats).
  - Settings: mode and tonic (in circle-of-fifths order, or at random), 1 to 3 octaves, low, middle or high on the staff, up, down or up and back, quarters, eighths or triplets, treble or bass clef, instrument. A transposing instrument reads its own written scale. Settings are kept.
  - The names of the notes are shown under the staff. **Listen** plays the scale (tempo, swing, loop, count-in as in the other exercises), each note highlighted. With a random mode or tonic, ↻ draws another scale.
  - **+ Add** puts it into a note and/or a program, where it stays the same.

### Technical

- New pure module `scales.js` (modes, spelling from the parent key, writing, seeded draw), screens in `ui/scales.js`, settings in `meta.scale`.
- `pitch.js` exports `degreeOf` and `degreeAcc` (the accidental a key signature gives a degree).

## [2.18.0] - 2026-11-18

### Added

- **Random chord charts** (Practice › Exercises): a chart of 1 to 64 bars where every chord is drawn at random, with no rule between chords. Every root, and every quality: triads, sixths and 6/9, every kind of seventh (major, minor, minor-major, dominant, half-diminished, diminished), extensions (9, 11, 13), altered dominants (♭9, ♯9, ♯11, ♭13, ♯5, alt), sus2, sus4 and add9. No inversions.
  - Settings: 4/4 or 3/4, number of bars, one or two chords per bar (or either at random), flats, sharps or both. They are kept for next time.
  - The chart has a number: ↻ draws another one. **Listen** plays it (tempo, swing, loop as in the other exercises), highlighting each bar.
  - **+ Add** puts it into a note (new or existing) and/or a program. In a program the chart stays the same at every session.

### Fixed

- Playback of three chord qualities: add9 no longer adds a seventh, sus2 is no longer played as sus4, and a minor 11 now has its 11th.

### Technical

- New pure module `random-grid.js` (qualities, seeded draw, settings), screens in `ui/random-grid.js`. Settings in `meta.rgrid`.
- A practice "exercise" item holds either a rhythm line (`staff`) or a chord chart (`grid`).

## [2.17.1] - 2026-11-17

### Added

- **Practice: start on any item.** Each item of a program has its own ▶: the session starts right on it, without going through the ones before. Tapping the name still opens its settings; **Start** still begins with the first item.

### Fixed

- Typing in a text block no longer makes the page jump to the top of the note. On a phone, each key resized the field, the page got shorter for an instant and the browser pulled the scroll position up; it is now kept.

## [2.17.0] - 2026-11-17

### Added

- **Chords on a staff.** The new **+♪** button of the palette stacks notes: while it is on, a tap on the staff adds a note to the note before the cursor (Write) or to the selected note (Edit), at the tapped pitch; a tap on a note already there removes it. A tap on another note makes it the target. Up to six notes, with their own accidentals (♭ ♮ ♯ chosen before the tap).
  - Engraved as expected: one stem for the chord, a note a second away on the other side of the stem, accidentals in columns so they never overlap.
  - Ties, dots, beams, barline splits, dragging (the whole chord moves), transposing instruments and playback all take every note.
- **Several staves in one block**, up to four, joined by a brace: a piano on two staves, a sax over a piano. **+ Staff** in the block's tools adds one under the staff being edited (a bass staff under a treble one).
  - Each staff has its own clef (treble, bass or rhythm line), instrument and notes; time signature, tempo and swing are shared. The key signature is the same concert key on every staff (a B♭ part gets two more sharps).
  - Notes that start together are **aligned** across the staves, whatever their rhythm. A staff that stops earlier gets a narrow blue zone where its next note goes.
  - A tap on a staff makes it the one being edited; the header menus show and change that staff ("Staff 2/3"). A tap on a **clef** opens the staff menu: clef, move up or down, add a staff below, remove (a staff with notes asks for a second tap).
  - Barlines run through every staff; a barline or a repeat set on one staff goes to all. **Listen** plays every staff together, each one highlighted; measure selection and loops cover the whole block.

### Technical

- New pure modules: `noteheads.js` (chord notes, engraving of seconds and accidentals), `parts.js` (staves of a block, `partView` to edit a staff as if it were a block), `score.js` (measures merged across staves, sound events with chords and staves, measure segments).
- `staffEvents` and `staffSegment` (`rhythm.js`) became `scoreEvents` and `scoreSegment` (`score.js`). `resolvePitches` gives every pitch of a chord; `resolveMidis` stays for the item's own note.
- The layout works in **columns**: every start time on any staff is one column, as wide as its widest item. One staff gives the same result as before. `geom` takes the staff index; `bandAt` finds the staff under a y.
- Data: an item may carry `x` (stacked notes `{ s, a }`), a staff block `more` (other staves `{ clef, items, tr, ks }`). Both are validated by `sanitize.js`; older notes load unchanged.
- A unit test checks that every module of `js/` is in the service worker's offline list.

## [2.16.0] - 2026-11-14

### Added

- **Practice notebook.** The Practice screen ("Travail" in French) lists your **programs**: as many as you like, each a list of things to practise in your order.
  - An item is a free text ("Scales in 12 keys"), a note, one block of a note, or an exercise. Drag ≡ to reorder; tap an item for its duration, metronome, move or delete.
  - A **duration is optional**. Without one, a quiet stopwatch runs; with one, a ring counts down, a soft chime plays at zero, then the session waits for you.
- **Sessions.** ▶ plays a program one item at a time: the item fills the screen (staves and charts with their own Listen button), the metronome sits at the bottom with − + and play. ‹ › and "2 / 5" go anywhere, in any order; ✕ leaves at any time, nothing lost. The screen stays on.
  - The metronome takes the item's settings, or its note's. In the metronome sheet, **Save for this item** keeps the current ones in the program.
  - The **tempo is noted by itself**: the metronome tempo when you leave an item, if it played. No typing.
- **History**: sessions by day, time and tempo of each item. Tap a tempo to correct it, ✕ to remove a session. Tap an item for its **tempo curve**, session after session.
- **Add to…** on random exercises and on each Placements series: one tap puts the line into a new note, an existing note (with a caption "Exercise 482 · 7/8 · ♩ = 90") or a program.

### Changed

- Staff blocks keep the practice time signatures (9/8, 3/8, 5/8, 7/8) and odd groupings (7/8 as 2+2+3) when an exercise lands in a note; the block's time menu shows its own time signature.
- Backups are format v3: they include programs and sessions. v1 and v2 backups still import.

### Fixed

- Opening the notebook while another tab still holds the older database now waits for it, instead of falling back to the old `localStorage` copy (matters with this version's schema change).

### Technical

- New pure module `practice.js` (validation, sessions, tempo history, curve geometry), screens in `js/ui/practice/`. IndexedDB schema version 2 with `programs` and `sessions` stores; `localStorage` fallback.
- `registerScreen` takes an optional `leave` hook; `goChild` takes an id.
- The metronome sheet saves into a "target" each screen declares (`registerMetroTarget`): the note, or the session item.

## [2.15.1] - 2026-11-12

### Added

- **Metronome: quintuplets, sextuplets and septuplets** (5, 6 and 7 clicks per beat), with a level bar per click like the others.

### Changed

- The subdivision choices are now numbered by **clicks per beat**, 1 to 7, in the body font: no more note glyphs, which Android drew as colored emoji.
- **License**: Inkline is now proprietary, all rights reserved (it was GPL v3). Copies of earlier versions obtained under the GPL stay under it.
- The **dotted eighth and sixteenth** choice is gone: it played the same as eighths with swing at 75 %, now labelled "dotted" on the swing slider. Settings and presets that used it are converted.

## [2.15.0] - 2026-11-12

### Added

- **Metronome from a block.** Staff and chart headers get a metronome button, next to Listen. It opens the metronome on the block's time signature and tempo (6/8 at ♩ = 90 becomes ♩. = 60) and its swing (eighths at 67 %; a chart swings when its style does). A banner says so, with **Undo** to get the previous settings back.
- **Metronome settings in a note.** Opened from a note, the main page has a **Save to the note** button. Open the metronome from that note later and its settings come back, with the same banner and Undo. The button turns into "Saved in the note" when nothing changed, "Update the note" otherwise; ✕ removes the settings from the note. They travel with a shared note.
- **Polyrhythm**, on a new page: a second voice plays 2 to 16 even hits over 1 to 4 bars, on top of the pulses (3 over one bar of 4/4 is 3:4, 5 over two bars is 5:8). Its own sound, a level bar per hit (tap to mute, slide to set). On the main page, a row of small lights under the bars follows the hits. A hit on a silenced pulse is silent too.
- **Lock-screen player** (experimental): while the metronome plays, a looping near-silent audio file gives Android its media player on the lock screen, with play/pause and ⏮ ⏭ for tempo −5 / +5.

### Technical

- `fromBlock`, `polyHits`, `withPoly`, `sameAsStored` in `metronome.js`; a looping cycle lasts a common multiple of the silence cycle and the polyrhythm bars. `note.metro` is validated field by field in `sanitize.js`.
- CSP: `media-src 'self' blob:` for the in-memory silent WAV.

## [2.14.0] - 2026-11-12

### Added

- **Metronome: Silences**, to work on the inner tempo. The click stops, you keep going alone, and when it comes back you hear whether you drifted. Four modes on the new Silences page:
  - **Off**;
  - **Whole bars**: X bars with click, Y without (1 to 8 each);
  - **Random**: 10 to 90 % of the pulses silenced at random (a silenced pulse takes its subdivisions with it);
  - **Growing**: random silences going from one share to another (0 % to 70 %…) over 1 to 30 minutes, then staying there.
    The lights go on in grey during the silence.
- **Metronome: Tempo ramp** (speed trainer), on the new Ramp page: from the tempo of the main page to a target, by steps (+4 every 4 bars…), going up or down. At the end: stay at the target, start again, or stop. During the ramp, the big number and the mini-bar show the tempo playing, with a progress bar on the main page. Setting the tempo by hand starts the ramp again from there.
- Silences and ramp can be combined.

### Changed

- "Every other bar" leaves the Jazz page: "once per bar" plus Silences 1 + 1 does the same. Settings saved with it are converted.

### Technical

- The engine still loops one pre-rendered cycle when it can (whole-bar silences included). With a ramp or random silences, every bar differs: it plans the bars (`planBar`) and renders them by chunks of about 4 s, scheduled at exact audio times, 12 s ahead while the page is visible and 80 s once hidden (Chrome may then run timers only once a minute). A change drops what comes after the next bar line and plans again from there.

## [2.13.0] - 2026-11-11

### Changed

- **Metronome: a pared-down screen.** The main page keeps only what is used every time: the level bars (which are also the lights), the tempo, and Start. Everything else moved to sub-pages, each opened from a row that shows its current value: Time signature, Subdivision, Sound, Jazz, Options, and Presets (★). Android's back button returns from a sub-page to the main page.
- **TAP** is now a small outlined button next to the tempo, far from the wide Start button: the two are no longer confused. Tapping the tempo number in rhythm works too; dragging it still changes the tempo.
- − and + sit next to the number: a tap moves by 1, holding moves by steps of 5.
- The time signature page holds the menus, the group limits (tap between two bars) and what the tempo counts; the subdivision page holds the choices, a small bar per click and swing; sound and jazz are simple lists; options are switches with a short explanation.

## [2.12.0] - 2026-11-11

### Changed

- **Metronome: any time signature.** Two menus replace the list: the top number (1 to 32) and the bottom number (2, 4, 8 or 16), so 15/16 or 11/8 are possible. A third menu holds shortcuts to the usual ones (4/4, 3/4, 6/8, 7/8 in its three groupings…).
- **One level bar per pulse**, from 0 (silent) to 4 (full), instead of strong / normal / muted. Tap a bar to switch it off and on again (it keeps its level), slide up or down to set its level. The bars are also the lights.
- **Groups** in /8 and /16: the default grouping comes first (7/8 = 2+2+3, 15/16 = 4+4+4+3), a menu offers the others, and a tap between two bars splits or joins a group. Each group starts with an accent.
- **Subdivisions** in /2 and /4 now have a small bar per click, with the same levels: accent the "and" of each beat, mute one sixteenth out of four… The global subdivision volume is gone.
- The tempo counts pulses, or groups when they are all equal (6/8 counts dotted quarters by default). Switching between the two keeps the speed.
- Settings and presets of 2.11 are converted.

## [2.11.1] - 2026-11-11

### Added

- Metronome: 6/4 and 7/4 time signatures.

## [2.11.0] - 2026-11-11

### Added

- **Metronome, from every screen.** The ♩ button in every header opens it over the current screen; Android's back button closes it and leaves the screen as it was.
  - Tempo from 20 to 400: drag the big number up or down, −5 −1 +1 +5 (hold to repeat), or **tap tempo** (average of the last 4 taps). The Italian marking is shown under the number.
  - Every time signature of the practice screens, odd meters included (7/8 as 2+2+3, 2+3+2 or 3+2+2). The tempo counts quarter notes in x/4, dotted quarters in 6/8, 9/8, 12/8 and eighths in 5/8 and 7/8.
  - **Accents per beat**: tap a beat to switch it between strong, normal and muted.
  - **Subdivisions**: eighths, triplets, sixteenths, dotted eighth and sixteenth, with their own volume.
  - **Swing** on eighth subdivisions, from straight to 75 %.
  - **Jazz modes**: click on 2 and 4 only; click once per bar (on the beat of your choice), optionally every other bar.
  - Five sounds: click, woodblock, cowbell, cross-stick, hi-hat.
  - **Presets**: save the current settings under a name, load, rename, delete.
  - Options: vibration and full-screen flash on each beat, keep the screen on.
- **Mini-bar**: while it plays, the collapsed metronome stays at the bottom of every screen (beat lights, tempo − +, stop, expand), above an open palette.
- The metronome keeps playing with the screen locked: one cycle is rendered in advance and looped by the audio hardware, with no script running.
- One tempo at a time: playing a staff, a chart or a practice exercise stops the metronome, and the other way round.

### Changed

- New icon for the Practice button on the home screen; the metronome icon now opens the metronome.

### Technical

- New pure modules `metronome` (settings, cycle sounds, tap tempo, presets) and `metro-clock` (timing of a looping cycle, seamless swaps on any change), with unit tests; `metro-engine` renders and loops the cycle.
- The 2.10 engine spike and its test panel are removed (`js/ui/metro-spike.js`, `css/metro-spike.css`).
- `ui/nav` handles overlays with their own history entry (`openOverlay`, `closeOverlay`).

## [2.9.1] - 2026-11-11

### Changed

- **Code documentation in English.** Every comment and JSDoc block (JavaScript, CSS, HTML), the README, the test names, the CI workflow and the generated documentation are now in English. The code itself is unchanged: an automated check compared the token stream of every file before and after.
- Interface texts are not affected: the app still follows the phone's language (English or French).

### Technical

- Fixed outdated module names in `index.html` comments (`ui/nav`, `ui/staff/palette`).
- `css/base.css` lists the `chord-keys` stylesheet.
- From now on, changelog entries and commit messages are in English.

## [2.9.0] - 2026-11-11

### Ajouté

- **Interface en anglais et en français.**
  - Au premier lancement, l'appli suit la langue du téléphone (du navigateur) : français si elle est en français, anglais sinon.
  - Options › Langue : Automatique, English ou Français. Le choix est retenu.
  - Tout est traduit : écrans, palettes, clavier d'accords, panneaux, messages, entraînement, exports PNG et PDF, note d'exemple.
  - Noms de notes selon la langue : Do Ré Mi en français (« Si♭ 4 »), C D E en anglais (« B♭4 »). Les accords chiffrés restent identiques.
  - Les dates suivent la langue (« 11 nov. », « Nov 11 »).

### Technique

- Nouveaux modules `i18n` (`t('clé', { n })`, pluriels par `Intl.PluralRules`, détection), `lang-init` (importé en premier par `main`), dictionnaires `locales/en` et `locales/fr` (317 textes).
- Textes fixes de `index.html` : attributs `data-i18n` et `data-i18n-attr`.
- Tests : mêmes clés dans les deux langues, chaque clé utilisée existe, aucune variable locale `t` ne masque la fonction de traduction ; tests d'interface en anglais.
- Le manifeste d'installation est en anglais.

## [2.8.8] - 2026-11-10

### Corrigé

- **Écoute des grilles : on n'entendait pas toujours le changement d'accord ni le mouvement de basse** (par exemple Fmaj7 → F♯ø7).
  - La nappe était jouée sans fondamentale. Or Fmaj7 sans fa et F♯ø7 sans fa♯ donnent tous deux la, do, mi : les deux accords sonnaient pareil. La fondamentale fait maintenant partie de la nappe.
  - La basse jouait entre 82 et 155 Hz avec un son très filtré, là où un haut-parleur de téléphone ne rend presque rien. Elle a maintenant un son de basse pincée, riche en harmoniques et doublé d'une octave douce : sur un haut-parleur de téléphone simulé, elle ressort environ 6 fois plus fort, sans être plus lourde au casque.

## [2.8.7] - 2026-11-10

### Corrigé

- **Ajouter une catégorie ne marchait pas au téléphone.**
  - Panneau « Ranger la note » : le champ « + Nouvelle catégorie » n'avait pas de bouton et attendait la touche Entrée, que le clavier d'Android n'envoie pas toujours (pendant qu'il propose des mots). Il a maintenant un bouton **Ajouter**, et la touche ✓ du clavier marche aussi.
  - Panneau des catégories : la touche ✓ du clavier dans « Nouvelle catégorie » enregistrait et fermait le panneau, en perdant le nom tapé. Elle ajoute maintenant la catégorie.
  - Un nom tapé mais pas encore ajouté n'est plus jamais perdu : « Enregistrer » ou « Fini » l'ajoutent aussi.

## [2.8.6] - 2026-11-10

### Ajouté

- **Catégories dans les dossiers.** Chaque dossier peut avoir ses propres catégories (par exemple Technique, Son, Impro dans « Saxophone »). Elles ne sont pas partagées entre dossiers.
  - Une note peut avoir **plusieurs** catégories ; elle apparaît alors dans chacune.
  - Accueil : dans un dossier, une deuxième rangée de puces (Tout, chaque catégorie, Sans catégorie, +). Sur « Tout », les notes sont rangées **en sections repliables**, une par catégorie dans l'ordre choisi, puis « Sans catégorie ». L'état replié est mémorisé.
  - Toucher une catégorie la choisit : la liste ne montre plus qu'elle. Une nouvelle note créée là prend le dossier et la catégorie.
  - Toucher la catégorie déjà choisie, ou « + », ouvre le panneau des catégories : ajouter, renommer, changer l'ordre (↑ ↓), supprimer. Supprimer une catégorie ne supprime aucune note.
- **Ranger une note** : le menu de dossier en haut d'une note devient un bouton « ● Saxophone › Technique, Son » qui ouvre un panneau : le dossier, puis ses catégories à cocher, avec création d'une catégorie ou d'un dossier sur place.
- Recherche et « Toutes » : la catégorie s'affiche à côté du dossier de chaque note.

### Modifié

- Changer une note de dossier efface ses catégories (elles appartiennent à l'ancien dossier).
- Un fichier de note partagé n'emporte pas ses catégories, comme pour le dossier.
- Restaurer une sauvegarde dans un dossier qui existe déjà lui ajoute les catégories qui lui manquent.

### Technique

- `folders` : `addCategory`, `catsOf`, `inCategory`, `countByCategory`, `groupByCategory`, `deleteCategory`, `moveCategory`, `fileNote` ; champs `cats` du dossier et de la note, validés par `sanitize` ; métadonnées `catSel` et `catFold`.

## [2.8.5] - 2026-11-10

### Ajouté

- **Clavier d'accords** à la place du clavier du téléphone, dans la grille et pour l'accord d'une note. Plus de majuscules ni de « b » à taper.
  - Ligne 1 : la fondamentale (C à B) et ♭ ♯. Après `/`, la même ligne donne la basse.
  - Lignes 2 et 3 : la couleur en un toucher (7, −7, Δ7, ø7, °7, 7alt, 6, −6, +, sus4, 7sus4, 9, −9, Δ9, 7♭9, 7♯9, 13). La même touche deux fois retire la couleur.
  - `⋯` : pavé détaillé pour les accords rares (−, Δ, ø, °, +, sus, add, alt, 2 à 13, ♭5, ♯5, ♭9, ♯9, ♯11, ♭13).
  - Dernière ligne : `/`, N.C., répétition de mesure, `␣` (deuxième accord dans la mesure), effacer, annuler, Suivant (mesure suivante) ou OK (accord d'une note).
  - Aperçu de la mesure en cours, avec la couleur choisie surlignée sur le clavier.
  - `⌨` repasse au champ texte (pour coller un accord ou écrire au clavier d'ordinateur), `♫` revient au clavier d'accords.
  - Grille : une seule annulation par mesure saisie.
- **Palette de grille en deux onglets** : Accords et Structure (sections, voltas, reprises, barres, insertion et suppression de mesure).

### Modifié

- **Affichage des accords comme dans iReal Pro**, partout (grille, portées, exports) : `−7`, `Δ7`, `ø7`, `°7`. Toutes les écritures (`m7`, `-7`, `maj7`, `^7`, `m7b5`, `h7`…) donnent le même affichage. L'accord au-dessus d'une note a maintenant sa couleur en exposant, comme dans la grille.

### Technique

- Nouveaux modules `chord-keys` (pur) et `ui/chord-keyboard`, feuille `css/chord-keys.css`. Les accords du clavier sont enregistrés en notation iReal (`-7`, `^7`, `h7`, `o7`), déjà lue par l'écoute, la transposition et l'export iReal.

## [2.8.4] - 2026-11-10

### Ajouté

- **Sélection de mesures à l'appui long**, sur les portées, les lignes rythmiques, les grilles, les séries des Placements et les exercices aléatoires.
  - Appui long sur une mesure (environ une demi-seconde) : un cadre l'entoure et le téléphone vibre.
  - Sans lever le doigt, glisser étend la sélection à d'autres mesures, dans les deux sens et sur plusieurs lignes. La page ne défile pas pendant ce glisser.
  - Une barre apparaît au-dessus : **▶ Jouer d'ici** pour une mesure (jusqu'à la fin), **🔁 Boucle** pour plusieurs (le passage en boucle). ✕ ou un toucher ailleurs efface la sélection et arrête sa lecture.
  - Dans une note, la lecture commence par une mesure de décompte. Dans l'entraînement, le réglage Décompte est respecté.
  - Une reprise comprise dans la sélection est jouée dépliée. On part toujours du premier passage par la mesure choisie.
  - Grille : une case vide ou un « % » joue l'accord qu'on entendrait en partant du début.
  - Une note liée depuis la mesure précédente est attaquée au début de la sélection.
- Le toucher simple, le glisser de note et le bouton Écouter ne changent pas.

### Technique

- `rhythm.staffSegment` ; `audio.playStaff` : options `from` / `to` ; `audio.playGrid` : options `from`, `to`, `loop`, `countIn` ; `layout` : `mrects` (place de chaque mesure) ; nouveau module `ui/measure-select`.

## [2.8.3] - 2026-11-09

### Ajouté

- **Instruments transpositeurs.** Chaque portée a un menu Instrument : en ut, si♭ (trompette, clarinette, sax soprano), si♭ ténor, mi♭ alto, mi♭ baryton, fa, sol.
  - Les notes s'écrivent et se lisent comme le musicien les lit ; l'écoute joue le son réel.
  - L'étiquette de l'instrument (E♭, B♭, F, G) est affichée au-dessus du chiffrage, sur la portée, dans les exports PNG et PDF.
  - Sur une portée vide, on change simplement d'instrument.
  - Sur une portée qui a déjà des notes, l'appli demande quoi en faire : **transposer** (même son ; notes, armure et accords chiffrés sont réécrits) ou **garder l'écriture** (les notes ne bougent pas, c'est le son qui change).
  - La transposition garde l'orthographe musicale (do majeur au sax alto donne la majeur, avec do♯, fa♯ et sol♯ à l'armure). Une armure de plus de 7 altérations passe à l'enharmonique (ré♯ majeur devient mi♭ majeur).
  - Une note qui sortirait de la portée est ramenée d'une octave, avec un message.

### Technique

- Nouveau module pur `transpose` ; `model` : `INSTRUMENTS`, `instrumentOf`, champ de portée `tr` ; `chords` : `transposeChord` ; `pitch.resolveMidis` renvoie le son réel.

## [2.8.2] - 2026-11-09

### Ajouté

- **Glisser une note pour la placer.** Le doigt n'est pas toujours précis : la note suit maintenant le doigt tant qu'il reste posé, et elle est posée en le levant.
  - Mode Écrire : en touchant la zone d'insertion (ou la zone d'ajout en fin de portée).
  - Mode Modifier : en touchant la note sélectionnée.
  - Pendant le geste, on entend chaque changement de hauteur, et une bulle au-dessus du doigt affiche le nom de la note.
  - Tout le geste compte pour une seule annulation. Un simple toucher marche comme avant.
  - Ailleurs sur la portée, la page défile toujours normalement.
- **Notes plus aiguës** : jusqu'au ré 7 en clé de sol (six lignes supplémentaires), au lieu du mi 6. La portée s'agrandit vers le haut seulement quand une note dépasse l'ancienne limite.

### Modifié

- Les croches ligaturées très aiguës (ou très graves) ont des hampes qui descendent (ou montent) jusqu'à la 3e ligne, comme les notes seules : la ligature ne se perd plus dans les lignes supplémentaires.

### Technique

- `model` : `STEP_MIN`, `STEP_MAX`, `STEP_FIT` ; `layout` : `padTop` ; `ui/staff/input` : `bindStaffInput`, calques `drag-zone` en `touch-action: none` (le navigateur décide de faire défiler avant que le code ne s'exécute).

## [2.8.1] - 2026-11-09

### Modifié

- **Exercices aléatoires : 1, 2 ou 4 mesures** (au lieu de 4, 8 ou 12). Un ancien réglage à 8 ou 12 repasse à 4.
- **Jamais deux fois la même mesure dans un exercice.** Avant, seule la répétition immédiate était évitée. Le tirage se fait maintenant parmi les mesures pas encore sorties, ce qui garantit l'absence de doublon sans boucle de retirage. Chaque départ garde la même chance de sortir.
- Si les réglages ne permettent pas assez de mesures différentes (une note, une seule position permise…), un message le signale sur l'écran des réglages.

## [2.8.0] - 2026-11-08

### Ajouté

- **Exercices aléatoires** (Entraînement › Rythme) : 4, 8 ou 12 mesures à lire, tirées au hasard.
  - Réglages : mesure, longueur, nombre de notes par mesure (de… à…), positions permises pour la première note de chaque mesure (choisies en notation), subdivision (croches ; doubles et triolets plus tard).
  - Écran de lecture : l'exercice en grand, son numéro (↻ pour un autre), une barre en bas avec le tempo (− / +), le swing, la **lecture en boucle** et les réglages du métronome (⚙).
  - Un exercice est décidé par ses réglages et son numéro : le même numéro redonne le même exercice.
- **Toutes les mesures dans les Placements** : 2/4, 3/4, 4/4, 5/4, 3/8, 6/8, 9/8, 12/8, 5/8 (2+3 ou 3+2), 7/8 (2+2+3, 2+3+2 ou 3+2+2).
  - Mesures composées : chaque temps de 3 croches s'écrit selon l'usage (noire pointée, croche + noire, demi-soupir + deux croches…), deux temps vides voisins deviennent une demi-pause pointée.
  - Mesures asymétriques : écrites groupe par groupe, ligatures et métronome suivent le groupement choisi (7/8 en 2+2+3 : trois clics inégaux).
  - Le métronome mémorise les temps choisis pour chaque mesure.

### Modifié

- **Placements en sections repliables** : une section par position de la première note, titrée en notation (silences puis croche), sans texte de comptage (il reste lu par les lecteurs d'écran). Seule la première est dépliée ; « Tout déplier / Tout replier » ; ▶ joue une section même repliée (et la déplie). En-tête : « 28 mesures · 7 départs ».
- Les portées des sections ne sont dessinées qu'à l'ouverture, et la lecture ne redessine plus toute la série à chaque note : les grosses séries (924 mesures en 12/8 à six notes) restent fluides. Pendant la lecture, la page suit la note jouée.
- Le tempo reste donné à la noire dans toutes les mesures.
- Le swing n'est proposé qu'en mesure simple (x/4).

### Technique

- Nouveaux modules : `exercise` (tirage, pur), `ui/exercises`, `ui/drill-kit` (pièces communes de l'entraînement).
- `model` : `defaultGroups`, `meterGroups`, `groupStarts` ; champ de bloc `groups` (groupement des croches). Ligatures (`beamGroups`) et métronome s'appuient dessus ; sorties identiques à la 2.7 pour les mesures déjà existantes.
- `audio.playStaff` : option `loop`.
- Réglages : `meta.drill` (mesure, temps du métronome par mesure, boucle ; l'ancien format est repris) et `meta.gen`.

## [2.7.0] - 2026-11-08

Version de nettoyage : aucun changement visible. Vérifié : sorties des moteurs identiques, captures d'écran identiques au pixel près (18 écrans, clair et sombre) à la 2.6.1, exports PNG identiques.

### Ajouté

- **Tests d'interface dans le dépôt** (`tests/e2e/`, `npm run test:e2e`) : 17 parcours rejoués dans un vrai navigateur avec Playwright (saisie et modes, mise en mesure, armure, triolets, rechargement, migration, dossiers, recherche, tri, sauvegarde, blocs réduits, partage PNG / PDF / .inkline, entraînement et métronome, hors ligne).
- **Intégration continue** (GitHub Actions) : `npm run check` et les tests d'interface à chaque push.
- `scripts/dev.mjs --static` : sert l'appli telle qu'en production (utilisé par les tests).

### Modifié

- **Bloc portée découpé** : `ui/staff-ui.js` (839 lignes) devient le dossier `ui/staff/` : `index` (enregistrement), `view` (en-tête, dessin), `input` (toucher, modes), `palette`, `bars`, `chord`, `shared` (socle commun). Le graphe des modules reste sans cycle.
- **Fonctions longues découpées** : écran Options (une fonction par section), éditeur de dossier, palette de portée (table d'actions), lecteur iReal (table de jetons), mise en mesure (`cutAtBars`, `valuesFor`, `piecesFrom`). Les deux derniers ont été comparés à la 2.6.1 sur des dizaines de milliers d'entrées aléatoires : sorties identiques.
- **Feuilles de style par zone** : `css/app.css` (1 806 lignes) devient 12 fichiers chargés dans le même ordre (l'ordre est documenté dans `css/base.css`).
- 14 exports qui ne servaient qu'à leur propre module sont redevenus privés.

### Corrigé

- Refus d'un triolet qui passerait la barre : l'état d'avant est maintenant restauré entièrement (une liaison retirée sur la note précédente revenait mal).
- Le sous-menu des barres indique correctement la barre d'une note coupée par une barre de mesure.

### Retiré

- `npm run serve` (il demandait Python) : remplacé par `npm run dev`.

## [2.6.1] - 2026-11-08

### Corrigé

- **Durée qui grossit à l'infini** (mode Modifier) : basculer le point d'une double croche plusieurs fois de suite ajoutait un temps à chaque bascule. La différence entre une double croche et une double croche pointée (1/8 de temps) ne s'écrit pas en silences ; le silence de compensation, impossible à écrire, était alors remplacé par erreur par un soupir entier. Désormais :
  - une différence plus petite qu'une double croche n'est pas compensée : la suite se décale, et l'opération inverse la ramène ;
  - un silence n'est entamé que si ce qu'il en reste s'écrit ;
  - un silence de compensation qui tombe hors de la grille est écrit d'un bloc au lieu d'être perdu ou faussé.

### Ajouté

- **Environnement de développement** : réglages VS Code partagés (`.vscode/`), et `npm run dev`, un serveur d'aperçu qui recharge l'appli à chaque enregistrement (compatible avec la Content Security Policy, contrairement à l'extension Live Server).

### Tests

- Toutes les valeurs (ronde à double croche) dans quatre contextes : basculer le point 12 fois ne fait jamais varier la durée de plus d'une demi-valeur, et chaque aller-retour redonne la même durée.
- Test aléatoire (fuzz) : 300 portées au hasard, 6 changements de durée chacune ; la durée totale ne varie jamais plus que la note modifiée. Vérifié aussi hors suite sur 144 000 opérations et 6 chiffrages (dont 3/4, 6/8, 12/8), avec en plus la stabilité de la remise en mesure. 87 tests au total.

## [2.6.0] - 2026-11-08

Mise en mesure automatique : liaisons aux barres et compensation par des silences.

### Ajouté

- **Liaisons automatiques aux barres de mesure** : une note qui déborde de sa mesure est coupée à la barre et liée à la suite. Noire, noire, ronde en 4/4 donne noire, noire, blanche⁀ | blanche. Le reste est écrit en valeurs usuelles (points compris), sur plusieurs mesures si besoin. Les silences sont coupés de la même façon, sans liaison.
  - Le découpage se refait après chaque modification (insertion, suppression, changement de durée ou de mesure) : une note coupée redevient entière si elle tient de nouveau dans sa mesure.
  - On ne coupe qu'aux barres : à l'intérieur d'une mesure, l'écriture reste celle de l'utilisateur (syncopes comprises).
  - Les liaisons posées à la main ne sont jamais touchées.
  - Une note coupée se comporte comme une seule note : la toucher la sélectionne en entier (surlignée en entier), la palette affiche sa valeur totale, ⌫ l'efface en entier, et le curseur d'insertion ne se place jamais au milieu.
- **Compensation par des silences** (mode Modifier), comme dans MuseScore :
  - raccourcir une note ajoute un silence de la différence (noire → croche + demi-soupir) : la suite reste à sa place ;
  - allonger une note mange d'abord les silences qui la suivent (l'aller-retour noire → croche → noire redonne la mesure de départ) ; s'il n'y en a pas assez, la suite se décale et les barres sont recoupées.
- **Changer la mesure** (4/4 → 3/4…) recoupe toute la portée.
- **Triolets** : un triolet ne peut pas traverser une barre. L'ajout est refusé, avec un message dans la palette.

### Détails

- Les portées écrites avant la 2.6 ne sont pas modifiées à l'ouverture : elles sont remises en mesure à la première modification.
- Format : les morceaux créés automatiquement portent `auto: true` (et `tie: true` pour une note). Les versions précédentes les affichent comme des notes liées normales.

### Développement

- `js/measure-fit.js` : notes logiques, découpage aux barres, écriture des durées (`decompose`), compensation (`resizeEvent`). Fonctions pures, 14 tests (`tests/measure-fit.test.js`). 85 tests au total.

## [2.5.1] - 2026-11-07

### Modifié

- **Nouvelle icône** dessinée par Nathan : portée, note et plume, sur fond crème. Versions arrondie (« any »), plein cadre pour les icônes adaptatives d'Android (« maskable », 192 et 512 px), icône pour iOS (180 px) et SVG (onglet du navigateur).
- L'écran de démarrage de l'appli installée prend le fond crème de l'icône.

## [2.5.0] - 2026-11-07

Saisie des portées repensée, et armures.

### Ajouté

- **Deux modes de saisie**, choisis en haut de la palette, comme le mode « N » de MuseScore :
  - **Écrire** (par défaut) : la palette règle toujours la prochaine note. Un curseur d'insertion indique où elle arrivera. Toucher une note y place le curseur, sans rien modifier : on peut **insérer une note au milieu** de la portée, dans la zone bleue qui s'ouvre. ◀ ▶ déplacent le curseur, ⌫ efface la note juste avant lui.
  - **Modifier** : toucher une note la sélectionne, la palette la modifie, ◀ ▶ passent à la voisine, toucher plus haut ou plus bas la déplace.
  - Passer de l'un à l'autre se fait d'un toucher et reprend là où on en était (la note avant le curseur devient la sélection, et inversement). « Terminé » ne sert plus qu'à fermer la palette.
- **Armure** pour les portées (pas les lignes rythmiques) : de 7 bémols à 7 dièses, choisie dans l'en-tête du bloc, avec la tonalité majeure et mineure correspondante. Elle est dessinée au début de chaque ligne, prise en compte à l'écoute, et une altération écrite la remplace jusqu'à la barre (un bécarre annule le dièse de l'armure). Le nom de la note sélectionnée en tient compte.

### Modifié

- La ligne d'aide de la palette passe sous la rangée des modes.

### Développement

- `pitch` : `keyAcc`, `degreeOf`, ordres des dièses et des bémols ; `resolveMidis` applique l'armure.
- `layout` : largeur de l'armure (`ksw`) et trou d'insertion (`insertAt`, `insertX`).
- `render-staff` : dessin de l'armure ; zone d'insertion au curseur.
- 7 tests de plus (armure, insertion, validation). 71 au total.

## [2.4.1] - 2026-11-06

### Corrigé

- **Doubles croches en swing** (signalé par un utilisateur) : à l'écoute, quatre doubles croches sur un temps étaient jouées inégales (1/3, 1/3, 1/6, 1/6 du temps), parce que la déformation du swing, pensée pour les croches, s'appliquait aussi à elles. Désormais, le swing ne s'applique qu'aux temps écrits en croches ; un temps qui contient des doubles croches (ou une croche pointée suivie d'une double) est joué droit, comme on le fait en jazz pour un passage en doubles. L'écriture n'est pas concernée.

### Développement

- `rhythm.straightBeats` : temps à jouer droits malgré le swing. 1 test de plus, 65 au total.

## [2.4.0] - 2026-11-06

Entraînement rythmique : séries, swing et métronome.

### Ajouté

- **Séries** : les placements sont regroupés selon la position de la première note, chaque série sur une seule portée (plusieurs lignes si besoin) dans une carte numérotée. Avec une seule note par mesure, les 8 placements forment une seule série.
- **Écouter** joue toute la série.
- **Swing** : les croches sont jouées swing.
- **Métronome** :
  - tu choisis les temps qui cliquent (1, 2, 3, 4 ; par exemple seulement 2 et 4) ;
  - accent sur le 1 (optionnel) ;
  - mesure de décompte avant de démarrer (optionnelle) ;
  - « Couper le rythme » : seul le métronome joue, pour jouer les rythmes soi-même. La lecture continue de surligner les notes.
- Tous ces réglages sont mémorisés.

### Modifié

- Le comptage « 1 et 2 et… » au-dessus des mesures est retiré.
- Le clic de métronome a un son distinct de celui des lignes rythmiques.

### Corrigé

- Le bouton « Swing » des portées dans les notes avait repris, depuis la 2.0, le style des puces de dossiers (fond sombre). Il retrouve son style d'origine.

### Développement

- `audio.playStaff` accepte des options de lecture (décompte, temps du métronome, accent, rythme coupé).
- `placements.js` : `groupSeries`, `placementSeries`, `seriesBlock`. 2 tests de plus, 64 au total.

## [2.3.0] - 2026-11-06

Première brique de l'**entraînement** : les placements rythmiques.

### Ajouté

- **Section Entraînement**, ouverte par l'icône de métronome sur l'accueil. Elle regroupera les exercices ; le premier est Rythme › Placements.
- **Placements** : tu choisis le nombre de notes par mesure (1 à 8) et l'appli génère toutes les façons de les placer sur les 8 croches d'une mesure de 4/4 (8 placements pour une note, 28 pour deux, 56 pour trois, 70 pour quatre…).
  - Écriture d'usage : noire sur le temps, demi-soupir + croche sur le contretemps, deux croches ligaturées sur un temps plein, pas de syncope, demi-pause seulement sur les temps 1-2 ou 3-4.
  - Chaque placement affiche le comptage (« 1 et 2 et… ») avec les positions jouées en gras, et peut être écouté au tempo choisi.
  - Le nombre de notes et le tempo sont mémorisés.
  - Doubles croches et triolets sont annoncés (« bientôt »), pas encore disponibles.
- Le bouton retour d'Android remonte d'un écran à la fois (Placements → Entraînement → accueil).

### Développement

- `js/placements.js` : génération des combinaisons et règles d'écriture, en fonctions pures.
- `js/ui/training.js` : écrans Entraînement et Placements.
- Mise en page : option `justify` pour étirer une mesure sur toute la largeur (utilisée par les placements, sans effet sur les notes).
- Navigation : écrans enfants (`goChild`) et historique qui mémorise l'écran.
- 4 tests (`tests/placements.test.js`), dont la vérification que chacune des 255 mesures générées dure exactement 4 temps. 62 tests au total.

## [2.2.0] - 2026-11-04

Blocs longs réduits : une longue portée ou une longue grille ne prend plus tout l'écran.

### Ajouté

- **Réduire un bloc long** : une portée, une ligne rythmique ou une grille de 5 lignes ou plus a un bouton « Réduire ▴ ». Réduite, elle n'affiche que ses 3 premières lignes, avec un fondu et un bouton « Afficher tout · N lignes ▾ ».
- **Option « Réduire automatiquement les blocs longs »** (Options › Affichage), désactivée par défaut. Un choix fait à la main sur un bloc (déplier ou réduire) l'emporte toujours sur l'option.
- Toucher un bloc réduit l'ouvre en édition : il s'affiche en entier tant qu'on l'édite, et aucune note n'est posée par erreur. Avec l'option automatique, il se réduit de nouveau quand on passe à autre chose.
- Un bloc réduit peut être écouté sans être déplié.

### Détails

- L'état réduit est mémorisé dans la note, sans changer sa date de modification, et n'est pas modifié par « Annuler ».
- Il n'est pas transmis dans un fichier `.inkline` partagé : chez le destinataire, c'est son option qui décide.
- Les exports PNG et PDF montrent toujours les blocs en entier.

### Développement

- `js/folding.js` (règle de décision, pure et testée) et `js/ui/fold.js` (bouton, fondu, interception des touchers).
- 3 tests (`tests/folding.test.js`). 58 tests au total.

## [2.1.0] - 2026-11-04

Nouveau stockage : le carnet passe de `localStorage` à IndexedDB. Rien ne change à l'écran.

### Modifié

- **Stockage dans IndexedDB** : une entrée par note et par dossier, au lieu d'une seule chaîne JSON pour tout le carnet.
  - Capacité : des centaines de Mo au lieu d'environ 5 Mo.
  - Rapidité : une modification n'écrit plus que la note concernée, au lieu de réécrire tout le carnet à chaque frappe.
  - Quand l'app passe en arrière-plan, l'écriture attend que les données soient physiquement sur le disque.
- Les Options (À propos) indiquent le stockage utilisé.

### Migration

- Automatique au premier lancement : notes et dossiers sont copiés de `localStorage` vers IndexedDB en une seule transaction (tout ou rien). Si l'app est fermée pendant la copie, elle recommence au lancement suivant.
- La copie n'a lieu que vers une base vide : des données déjà présentes dans IndexedDB ne sont jamais écrasées.
- L'ancien carnet reste dans `localStorage`, intact, comme filet de sécurité.
- Si IndexedDB est indisponible, l'app continue avec `localStorage`, comme avant.

### Ajouté (développement)

- `js/db.js` : petite couche au-dessus d'IndexedDB (ouverture, lecture, écriture en transaction), documentée pour les débutants.
- 6 tests (`tests/storage-idb.test.js`) : migration, base déjà remplie jamais écrasée, écriture ciblée, suppressions, dossiers, repli sur `localStorage`. 55 tests au total. Dépendance de développement : `fake-indexeddb`.

## [2.0.0] - 2026-11-04

Organisation des notes : dossiers, recherche, tri, épingles.

### Ajouté

- **Dossiers** : une barre de dossiers défile en haut de l'accueil (`Toutes · tes dossiers · Non classées · +`), avec le nombre de notes de chacun et une pastille de couleur (8 couleurs, adaptées au mode sombre).
  - Créer un dossier : `+` dans la barre, « + Nouveau dossier » dans les Options ou dans le sélecteur d'une note.
  - Modifier ou supprimer : toucher de nouveau le dossier sélectionné, « Modifier » au-dessus de la liste, ou la section Dossiers des Options. Supprimer un dossier ne supprime aucune note : elles passent dans « Non classées ».
  - Une note créée depuis un dossier est rangée dedans.
- **Sélecteur « Dossier »** sous le titre de chaque note.
- **Épingle** dans l'en-tête d'une note : les notes épinglées restent en tête de liste, quel que soit le tri.
- **Recherche** dans toutes les notes : titres, textes et accords (grilles et accords des portées). Insensible à la casse et aux accents ; `B♭7` et `Bb7` sont équivalents. Tous les mots tapés doivent être présents.
- **Tri** sur l'accueil : modifiées récemment, créées récemment ou titre (A → Z). Le choix est mémorisé pour chaque dossier.
- Les cartes, la mosaïque et la liste indiquent le dossier de chaque note (dans « Toutes » et dans les résultats de recherche) et les notes épinglées.
- Section **Dossiers** dans les Options.

### Modifié

- **Sauvegarde du carnet, format 2** : elle contient maintenant les dossiers. Les sauvegardes des versions précédentes restent importables. Importer une sauvegarde ajoute les dossiers manquants sans modifier ceux qui existent.
- **Une note partagée (.inkline) ne transporte ni son dossier ni son épingle** : chez le destinataire, elle arrive dans « Non classées ».
- Ranger une note (dossier, épingle) ne change pas sa date de modification.
- **Architecture de l'interface** : fin des imports circulaires. Les écrans (accueil, note, options) et les blocs musicaux s'enregistrent auprès de deux registres (`ui/nav`, `ui/blocks`) ; l'ancien `ui/views.js` est découpé en `ui/home`, `ui/note`, `ui/nav`, `ui/blocks`, `ui/common`, `ui/icons` et `ui/folder-sheet`.
- Choisir deux fois le même fichier à importer fonctionne (le sélecteur de fichier est remis à zéro).

### Migration

- Automatique et sans perte : au premier lancement de la 2.0, toutes les notes existantes sont « non classées ». Le format des notes est inchangé (deux champs optionnels en plus : `folder`, `pinned`).

### Tests

- 12 nouveaux tests (`tests/folders-search.test.js`) : dossiers, recherche, tri, validation des dossiers importés, sauvegarde v2 (aller-retour), import d'une sauvegarde v1, note partagée sans rangement. 49 tests au total.

## [1.7.5] - 2026-11-04

Version technique : aucune nouvelle fonctionnalité, l'app se comporte exactement comme la 1.7.0.

### Modifié

- **Lisibilité du code** :
  - formatage automatique de tout le code (Prettier) : une instruction par ligne, lignes de 110 caractères au plus ;
  - découpage des fonctions les plus longues en étapes nommées : rendu des portées (`staffSvg`, une fonction par couche de dessin), mise en page (`layout`), grille du mode écran (`gridBlockEl`) et de l'export (`gridSvg`) ;
  - noms de variables explicites et constantes nommées à la place des nombres magiques ;
  - commentaires et graphe des modules mis à jour.
- Les fonctions internes ne sont plus exportées : l'interface publique de chaque module se limite à ce qui sert ailleurs.
- Outils de développement : `npm run lint` (ESLint), `npm run format` (Prettier), `npm run check` (tout d'un coup).

### Supprimé

- CSS mort hérité des anciennes versions (section « Sauvegarde » de l'accueil, numéro de version de l'accueil, séparateur de palette inutilisé).
- Une ligne redondante dans l'import iReal.

### Corrigé

- Message périmé après l'import d'une playlist dans une grille : la playlist s'importe depuis les Options, plus depuis l'accueil.
- L'export en image ne dépend plus de la mise en forme exacte de `css/fonts.css` (un reformatage du fichier faisait perdre les polices dans les images exportées).

### Tests

- 37 tests (3 nouveaux : décodage iReal direct, pagination du PDF, lecture des polices).
- Vérification de non-régression : sorties des moteurs de rendu identiques au caractère près à la 1.7.0 sur 86 cas ; export PNG et PDF identiques au pixel près.

## [1.7.0] - 2026-11-04

### Ajouté

- **Trois affichages de la liste**, au choix dans Options > Affichage des notes (choix mémorisé) :
  - **Cartes** : l'affichage habituel ;
  - **Mosaïque** : cartes carrées, 2 par ligne, avec un aperçu adapté au contenu (début de la portée en zoom, premiers accords d'une grille, ou début du texte) ;
  - **Liste** : une ligne par note, avec titre, date de modification, date de création et résumé du contenu.
- **Date de création** des notes, remplie automatiquement. Les notes existantes la reçoivent au premier lancement (approximée par leur date de modification, puis figée). Une note reçue garde sa date de création d'origine.
- Les exports PNG et PDF affichent la date de création.

## [1.6.1] - 2026-11-04

### Corrigé

- Mise à jour de l'app : le service worker pouvait reprendre d'anciens fichiers dans le cache HTTP du navigateur (GitHub Pages les garde 10 minutes), et l'app restait sur l'ancienne version. Le préchargement passe maintenant toujours par le réseau.

## [1.6.0] - 2026-11-04

### Ajouté

- **Écran Options** (roue crantée sur l'accueil) : exporter et importer le carnet, importer depuis iReal Pro, version, nouveautés et documentation du code.
- **Rappel de sauvegarde** : la date de la dernière sauvegarde est affichée dans les Options, et un point apparaît sur la roue crantée après 30 jours sans export.
- **Bouton retour d'Android** : il ramène d'une note ou des Options à la liste au lieu de fermer l'app.

### Modifié

- L'accueil ne montre plus que les notes : les sections « Sauvegarde » et « iReal Pro » ont rejoint les Options.
- Le bouton iReal de chaque grille (export de la grille) reste dans le bloc.

## [1.5.0] - 2026-11-04

### Ajouté

- **Partager une note** (bouton « Partager » en haut de chaque note) :
  - **Fichier Inkline** (`.inkline`, par défaut) : la note reste modifiable et écoutable chez la personne qui la reçoit ;
  - **Image PNG** : la note entière (titre, textes, portées, grilles), lisible sans l'app ;
  - **PDF A4** : pages coupées entre deux blocs quand c'est possible.
  - Sur Android, le menu de partage du téléphone s'ouvre (WhatsApp, Messages, mail…) ; sinon le fichier est téléchargé.
- **Importer une note reçue** : le bouton « Importer un fichier » de l'accueil accepte les `.inkline` ; la note est ajoutée (jamais écrasée) puis ouverte.

### Sécurité

- Toute donnée importée (note reçue, sauvegarde, lien iReal) ou relue du stockage est **validée** champ par champ ; un fichier piégé ne peut plus injecter de code.
- **Échappement systématique** de toutes les valeurs insérées dans le HTML et le SVG.
- **Content Security Policy** : seuls les scripts de l'app peuvent s'exécuter.
- Les **polices sont hébergées dans le dépôt** : l'app ne contacte plus Google Fonts (ni aucun autre serveur), et fonctionne entièrement hors ligne.

### Modifié

- « Exporter » sur l'accueil devient « Exporter le carnet » (sauvegarde complète), « Importer » devient « Importer un fichier ».

## [1.4.0] - 2026-11-04

### Ajouté

- **Liaisons de prolongation** (bouton ‿) : deux notes liées sont jouées comme une seule note tenue. Elles sont dessinées du côté opposé aux hampes, y compris par-dessus une barre de mesure ou un retour à la ligne (deux demi-liaisons).
  - Note sélectionnée : ‿ la lie à la suivante, qui prend la même hauteur.
  - Sans sélection : la prochaine note ajoutée prolonge la dernière (la hauteur touchée est ignorée).
  - Une note liée garde la hauteur de la précédente, altérations comprises, même dans la mesure suivante.
- **Triolets** (bouton 3) : 3 notes dans le temps de 2, de la croche à la noire, groupes mixtes acceptés (noire + croche). Crochet « 3 » au-dessus du groupe, ligature propre au triolet, lecture exacte.
  - Le swing ne déforme pas les triolets.
- Documentation du code générée avec JSDoc (dossier `docs/`), avec le README comme page d'accueil.
- Tests unitaires (`npm test`, 24 tests sur le rythme, les hauteurs, la mise en page, les grilles et iReal).
- `README.md` : architecture, arborescence, procédure de publication.

### Modifié

- **Refonte du code** : le fichier unique est découpé en modules ES natifs (`js/`), commentés en JSDoc, toujours sans framework ni étape de build. La logique musicale (modules purs) est séparée de l'interface (`js/ui/`).
- L'application s'appelle désormais **Inkline** (titre, icône installée).
- Palette de portée : annuler et effacer remontent sur la ligne du haut, pour faire de la place à ‿ et 3.
- Supprimer une note retire la liaison qui y menait ; déplacer une note liée entraîne les notes qui lui sont liées.

### Compatibilité

- Les notes existantes sont conservées (même stockage, format rétrocompatible).

## [1.3.0] - 2026-11-04

### Ajouté

- Bloc **Grille** (style iReal Pro), à côté de Texte, Portée et Rythme : 4 mesures par ligne, accords chiffrés avec qualités en exposant (Δ, –, ø, °, alt…).
- Saisie rapide des accords : on tape les accords d'une mesure séparés par des espaces, Entrée passe à la mesure suivante, et `|` remplit plusieurs mesures d'un coup (`F7|Bb7|F7|Cm7 F7`).
- Dans une mesure : `/` prolonge l'accord précédent, `NC` indique _no chord_, `%` répète la mesure précédente.
- Repères de structure : sections (A, B, C, D, Intro), 1re et 2e fins (volta), reprises, double barre et barre de fin.
- Réglages de la grille : tonalité (majeure ou mineure), mesure, style, tempo.
- Lecture audio de la grille (basse + accords, charleston sur 2 et 4 dans les styles swing). Les reprises et les 1re et 2e fins sont respectées.
- **Export vers iReal Pro** : bouton « Ouvrir dans iReal Pro » (lien `irealb://`) et « Copier le lien ».
- **Import depuis iReal Pro** : collage d'un lien `irealb://` ou `irealbook://`, ou ouverture du fichier `.html` partagé par iReal Pro. Depuis l'accueil, une playlist entière crée une note par morceau.
- Accords non reconnus soulignés en rouge pendant la saisie.
- Numéro de version affiché en bas de l'accueil.

### Modifié

- Les palettes de saisie restent au-dessus du clavier Android au lieu d'être cachées dessous.
- Les boutons d'ajout de bloc tiennent sur une seule ligne (4 boutons).

## [1.2.1] - 2026-11-04

### Modifié

- Justification automatique : avec une barre de fin, la dernière ligne s'étire jusqu'au bord si elle occupe déjà plus de 50 % de la largeur.
- Les lignes de la portée s'arrêtent à la barre de fin au lieu de continuer jusqu'au bord.

## [1.2.0] - 2026-11-03

### Ajouté

- Barres de mesure : simple, double, barre de fin, début et fin de reprise. Une barre posée ferme la mesure même si elle est incomplète.
- Après une barre de fin, aucune nouvelle mesure n'est proposée (fin de motif).
- Lecture audio des reprises (la section est jouée deux fois).

### Modifié

- Les altérations sont réinitialisées à chaque barre de mesure.

## [1.1.0] - 2026-11-03

### Modifié

- Mode silence plus lisible : quand il est actif, les boutons de durée affichent pause, demi-pause, soupir, demi-soupir et quart de soupir.

## [1.0.0] - 2026-11-03

### Ajouté

- Première version : notes composées de blocs texte, portée (clé de sol ou de fa) et ligne rythmique.
- Saisie des notes au toucher sur la portée : durées de la ronde à la double croche, points, silences, altérations.
- Accords chiffrés au-dessus des notes, ligatures automatiques des croches et doubles croches.
- Lecture audio avec tempo et option swing.
- Application installable, fonctionnement hors ligne, notes stockées sur le téléphone, export et import d'une sauvegarde `.json`.
