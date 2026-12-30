# Inkline

Music notebook for Android phones: text, staves (with chords, and up to four staves joined by a brace), rhythm lines and chord charts in a single note, entered with a finger and playable.

Progressive web app (PWA) with **no framework and no build step**: native ES modules served as is, installable and usable offline. The interface is in English or French (2.9).

## Getting started

```bash
npm install        # development tools only (JSDoc, Prettier, ESLint, Playwright…)
npm test           # unit tests (node:test)
npm run test:e2e   # interface tests in a real browser (Playwright)
npm run lint       # code analysis (ESLint)
npm run format     # automatic formatting (Prettier)
npm run check      # format + lint + tests: run before every commit
npm run docs       # generates the documentation in docs/
npm run dev        # live preview on http://localhost:5500 (automatic reload)
```

The first time on a computer, before `npm run test:e2e`: `npx playwright install chromium` (downloads the test browser).

The app itself needs no installation: any static HTTPS server will do (GitHub Pages, for example).

## Development environment

The project is set up for **Visual Studio Code** (`.vscode/` folder, shared in the repository): on opening, VS Code suggests the recommended extensions, **ESLint** (errors underlined live) and **Prettier** (formatting on every save, with the project settings).

**Live preview**: `npm run dev` (in the VS Code terminal), then open `http://localhost:5500/`. Every save reloads the page.

- Inside VS Code: Ctrl+Shift+P › "Simple Browser: Show" › `http://localhost:5500/`, then drag the tab next to the code.
- The development server (`scripts/dev.mjs`, no dependencies) disables the service worker: no cached version to purge.
- The "Live Server" extension does not fit: it injects a script into the page, which the Content Security Policy blocks.
- To simulate a phone: Chrome developer tools (F12) › phone/tablet icon.
- To debug on a real Android phone (USB debugging on): `chrome://inspect` in Chrome on the computer.

## Tests and continuous integration

- **Unit tests** (`tests/*.test.js`, `npm test`): the pure modules (rhythm, layout, fitting into measures, chords, iReal, storage, translations…), including a randomized test of measure fitting.
- **Axioms** (`tests/axioms/*.test.js`, run by `npm test`): rules that are always true, checked on random data, on real files and on the code itself. The list is in [AXIOMS.md](AXIOMS.md).
- **Interface tests** (`tests/e2e/*.spec.js`, `npm run test:e2e`): Playwright drives a real Chromium in phone format and replays the important flows (staff input, modes, measure fitting, folders, categories, search, backup, collapsed blocks, sharing, practice, measure selection, chord keyboard, chords and several staves, English interface, offline). Tap coordinates are computed by the app's layout engine: the tests do not depend on pixels. The server starts on its own (`scripts/dev.mjs --static`).
- **Continuous integration** (`.github/workflows/check.yml`): on every push, GitHub runs `npm run check` then the interface tests. Results are in the repository's **Actions** tab, and as a green check or red cross next to each commit. On failure, screenshots and traces are attached to the report.

## Code conventions

- **Formatting**: Prettier (`.prettierrc.json`), lines of 110 characters at most. Don't format by hand: `npm run format`.
- **Analysis**: ESLint (`eslint.config.js`), recommended rules + unused variables, `===`, `const`.
- **Exports**: a module only exports what is used elsewhere or tested; the rest is private and shows up in the docs as an inner member (`~`).
- **Comments**: JSDoc in English on every module and function; algorithms are explained at the top of the function.
- **Interface texts**: never written in the code; always `t('key')` from `js/i18n.js`, with the text in `js/locales/en.js` and `js/locales/fr.js` (a test checks both have the same keys).
- **Long functions**: split into named steps (for example `render-staff`: one function per drawing layer).

## Tree

```
index.html            palette markup, CSP, loading of js/main.js
css/*.css             stylesheets by area (order and theme: see css/base.css)
css/fonts.css         declaration of the hosted fonts
fonts/                woff2 fonts (SIL OFL license)
sw.js                 service worker (offline)
manifest.webmanifest  name, icons, "standalone" mode
icon-*.png, apple-touch-icon.png, inkline-icon*.svg   icons (any, maskable, iOS, SVG source)
js/
  main.js             entry point
  util.js             helpers (uid, mod, escaping…)
  model.js            data types (@typedef) and factories
  pitch.js            staff position ↔ MIDI pitch, accidentals, ties
  rhythm.js           measures, triplets, beams, swing
  play-order.js       order of the measures: repeats and endings unrolled (staves and charts)
  score.js            several staves: merged measures, sound events (chords, staves), segments
  parts.js            staves of a block: list, view of one staff as a block, add, move, remove
  noteheads.js        chords: notes of an item, seconds beside the stem, accidental columns
  layout.js           staff layout (columns aligned across staves, line breaking, justification)
  stems.js            stems, beams and triplet marks: how high and low the notes reach (layout + drawing)
  render-staff.js     SVG rendering of a staff
  chords.js           chord symbol parsing, voicings
  grid.js             chord charts: input, durations, playback order, HTML rendering
  ireal.js            iReal Pro import/export (irealb://)
  audio.js            Web Audio synth and sequencer
  block-click.js      click on playback of a staff or chart: settings stored in the block
  mic.js              microphone: pitch of the voice, frame after frame
  storage.js          notebook saving, migration, backup/restore, .inkline files
  practice.js         practice notebook: programs, items, sessions, tempo history
  db.js               thin layer over IndexedDB (open, read, write in a transaction)
  sanitize.js         validation of imported data (allowlist)
  folders.js          folders and categories: model, selection, counters, deletion
  search.js           search (titles, texts, chords, regions) and sort
  transcription.js    transcription block: source, regions, speed, loop, YouTube links
  youtube.js          what the YouTube player and search say, checked; their addresses (2.50)
  yt-search.js        YouTube search with the user's key (2.51)
  timeline.js         timeline of a transcription: ruler, lanes, times as text
  waveform.js         waveform of a recording: cutting an mp3 between frames, peaks
  player.js           plays a sound file slower or faster, pitch kept
  mp4.js              the sound of a video, taken out without converting it (2.52)
  sounds.js           bringing a sound file into the notebook: checks, fingerprint, copy
  folding.js          collapsed display rule for long blocks
  placements.js       rhythm practice: time signatures, subdivisions, writing placements, series
  analysis.js         harmonic analysis of charts: degrees, writing styles, links, key areas
  auto-analysis.js    proposed analysis of a chart (rules: keys, degrees, dominants, ii-V, blues)
  ear.js              ear training: intervals, settings, adaptive draw, results
  ear-bass.js         fixed bass: chords over one bass note, levels, series, roles, spelling, sound
  pitch-detect.js     sung pitch (YIN), smoothing, and the check of a sung arpeggio
  ear-chords.js       ear training: chord qualities, voicings (root, inversions, rootless jazz)
  ear-grid.js         chart dictation: six levels of progressions, sound, checking
  cadences.js         catalogue of cadences: eight families, charts in any key, quiz questions
  random-grid.js      random chord charts: qualities, seeded draw, settings
  scales.js           scales: major, melodic minor and diminished modes, spelling, key signature, degrees, chords
  exercise.js         random rhythm exercises (reproducible draw by number)
  metronome.js        metronome: any time signature, groups, levels, jazz modes, subdivisions, silences, tempo ramp, polyrhythm, grouping, series of time signatures, presets, settings from a block or a note (re-exports the files below)
  metronome/
    dial.js           the dial: one bar as a ring, as SVG (pulses, clicks of the subdivision, polyrhythm, tempo)
    grouping.js       grouping: notes of a group over the barlines, phrase, graduation
    meter.js          time signature, groups, levels, labels, tempo markings, tap tempo
    plan.js           clicks of a bar, polyrhythm, silences, tempo ramp, cycles, chunks
    series.js         series of time signatures: lines, equivalence, place of a bar, settings of one line
    series-edit.js    changes to a series: on or off, lines, bars, equivalence, one line set alone
    settings.js       defaults, validation, consistent changes, presets, settings from a block
    spiral.js         the spiral of the grouping inside the dial, as SVG
    written.js        the grouping written as a rhythm line
  metro-clock.js      metronome timing: beats of a looping cycle, seamless swaps
  metro-lists.js      metronome lists: steps (preset + duration), pause, end, plan for the engine
  metro-engine.js     metronome audio: pre-rendered looping cycle, or bars rendered ahead (plays with the screen locked, lock-screen player, lists)
  transpose.js        transposing instruments: rewriting a staff for another instrument
  chord-keys.js       chord keyboard: effect of each key
  i18n.js             interface language: t('key'), plurals, detection
  lang-init.js        sets the language at startup (imported first)
  locales/en.js       English texts
  locales/fr.js       French texts (same keys, checked by the tests)
  measure-fit.js      fitting into measures: automatic ties at barlines, compensation with rests
  export.js           sharing a note: .inkline, PNG, PDF
  pdf.js              minimal PDF generator (JPEG images)
  history.js          undo (snapshots)
  ui/
    state.js          interface state
    nav.js            screen registry, navigation, Android back button
    blocks.js         musical block registry, active block, undo
    common.js         version, small shared interface helpers
    icons.js          SVG pictograms
    home.js           home: search, folder bar, categories, sort, list
    tabs.js           navigation bar and header of the main screens, backup reminder
    note.js           note screen: title, filing, pin, blocks, sharing
    folder-sheet.js   folder editor, categories panel, File note panel
    fold.js           collapsed long blocks: button, fade, tap
    training.js       Placements screen
    practice/         practice notebook (2.16): hub (practice home), program (editor),
                      session, log (history, tempo curve), item-view (read-only item),
                      add-to ("Add to…" a note or a program), shared
    exercises.js      random exercise screens (settings, playback)
    random-grid.js    random chord chart screens (settings, chart, playback)
    scales.js         scale screens (settings, staff, playback)
    ear.js            ear training (intervals, chords): settings, quiz, results
    block-click.js    metronome button of a block: tap (click on/off), long press (settings)
    update.js         "update available" banner, new version checks
    side.js           notes on the side, on a wide screen with a note open
    keys.js           computer keyboard: note names, durations, arrows, help (?)
    ear-bass.js       fixed bass: settings (path, mode, microphone), session screen
    ear-bass-sing.js  fixed bass, imitate and sing: series of chords over one bass, tuner
    ear-bass-quiz.js  fixed bass, recognize: role of the bass or root of the chord
    ear-bass-kit.js   fixed bass: settings and results kept, names, end of a session
    ear-grid.js       chart dictation: levels, chart to fill, degree buttons or chord keyboard
    cadences.js       cadences: catalogue, card (listen, loop through the keys, analysis)
    drill-kit.js      shared practice pieces (settings, metronome, playback)
    metronome/        metronome sheet (any screen) with its sub-pages, mini-bar, presets, lights, vibration, flash
      index.js        wiring, what other screens use (practice session, note targets)
      store.js        shared state, sheet and mini-bar elements, hooks (no import cycle)
      settings.js     settings changes, tempo without full redraw, hand-over to the engine
      sheet.js        open, close, sub-pages, redraw
      pages.js        HTML of the main page
      panels.js       HTML of the sub-pages: time signature, subdivision, sound, practice tools, options, presets
      targets.js      settings kept in a note or a practice item, settings from a block
      grouping.js     grouping: values as notes, bars of the phrase, spiral or rhythm, lights, notes of the mini-bar
      series.js       series of time signatures: lines under the dial and in the mini-bar, list of lines, equivalence
      display.js      mini-bar, beat lights, ramp, vibration, flash, wake lock
      events.js       taps, drags, form changes
      lists.js        metronome lists: Lists tab, list editor, line of the list playing
    measure-select.js measure selection by long press (play from here, loop)
    chord-keyboard.js on-screen chord keyboard (chart, note chord)
    staff/            staff block: index (registration), view (header, drawing),
                      input (taps, modes, chord mode), palette, bars, chord,
                      part-menu (staff menu), shared (common base)
    grid-analysis.js  Analysis tab of the chart palette, links drawn on screen
    grid-ui.js        chart block: input, palette, iReal panel
    staff-size.js     staff size, note spacing and measures per line chosen in Settings
    options.js        Settings screen: language, display, folders, backup, import, iReal, about
    list-view.js      list displays: Cards, Mosaic, List
    transcription/    recordings: block, table (editing screen), timeline, deck (playback, loop, changes), dock (above the note)
tests/                unit tests of the pure modules
tests/axioms/         axioms: rules always true, see AXIOMS.md
tests/e2e/            interface tests (Playwright)
docs/                 generated documentation (npm run docs)
```

## Architecture

The code is split into two layers:

- **Pure modules** (`model`, `pitch`, `rhythm`, `score`, `parts`, `noteheads`, `layout`, `stems`, `render-staff`, `chords`, `grid`, `ireal`, `folders`, `search`, `folding`, `placements`, `exercise`, `random-grid`, `scales`, `transpose`, `chord-keys`, `measure-fit`, `i18n`, `metronome`, `metro-clock`, `metro-lists`, `analysis`, `auto-analysis`, `ear`, `ear-chords`, `ear-bass`, `pitch-detect`, `ear-grid`, `cadences`, `block-click`, `abc`, `abc-staff`, `sheets`, `xml`, `zip`, `musicxml`, `transcription`, `timeline`, `waveform`, `youtube`, `mp4`): no DOM, no side effects, tested under Node. They hold all the musical and organizational logic.
- **Interface** (`ui/*`, `audio`, `player`, `sounds`, `mic`, `storage`, `main`): wires the logic to the browser.

Screens (`ui/home`, `ui/note`, `ui/options`…) and musical blocks (`ui/staff`, `ui/grid-ui`) **register** at load time with two registries, `ui/nav` and `ui/blocks`, which then call them by name. These registries import no screen: the import graph has no cycle (see the `main` module).

Rendering follows an _immediate mode_ model: the state is changed, then the affected part of the screen is regenerated (template strings → `innerHTML`, SVG as a string). No virtual DOM, no reactivity: at this scale it is the simplest, and fast enough.

The layout engine (`layout`) is used **both** by rendering and by hit testing: what you see and what you touch are computed by the same function.

## Languages

Every visible text goes through `t('key', params)` (`js/i18n.js`). The language is set at startup by `js/lang-init.js`, the first module imported by `main`: `auto` (French if the browser is in French, English otherwise), `en` or `fr`, chosen in Settings › Language. Plurals use `Intl.PluralRules`; static texts of `index.html` carry `data-i18n` attributes. Before the language is set (engine unit tests), the default is French.

## Security

The app has no server and no account: the untrusted input is **imported files** (received note, backup, iReal link, ABC and MusicXML scores, videos), pasted texts, and what YouTube answers. Three independent layers:

1. **Validation** (`sanitize`): all imported or loaded data is rebuilt field by field from an allowlist (types, enumerations, bounds, lengths); invalid ids are regenerated. Sizes are bounded for what comes from someone else, and every field of text has a `maxlength` (`FIELD_MAX`, `util.js`); the user's own notebook (storage, backups) is never cut.
2. **Escaping**: every value inserted into HTML or SVG goes through `esc()`; CSS selectors through `CSS.escape()`.
3. **Content Security Policy** (`index.html`): only the app's `.js` files can run; no third-party origin is contacted, except the frame of the YouTube player (`frame-src https://www.youtube-nocookie.com`, 2.50): it is only opened after the user accepted, is driven by messages without any script of YouTube in the app, and what it answers is checked (`youtube.js`). The search (2.51) calls `https://www.googleapis.com` with the user's own key, kept in the metadata of the device, sent in a header. `media-src blob:` lets the metronome play the near-silent loop it builds in memory (lock-screen player), and the transcriptions play the sound files stored in the notebook.

`tests/security-export.test.js` checks that a booby-trapped file is neutralized.

## Data

See the `model` module for the details of the types. In short:

- a note = a list of blocks (text, staff, chart, transcription);
- a pitch is stored as a **position on the staff** (what you touch), converted to MIDI on demand;
- a chord (2.17) is one item with its own note (`s`, `a`) and the stacked ones in `x` (`[{ s, a }]`);
- a staff block (2.17) is its own first staff (`clef`, `items`, `tr`, `ks`); the other staves are in `more`, with the same four fields. Time signature, tempo and swing are shared;
- durations are in **quarter notes** (dot ×1.5, triplet ×2/3);
- optional fields are absent rather than `false`.

The format is backward compatible: a note created in 1.0 opens in the latest version. Each note carries a creation date (`created`) and a modification date (`updated`); for notes from before 1.7.0, the creation date was initialized with the modification date.

The metronome settings and presets (2.11) are also metadata (`metro`, `metroPresets`). Since 2.15, a note may keep its own metronome settings (`metro`: tempo, time signature, levels, subdivision, jazz, silences, ramp, polyrhythm, grouping, series); they travel with a shared note. A series of time signatures (2.54) is the optional field `seq` of these settings: `{ on, unit, bars, eq, more }`. The settings themselves are its first line, `more` holds the others (`{ bars, eq, num, den, groups, levels, subdiv, subLevels, jazz, onceBeat }`); `unit` is the note the tempo counts, and `eq: [a, b]` (sixteenths) says that note `b` of the line lasts as long as note `a` at the tempo.

Since 2.0, a note can carry `folder` (folder id) and `pinned`; since 2.8.6, `cats` (ids of categories of its folder). Folders `{ id, name, color, created, cats }` are stored separately; a note without a folder, or whose folder disappeared, is "unfiled".

A shared note is an `.inkline` file: JSON `{ app: 'inkline', kind: 'note', version: 1, note }`, **without** `folder`, `cats` or `pinned` (filing stays at home).

A backup is JSON `{ app, version: 3, exported, notes, folders, programs, sessions }` (programs and sessions of the practice notebook since 2.16); `version: 2` (no practice notebook) and `version: 1` (no folders) backups can still be imported. On import, a program replaces ours only when it is newer; a session is added when missing.

## Storage

Since 2.1, the notebook is stored in **IndexedDB** (database `inkline`, stores `notes` and `folders`, one entry per note and per folder; since 2.16 also `programs` and `sessions`, schema version 2; since 2.48 `audio`, version 3). The metadata (display, selected folder, sorts, language, last backup date) stay in `localStorage` (key `inkline-meta`).

- **Migration**: on the first launch of 2.1, the `localStorage` notebook (keys `carnet-portees-v1` and `inkline-folders`) is copied in one transaction, only if the database is empty. The old copy is kept, frozen at the migration date.
- **Writes**: only the changed note is written; after a bulk operation, a comparison with the last written version (JSON) detects every change and deletion.
- **Fallback**: if IndexedDB is unavailable, the app works as before with `localStorage`. Settings show the storage in use (About).
- **Sounds** (2.48): the files of the transcriptions are in the store `audio` under their fingerprint (start of the SHA-256), read only when played. Each keeps its waveform (`peaks`, 50 values per second, 2.49). They are in no backup and no shared note. Of a video (2.52), only the sound is stored, as an M4A written by `mp4.js`. Those that no note uses are deleted at startup, one hour after they were added at the earliest (undo, other tabs). Without IndexedDB they cannot be stored.
- **Tests**: `tests/storage-idb.test.js` uses `fake-indexeddb`, an in-memory IndexedDB implementation for Node.

## License

Proprietary, all rights reserved (see `LICENSE`). Since 2.15.1; earlier versions were published under the GPL v3, and copies obtained under it stay under it. The fonts in `fonts/` keep their SIL Open Font License.

## Publishing a new version

1. Update `APP_VERSION` in `js/ui/common.js`, `version` in `package.json` and `CACHE` in `sw.js`.
2. Add the matching entry in `CHANGELOG.md` (in English since 2.9.1).
3. `npm run check`, `npm run test:e2e`, then `npm run docs`.
4. Push to the branch published by GitHub Pages.

On the phone, the new version shows up on the **second** opening of the app (the service worker's _stale-while-revalidate_ strategy).
