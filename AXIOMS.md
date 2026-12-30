# Axioms

Rules that are always true of Inkline, each one proven by an automatic test. They are the safety net of every
change: `npm test` runs them all in a few seconds (`npm run test:e2e` for those that need a browser).

- **Random**: the rule is checked on 300 random inputs (`tests/axioms/gen.js`: seeded generators, no
  dependency). A failure prints its seed and the smallest input that still fails.
- **Corpus**: the rule is checked on real files.
- **Static**: the rule is checked on the code itself, without running it (`tests/axioms/code.js`).
- **E2E**: the rule is checked in a real browser.

```bash
npm test                                              # everything
node --test tests/axioms/music.test.js                # one file
AXIOM_SEED=3870704350 node --test tests/axioms/…      # replay a failure from its seed
AXIOM_RUNS=5000 node --test tests/axioms/…            # dig deeper
node scripts/fetch-corpus.mjs                         # OpenEWLD corpus of A15 (never committed)
```

When an axiom falls: reduce the case, add it as a fixed test, fix the code. If the rule itself was wrong, correct
it here.

## Data (`data.test.js`, `history.test.js`)

| Id  | Axiom                                                                                                                                                                                                  | Checked by          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| A1  | Validating twice gives the same as validating once: notes, every type of block, folders, programs, sessions, settings.                                                                                 | random              |
| A2  | Validation never throws, whatever it is given. Only known fields come out; an optional one is absent, never `false`. Sizes are limited for the data of others only, never for the user's own notebook. | random              |
| A3  | Saved then loaded (IndexedDB, or localStorage), or exported then imported, a notebook is the same, however large. Only the sound files of transcriptions stay out of the exports (A34).                | random              |
| A4  | Notes and backups of every format since 1.0 (v1, v2, v3) still load, whole.                                                                                                                            | files (`fixtures/`) |
| A5  | A shared `.inkline` note carries no folder, pin or category. A sheet of the library is never filed nor pinned, and never in the lists of the notebook.                                                 | random, static      |
| A22 | The blocks of a note have distinct ids.                                                                                                                                                                | random              |

## Music (`music.test.js`, `../e2e/click.spec.js`)

| Id  | Axiom                                                                                                                                                                                                                                                                                 | Checked by          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| A6  | Staff position and MIDI pitch agree in both clefs and every key. A written accidental holds until the end of its measure. Changing the instrument there and back gives the same sounds, except notes moved by an octave to stay on the staff (the app says so).                       | exhaustive, random  |
| A7  | Fitting into measures leaves no measure too long, keeps the total, the pitches and the marks, and changes nothing the second time. Triplets are moved whole: one that would cross a barline is left as it is (the interface refuses it).                                              | random              |
| A8  | Playback ends, plays every measure at least once and follows the same order for a staff and a chart. A final barline ends a chart where it is.                                                                                                                                        | random, usual forms |
| A9  | The chords played follow one another, without gap or overlap. A tied note does not play the same chord again; a different symbol on it is played.                                                                                                                                     | random              |
| A10 | One sound per note and per pass, with the duration written (tied notes added up). With swing, a full measure keeps its length and its beats.                                                                                                                                          | random              |
| A23 | A part of a staff played alone starts at 0 and lasts its own duration.                                                                                                                                                                                                                | random              |
| A24 | The click of a block falls on the beats of the measures as written: a pickup is the end of a measure, an incomplete measure is as short as its notes. The count goes on without a missing or added beat from the count-in to the first pass, and from one pass of a loop to the next. | random, e2e         |

## Metronome (`metronome.test.js`)

| Id  | Axiom                                                                                                                                                                                                                                                                  | Checked by |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| A39 | In a series of time signatures, every bar starts where the one before ends, with its own beats, round after round: any time signature, group, equivalence, tempo, polyrhythm or grouping. Rendered in one piece or cut into chunks, the sounds fall at the same times. | random     |

## Drawing and touch (`drawing.test.js`, `../e2e/axioms.spec.js`)

| Id  | Axiom                                                                                                                                                                                                                                           | Checked by                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| A11 | One geometry: a tap where a note is drawn finds that note, its staff and its pitch, and changes nothing. In Write mode, the zones that add a note hold none.                                                                                    | random, e2e                            |
| A12 | Any staff or chart can be drawn, as well-formed SVG or HTML, where the text of the user stays text.                                                                                                                                             | random                                 |
| A13 | At every zoom, from 50 to 140 %, nothing goes past the width and taps stay right.                                                                                                                                                               | random, e2e                            |
| A25 | The clefs and the key signature are on their lines: the curl of the treble clef turns around the G line, the dots of the bass clef are on either side of the F line, each accidental is on its note.                                            | ink measured in the browser, every key |
| A26 | No sign is drawn over another one: clef, key and time signatures, notes, accidentals, flags, chord symbols, triplets, endings, barlines. Excepted: a tie over a barline or an accidental, and a measure wider than the line, which is squeezed. | random, ink measured in the browser    |
| A27 | The band of a staff holds everything its notes draw: stems, beams, accidentals.                                                                                                                                                                 | random                                 |

## Recordings (`transcription.test.js`, `sounds.test.js`, `../e2e/transcription.spec.js`)

| Id  | Axiom                                                                                                                                                                                                                                                                             | Checked by                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| A29 | A passage of a transcription starts at 0 or later and lasts at least 0.5 s; the list is sorted, ids are distinct. Changing one passage changes no other. The one that loops exists. The speed is between 25 and 200 %, by steps of 5 %.                                           | random                        |
| A30 | Every form of a YouTube link gives the same video; any other text is refused, without an error, in bounded time.                                                                                                                                                                  | random                        |
| A31 | A loop always goes back to the start of its passage, once a lap, at most 50 ms after its end by the clock of the player, at every speed.                                                                                                                                          | random, simulated player, e2e |
| A32 | A sound file stays stored while a note uses it. The cleaning at startup deletes only unused files, never one added within the hour.                                                                                                                                               | random                        |
| A33 | A sound file is stored whole, byte for byte, once whatever the number of notes. A file that is refused (size, room, format, failed write) leaves nothing, and the note is unchanged.                                                                                              | random, e2e                   |
| A34 | A sound file is in no backup and in no shared note: only its name, size, length and fingerprint are.                                                                                                                                                                              | random                        |
| A35 | Nothing is asked of YouTube before the user accepted it. Its player only gets the id of the video and the commands, never a note. Only its own messages are heard; whatever they hold, the values kept are bounded, and none is stored.                                           | random, e2e                   |
| A36 | Every field of text has a limit. Any text, typed, pasted or read from a file, is read in a time in proportion to its length, and is shown as a text on every screen. The key of the YouTube search goes to Google's service only: never in an address, a backup or a shared note. | static, hostile texts, e2e    |
| A37 | The sound taken out of a video is the same: same data, same order, same times. The file kept holds nothing else: no picture, place, date nor title. The same video always gives the same file.                                                                                    | random, e2e                   |
| A38 | Any video file, even damaged or crafted, gives a sound or a refusal that says why, in a time and a memory in proportion to its real size. The sound is never larger than the video. A video is never stored whole; a sound file is stored as it is (A33).                         | random, crafted files, e2e    |

## Imports (`imports.test.js`, `../sheets.test.js`)

| Id  | Axiom                                                                                                                                                                                                                                                             | Checked by     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| A14 | Any text is read as ABC without an error, in bounded time, into blocks ready to be stored. The measures keep the durations of the file (pickup, free meter), on every staff. A measure longer than its meter is drawn as several, its notes split at the barline. | random         |
| A15 | The same for MusicXML, and for a ZIP archive, cut or corrupt. A hole in a staff becomes a rest. The 502 scores of OpenEWLD are all read, their staves together.                                                                                                   | random, corpus |
| A16 | The public-domain tunebook gives 41 sheets, with nothing ignored.                                                                                                                                                                                                 | corpus         |

## Code (`project.test.js`, `html-flow.js`)

| Id  | Axiom                                                                                                                                                                                                                                                                                                                            | Checked by                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| A17 | Both languages have the same keys and parameters; every key used exists and gets its parameters; no text is written in the code of the interface. Messages of internal errors, never shown, are in English.                                                                                                                      | static                    |
| A18 | Every value put in HTML or SVG goes through `esc()`, or cannot hold a text from outside: its origin is followed through the whole app. The exceptions are listed with their reason. Built selectors go through `CSS.escape()`. No inline script, no other origin than the frame of the YouTube player and Google's search (A35). | static                    |
| A19 | The offline cache holds exactly the files the page needs. One version everywhere.                                                                                                                                                                                                                                                | static                    |
| A20 | Pure modules import only pure modules and touch nothing of the browser (`i18n` sets the language of the page if there is one). The base of the interface imports no screen. No import cycle, no orphan module, `lang-init.js` first.                                                                                             | static                    |
| A21 | Every module and every exported function is documented, and `npm run docs` gives no warning (the latter checked before each release, not by a test).                                                                                                                                                                             | static                    |
| A28 | No color, text size, corner or floating shadow is written outside the tokens of `css/base.css`, except the sizes of the music itself. Every token used exists. In both themes, text has a contrast of at least 4.5:1 on the backgrounds it is put on.                                                                            | static (`styles.test.js`) |

## Not covered

- The sound itself (`audio.js`, `metro-engine.js`): only the list of events it plays is checked, not the timing of
  the browser. For transcriptions, the place where the browser really goes back in a compressed file: a variable
  bitrate mp3 may land up to a few tenths of a second away.
- The microphone and pitch detection on real voices.
- PNG and PDF files as opened by other apps: only the SVG they are made from is checked.
- The order of blocks, the shape of beams and ties, and everything a matter of taste: no rule says when they are
  right.
- A18 follows values, not their type: the properties it trusts (`TRUSTED` in `project.test.js`) hold as long as
  `sanitize.js` bounds them, which A1 and A2 check.
