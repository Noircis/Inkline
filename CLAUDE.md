# CLAUDE.md

Guidance for Claude Code when working in this repository. The README is the full reference (tree, data
format, storage, security); this file is the short version plus the rules that are easy to miss.

## What Inkline is

A music notebook PWA for Android phones: a note is a list of blocks (text, staff, rhythm line, chord chart, transcription; a
staff block may hold up to four staves, and chords),
entered with a finger and playable. **No framework, no build step, no runtime dependencies**: native ES
modules served as is (`index.html` → `js/main.js`), offline via `sw.js`, data in IndexedDB. `node_modules`
holds dev tools only (ESLint, Prettier, JSDoc, Playwright, fake-indexeddb).

## Running locally

```bash
npm install                      # dev tools only
npm run dev                      # http://localhost:5500/ — live reload, service worker disabled
npm test                         # unit tests (node:test, pure modules)
npx playwright install chromium  # once per machine, before e2e
npm run test:e2e                 # Playwright, phone viewport 390×844, locale fr-FR, port 5610
npm run check                    # prettier --check + eslint + unit tests — run before every commit
npm run format                   # Prettier write
npm run docs                     # regenerate JSDoc into docs/
```

- `scripts/dev.mjs` is a zero-dependency Node server. `--static` serves as in production (service worker on,
  no reload) — that is what Playwright uses. `--port=NNNN` changes the port.
- Do not use the VS Code "Live Server" extension: it injects an inline script that the CSP blocks.
- CI (`.github/workflows/check.yml`, Node 22) runs `npm run check` then `npm run test:e2e` on every push.

## Architecture

Two layers:

- **Pure modules** (`js/*.js` except `audio`, `player`, `sounds`, `yt-search`, `mic`, `metro-engine`, `storage`, `db`, `export`, `pdf`, `main`): no DOM, no side
  effects, tested under Node. All musical/organizational logic lives here — `model` (types/factories),
  `pitch`, `rhythm`, `layout`, `stems`, `render-staff` (SVG as string), `chords`, `grid`, `ireal`, `measure-fit`,
  `transpose`, `folders`, `search`, `folding`, `placements`, `exercise`, `chord-keys`, `i18n`, `sanitize`,
  `metronome`, `metro-clock`, `practice`, `noteheads`, `play-order`, `parts`, `score`, `random-grid`, `scales`, `metro-lists`, `analysis`, `auto-analysis`, `ear`, `ear-chords`, `ear-bass`, `pitch-detect`, `ear-grid`, `cadences`, `block-click`, `abc`, `abc-staff`, `sheets`, `xml`, `zip`, `musicxml`, `transcription`, `timeline`, `waveform`, `youtube`, `mp4`.
- **Interface / browser glue**: `js/ui/**`, `audio` (Web Audio synth), `player` + `sounds` (sound files of transcriptions, 2.48), `mic` (microphone, 2.32), `storage` + `db` (IndexedDB with
  localStorage fallback), `export` + `pdf`, `main`.

Key patterns:

- **Registries, no import cycles.** Screens call `registerScreen(name, fn)` (`ui/nav.js`); block types call
  `registerBlockKind(type, { build, redraw, showPalette })` (`ui/blocks.js`). Navigation/blocks dispatch by
  name. `main.js` imports every screen and block module purely for this side effect. `ui/nav`, `ui/blocks`,
  `ui/common`, `ui/state` must never import a screen. A new screen/block = register it + import it in
  `main.js`.
- **Immediate-mode rendering.** Mutate `state` (`ui/state.js`), then regenerate the affected part (template
  strings → `innerHTML`, SVG strings). No virtual DOM, no reactivity.
- **Several staves (2.17).** `partsOf(b)` lists the staves (the first is the block itself, the others in
  `b.more`). UI code edits one staff through `partView(b, k)`, a Proxy that routes `clef`/`items`/`tr`/`ks` to
  that staff: `activeStaff()` returns it as `b` (the whole block as `block`, the index as `k`, also
  `state.part`). Layout, drawing, playback and the measure selection take the **whole block** (plus the staff
  index). Barlines are the system's (`shareBarline`).
- **One layout engine for drawing and hit testing.** `layout.js` computes positions used both by
  `render-staff` and by tap handling (`ui/staff/input.js`); e2e tests also compute tap coordinates from it.
  Never duplicate geometry.
- `lang-init.js` must stay the **first** import of `main.js` (language set before labels are built).

Main files by size/importance: `render-staff.js`, `layout.js`, `score.js`, `storage.js`, `ui/grid-ui.js`, `audio.js`, `rhythm.js`,
`ireal.js`, `measure-fit.js`, `model.js`, `ui/staff/*` (index, view, input, palette, bars, chord, shared).

## Data model essentials

- Pitch stored as **staff position**, converted to MIDI on demand (`pitch.js`). A chord is one item: own note
  `s`/`a` plus stacked notes `x: [{ s, a }]` (`noteheads.js`); `resolvePitches` gives them all.
- Durations in **quarter notes** (dot ×1.5, triplet ×2/3).
- Optional fields are **absent** rather than `false`.
- Format is backward compatible back to 1.0 — never break loading of old notes; migrations go in `storage.js`
  / `sanitize.js`.
- Notes may carry `folder`, `pinned`, `cats`; shared `.inkline` files strip those. Backups are
  `{ app, version: 3, exported, notes, folders, programs, sessions }` (v1 and v2 still importable).
- Transcriptions (2.48): block `{ type: 'transcription', src, title, rate, regions: [{ id, a, b, name, text }], loopId }`, times in
  ms. The sound is in the IndexedDB store `audio`, never in a backup or a shared note. Playback state lives in
  `js/ui/transcription/deck.js`; look the block up by id at every use (undo replaces it).
- Practice notebook (2.16): programs and sessions live in their own IndexedDB stores, validated by
  `practice.js`. Screens in `js/ui/practice/`. A screen can register a `leave` hook with `registerScreen`.

## Code conventions

- **Formatting**: Prettier — 110 cols, single quotes, trailing commas, arrow parens always. Don't hand-format.
- **ESLint**: recommended + `no-unused-vars` (prefix unused args with `_`), `eqeqeq` (smart), `prefer-const`,
  `no-var`. Empty `catch {}` allowed.
- **Exports**: export only what is used elsewhere or tested; everything else stays module-private.
- **Comments/JSDoc in English** on every module and function (`@module` header with `@description`);
  explain algorithms at the top of the function. Long functions are split into named steps.
- **No UI strings in code.** Always `t('key', params)` from `js/i18n.js`; add the text to **both**
  `js/locales/en.js` and `js/locales/fr.js` (a test enforces identical keys). Static HTML uses `data-i18n`.
- **Security**: every field of text has a `maxlength` (`FIELD_MAX` in `util.js`; axiom A36); no regex that takes a time
  out of proportion on a long text. Every value interpolated into HTML/SVG goes through `esc()` (`util.js`); selectors through
  `CSS.escape()`. Imported data is rebuilt field-by-field from an allowlist in `sanitize.js`. CSP is
  `script-src 'self'`: no inline scripts, no third-party origins, no CDNs. Only exceptions: Google's search service (2.51, `yt-search.js`) and the YouTube player's frame
  (2.50), after the user accepted; its box (`js/ui/transcription/screen.js`) is never moved in the page, that would reload it.
- CSS is split by area in `css/` (order and theme tokens documented in `css/base.css`).
- **Language**: code, comments, CHANGELOG entries and commit messages are in English since 2.9.1 (older
  CHANGELOG entries stay in French).

## Tests

- Axioms: `AXIOMS.md` lists the rules that are always true; `tests/axioms/*.test.js` proves them (random data with a
  printed seed, corpus, static analysis). A new field, module, text or HTML template is checked by them: when one
  falls, fix the code, or correct the rule in `AXIOMS.md` if it was wrong.
- Unit: `tests/*.test.js` with `node:test` + `node:assert/strict`, importing pure modules directly.
  IndexedDB tests use `fake-indexeddb`. New pure logic should come with a unit test.
- E2E: `tests/e2e/*.spec.js`, shared helpers in `tests/e2e/helpers.js` (`openApp`, `newNoteWith`,
  `seedStorage`…). Default locale is `fr-FR`; `english.spec.js` covers the English UI.

## Releasing a version

1. Bump the version in **three** places: `APP_VERSION` in `js/ui/common.js`, `version` in `package.json`,
   `CACHE` in `sw.js`.
2. Add a `CHANGELOG.md` entry (Keep a Changelog format, English).
3. `npm run check`, `npm run test:e2e`, `npm run docs` (`docs/` is generated but committed).
4. A new module goes into `CORE` in `sw.js` (a unit test checks it).
5. Push to the GitHub Pages branch. Users get the new version on the second launch (stale-while-revalidate).
