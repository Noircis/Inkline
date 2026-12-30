/**
 * Inkline's service worker: offline use.
 *
 * "Stale-while-revalidate" strategy:
 * - answer immediately from the cache (instant startup, works offline);
 * - in parallel, download the file again and update the cache for the next
 *   opening.
 *
 * Consequence: after a deployment, the new version shows up on the SECOND
 * opening of the app.
 *
 * The cache name is versioned. Changing CACHE (on every published version)
 * installs a new worker that preloads the files and deletes the old caches
 * on activation. skipWaiting() and clients.claim() make it active without
 * waiting for every tab to close.
 *
 * Since 1.5.0, fonts are hosted in the repository: the app no longer
 * contacts any other server.
 *
 * HTTP cache trap (fixed in 1.6.1): GitHub Pages sends
 * "Cache-Control: max-age=600". A plain fetch() can therefore return, for
 * 10 minutes, the OLD version of a file kept by the browser's HTTP cache,
 * which is separate from the service worker cache. A new worker could thus
 * preload old files under the new cache name, and the app stayed stuck on
 * the old version. Hence:
 *   - preloading with cache: 'reload' (always from the network);
 *   - revalidation with cache: 'no-cache' (the server confirms or resends).
 */

const CACHE = 'inkline-2.54.0';

/** Files preloaded on install: everything needed to start offline. */
const CORE = [
  './',
  './index.html',
  './data/public-domain.abc',
  './manifest.webmanifest',
  './css/base.css',
  './css/list.css',
  './css/note.css',
  './css/staff.css',
  './css/grid.css',
  './css/share.css',
  './css/options.css',
  './css/list-views.css',
  './css/folders.css',
  './css/fold.css',
  './css/training.css',
  './css/staff-modes.css',
  './css/chord-keys.css',
  './css/metronome.css',
  './css/practice.css',
  './css/ear.css',
  './css/tabs.css',
  './css/transcription.css',
  './css/wide.css',
  './css/fonts.css',
  './fonts/bricolage-grotesque-latin-600-normal.woff2',
  './fonts/bricolage-grotesque-latin-700-normal.woff2',
  './fonts/instrument-sans-latin-400-normal.woff2',
  './fonts/instrument-sans-latin-500-normal.woff2',
  './fonts/instrument-sans-latin-600-normal.woff2',
  './fonts/instrument-sans-latin-700-italic.woff2',
  './fonts/noto-music-music-400-normal.woff2',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './inkline-icon.svg',
  './js/main.js',
  './js/lang-init.js',
  './js/i18n.js',
  './js/locales/en.js',
  './js/locales/fr.js',
  './js/util.js',
  './js/model.js',
  './js/pitch.js',
  './js/play-order.js',
  './js/rhythm.js',
  './js/layout.js',
  './js/stems.js',
  './js/render-staff.js',
  './js/chords.js',
  './js/grid.js',
  './js/ireal.js',
  './js/audio.js',
  './js/storage.js',
  './js/db.js',
  './js/history.js',
  './js/sanitize.js',
  './js/export.js',
  './js/pdf.js',
  './js/folders.js',
  './js/search.js',
  './js/folding.js',
  './js/placements.js',
  './js/random-grid.js',
  './js/scales.js',
  './js/transpose.js',
  './js/chord-keys.js',
  './js/exercise.js',
  './js/measure-fit.js',
  './js/noteheads.js',
  './js/parts.js',
  './js/score.js',
  './js/abc.js',
  './js/abc-staff.js',
  './js/xml.js',
  './js/zip.js',
  './js/musicxml.js',
  './js/sheets.js',
  './js/transcription.js',
  './js/timeline.js',
  './js/waveform.js',
  './js/youtube.js',
  './js/yt-search.js',
  './js/player.js',
  './js/sounds.js',
  './js/mp4.js',
  './js/ui/transcription/index.js',
  './js/ui/transcription/block.js',
  './js/ui/transcription/table.js',
  './js/ui/transcription/timeline.js',
  './js/ui/transcription/deck.js',
  './js/ui/transcription/screen.js',
  './js/ui/transcription/youtube-ui.js',
  './js/ui/transcription/dock.js',
  './js/ui/transcription/open.js',
  './js/ui/transcription/shared.js',
  './js/metronome.js',
  './js/metronome/dial.js',
  './js/metronome/grouping.js',
  './js/metronome/meter.js',
  './js/metronome/plan.js',
  './js/metronome/series.js',
  './js/metronome/series-edit.js',
  './js/metronome/settings.js',
  './js/metronome/spiral.js',
  './js/metronome/written.js',
  './js/metro-clock.js',
  './js/metro-engine.js',
  './js/metro-lists.js',
  './js/analysis.js',
  './js/ear.js',
  './js/ear-chords.js',
  './js/ear-grid.js',
  './js/ear-bass.js',
  './js/block-click.js',
  './js/pitch-detect.js',
  './js/mic.js',
  './js/cadences.js',
  './js/auto-analysis.js',
  './js/ui/state.js',
  './js/ui/nav.js',
  './js/ui/common.js',
  './js/ui/blocks.js',
  './js/ui/home.js',
  './js/ui/note.js',
  './js/ui/folder-sheet.js',
  './js/ui/icons.js',
  './js/ui/fold.js',
  './js/ui/training.js',
  './js/ui/exercises.js',
  './js/ui/random-grid.js',
  './js/ui/scales.js',
  './js/ui/chord-keyboard.js',
  './js/ui/measure-select.js',
  './js/ui/drill-kit.js',
  './js/practice.js',
  './js/ui/practice/shared.js',
  './js/ui/practice/hub.js',
  './js/ui/practice/program.js',
  './js/ui/practice/session.js',
  './js/ui/practice/log.js',
  './js/ui/practice/add-to.js',
  './js/ui/practice/item-view.js',
  './js/ui/staff/index.js',
  './js/ui/staff/shared.js',
  './js/ui/staff/view.js',
  './js/ui/staff/input.js',
  './js/ui/staff/palette.js',
  './js/ui/staff/bars.js',
  './js/ui/staff/chord.js',
  './js/ui/staff/part-menu.js',
  './js/ui/grid-ui.js',
  './js/ui/options.js',
  './js/ui/sheets.js',
  './js/ui/sheet-info.js',
  './js/ui/zoom.js',
  './js/ui/list-view.js',
  './js/ui/metronome/grouping.js',
  './js/ui/metronome/index.js',
  './js/ui/metronome/store.js',
  './js/ui/metronome/series.js',
  './js/ui/metronome/settings.js',
  './js/ui/metronome/sheet.js',
  './js/ui/metronome/pages.js',
  './js/ui/metronome/panels.js',
  './js/ui/metronome/targets.js',
  './js/ui/metronome/display.js',
  './js/ui/metronome/events.js',
  './js/ui/metronome/lists.js',
  './js/ui/staff-size.js',
  './js/ui/grid-analysis.js',
  './js/ui/ear.js',
  './js/ui/ear-grid.js',
  './js/ui/ear-bass.js',
  './js/ui/block-click.js',
  './js/ui/update.js',
  './js/ui/keys.js',
  './js/ui/side.js',
  './js/ui/tabs.js',
  './js/ui/ear-bass-kit.js',
  './js/ui/ear-bass-quiz.js',
  './js/ui/ear-bass-sing.js',
  './js/ui/cadences.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // nothing else to cache
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req, { cache: 'no-cache' })
        .then((r) => {
          if (r && r.ok) c.put(req, r.clone());
          return r;
        })
        .catch(() => null);
      if (hit) {
        e.waitUntil(net);
        return hit;
      }
      const r = await net;
      if (r) return r;
      // Offline navigation to an unknown URL: serve the app.
      if (req.mode === 'navigate') return (await c.match('./index.html')) || Response.error();
      return Response.error();
    }),
  );
});
