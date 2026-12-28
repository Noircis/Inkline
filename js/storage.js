/**
 * @module storage
 * @description
 * Persistence of the notebook (notes and folders, and since 2.16 the
 * programs and sessions of the practice notebook), and backup/restore as a
 * JSON file.
 *
 * ## Where is the data? (since 2.1)
 *
 * In **IndexedDB** (see {@link module:db|db}): one record per note and per
 * folder. Up to 2.0, the whole notebook was a single JSON string in
 * `localStorage`, which had two limits:
 *
 * - **size**: about 5 MB per site for `localStorage`, versus hundreds of MB
 *   for IndexedDB;
 * - **cost**: every keystroke rewrote the whole notebook. Now only the
 *   changed note is written.
 *
 * The **metadata** (chosen display, selected folder, last backup date…) stay
 * in `localStorage`: they are tiny, and reading them synchronously is handy.
 *
 * ## Migration from `localStorage`
 *
 * On the first launch of 2.1, {@link module:storage.loadAll|loadAll} copies
 * the notes and folders from `localStorage` to IndexedDB, **in a single
 * transaction** (all or nothing), then records `storage: 'idb'` in the
 * metadata. The copy only happens if the IndexedDB database is **empty**:
 * data already there is never overwritten by the old copy.
 *
 * The old copy is **not erased**: it stays as a safety net (frozen at the
 * migration date). Golden rule: never move and delete data in the same
 * operation.
 *
 * If IndexedDB is unavailable (very old browser, storage blocked), the app
 * keeps going with `localStorage`, as before 2.1.
 *
 * ## Write strategy
 *
 * - **Debounce**: each change schedules a write 150 ms later; close
 *   keystrokes trigger only one.
 * - **"Dirty" notes**: {@link module:storage.scheduleSave|scheduleSave}
 *   receives the id of the changed note; only those notes are written.
 * - **Comparison**: {@link module:storage.flushSave|flushSave} compares each
 *   note to its last written version (its JSON form) and writes only the
 *   differences, deletions included. It is a safety net: after a bulk
 *   operation (import, folder deletion…), nothing can be forgotten, even if
 *   the caller does not know which notes changed.
 * - **Flush** on `visibilitychange` (see {@link module:main|main}): Android
 *   may kill an app in the background without warning; so everything is
 *   written right away, in `strict` mode (the browser waits until it is on
 *   disk).
 * - `navigator.storage.persist()` asks the browser not to evict the data
 *   when disk space runs low.
 *
 * ## Sound files (2.48)
 *
 * The recordings of the transcriptions are in their own store, `audio`, under their fingerprint: opening
 * the notebook never reads them, and the same file used by several notes is stored once. They are not
 * in the backups nor in the shared notes. Without IndexedDB there is no room for them.
 *
 * Writes are asynchronous and their errors (quota exceeded…) do not block
 * the app: a note that was not written stays "different" and will be retried
 * on the next write.
 */

import { cleanKey } from './youtube.js';
import { isId } from './util.js';
import { sanitizeNote, sanitizeNotes, sanitizeFolders } from './sanitize.js';
import { SORT_KEYS } from './search.js';
import { openDb, getAll, getOne, write, STORES } from './db.js';
import { METERS, meterOf, slotsOf, SUBS, subOk, gridKey } from './placements.js';
import { sanitizeMetro, sanitizePresets } from './metronome.js';
import { sanitizePrograms, sanitizeSessions, putSession } from './practice.js';
import { sanitizeRandomGrid } from './random-grid.js';
import { sanitizeScale } from './scales.js';
import { sanitizeEar, sanitizeEarStats } from './ear.js';
import { sanitizeChordEar, QUALITIES } from './ear-chords.js';
import { sanitizeDictation, sanitizeBest } from './ear-grid.js';
import { CADENCES, sanitizeCadenceSettings, sanitizeCadenceQuiz } from './cadences.js';
import { sanitizeBass, sanitizeBassBest, ROLES as BASS_ROLES } from './ear-bass.js';
import { sanitizeLists } from './metro-lists.js';
import { unusedAudio } from './transcription.js';

/** `localStorage` key of the notebook up to 2.0 (historical: do not change). */
const STORAGE_KEY = 'carnet-portees-v1';

/** Id written in backup files. */
const BACKUP_APP = 'carnet-portees';

/** `localStorage` key of the folders in 2.0. */
const FOLDERS_KEY = 'inkline-folders';

/**
 * Backup format version: 2 since folders arrived, 3 with the practice
 * notebook (2.16). Older backups stay readable.
 */
const BACKUP_VERSION = 3;

/** `localStorage` keys of the practice notebook, without IndexedDB (2.16). */
const PROGRAMS_KEY = 'inkline-programs';
const SESSIONS_KEY = 'inkline-sessions';

/** `localStorage` key of the metadata (first use date, last backup date). */
const META_KEY = 'inkline-meta';

/** Id written in shared note files (`.inkline`). */
const NOTE_APP = 'inkline';

/** The notebook's own data, stored or backed up: nothing is cut (2.40.1). */
const OWN = Object.freeze({ own: true });

/** Write debounce delay (ms). */
const SAVE_DELAY = 150;

/**
 * Where the notebook is stored.
 * @type {'idb'|'local'}
 */
let backend = 'local';

/** @type {IDBDatabase|null} */
let db = null;

/**
 * Last written version of each note, as JSON (id → string). Used to know
 * what changed since the last write.
 * @type {Map.<string, string>}
 */
const saved = new Map();

/** JSON of the whole notebook at the last write (`localStorage` mode). */
let savedLocal = '';

/** Notes changed since the last write (ids). */
const dirty = new Set();

/** Must a scheduled write compare everything (call without an id)? */
let fullPending = false;

let timer = null;

/**
 * Content loaded at startup.
 * @typedef {Object} LoadResult
 * @property {Object.<string, module:model~Note>} notes
 * @property {Object.<string, module:folders~Folder>} folders
 * @property {Object.<string, module:practice~Program>} programs Practice programs (2.16).
 * @property {Object.<string, module:practice~Session>} sessions Practice sessions (2.16).
 * @property {'idb'|'local'} backend Where the notebook is stored.
 * @property {boolean} migrated The migration from `localStorage` just happened.
 */

/**
 * Reads a JSON value from `localStorage` (empty object if missing or unreadable).
 * @param {string} key
 * @returns {*}
 */
function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch (e) {
    return {};
  }
}

/**
 * Reads every store.
 * @param {IDBDatabase} database
 * @returns {Promise<Array.<Array.<Object>>>} Raw `[notes, folders, programs, sessions]`.
 */
function readDb(database) {
  return Promise.all(
    [STORES.notes, STORES.folders, STORES.programs, STORES.sessions].map((s) => getAll(database, s)),
  );
}

/**
 * Loads the notebook (asynchronous: to be awaited).
 *
 * All data read is validated
 * ({@link module:sanitize.sanitizeNotes|sanitizeNotes}): it may have been
 * written by an old version, or corrupted. Invalid data must never reach the
 * renderer.
 *
 * @returns {Promise<LoadResult>}
 */
export async function loadAll() {
  saved.clear();
  dirty.clear();
  try {
    db = await openDb();
    let [rawNotes, rawFolders, rawPrograms, rawSessions] = await readDb(db);
    let migrated = false;
    if (getMeta().storage !== 'idb') {
      // Only migrate to an EMPTY database: if it already holds data
      // (lost metadata, for example), that data is newer than the
      // localStorage copy and must certainly not be overwritten.
      if (!rawNotes.length && !rawFolders.length) {
        await migrateFromLocal(db);
        migrated = true;
        [rawNotes, rawFolders, rawPrograms, rawSessions] = await readDb(db);
      }
      setMeta({ storage: 'idb' });
    }
    // Remember what is really on disk (before validation): if
    // validation fixes a note, the first write will save the fixed
    // version.
    rawNotes.forEach((r) => {
      if (r && typeof r.id === 'string') saved.set(r.id, JSON.stringify(r));
    });
    backend = 'idb';
    return {
      notes: sanitizeNotes(rawNotes, OWN),
      folders: sanitizeFolders(rawFolders, OWN),
      programs: sanitizePrograms(rawPrograms),
      sessions: sanitizeSessions(rawSessions),
      backend,
      migrated,
    };
  } catch (e) {
    // IndexedDB unavailable: stay on localStorage, as before 2.1.
    db = null;
    backend = 'local';
    try {
      savedLocal = localStorage.getItem(STORAGE_KEY) || '';
    } catch (e2) {
      savedLocal = '';
    }
    return {
      notes: sanitizeNotes(readLocal(STORAGE_KEY), OWN),
      folders: sanitizeFolders(readLocal(FOLDERS_KEY), OWN),
      programs: sanitizePrograms(readLocal(PROGRAMS_KEY)),
      sessions: sanitizeSessions(readLocal(SESSIONS_KEY)),
      backend,
      migrated: false,
    };
  }
}

/**
 * Copies the notebook from `localStorage` to IndexedDB, in one transaction:
 * if the app is killed halfway, nothing is written and the migration starts
 * over on the next launch. The original is kept.
 * @param {IDBDatabase} database
 * @returns {Promise<void>}
 */
async function migrateFromLocal(database) {
  const notes = Object.values(sanitizeNotes(readLocal(STORAGE_KEY), OWN));
  const folders = Object.values(sanitizeFolders(readLocal(FOLDERS_KEY), OWN));
  await write(database, { [STORES.notes]: { put: notes }, [STORES.folders]: { put: folders } }, true);
}

/**
 * A stored sound file.
 * @typedef {Object} SoundFile
 * @property {string} id Fingerprint of the file.
 * @property {string} name File name.
 * @property {number} size In bytes.
 * @property {number} added When it was stored (ms).
 * @property {Blob} blob The file itself.
 * @property {Uint8Array} [peaks] Its waveform (2.49), empty if it cannot be read. See {@link module:waveform}.
 */

/**
 * Stores a sound file: whole, or not at all.
 * @param {SoundFile} sound
 * @returns {Promise<void>}
 * @throws {Error} No room left, or no IndexedDB.
 */
export async function saveSound(sound) {
  if (!db) throw new Error('no store for sounds');
  await write(db, { [STORES.audio]: { put: [sound] } }, true);
}

/**
 * Reads a sound file.
 * @param {string} id
 * @returns {Promise<?SoundFile>} `null` if it is not on this device.
 */
export async function loadSound(id) {
  if (!db) return null;
  try {
    return (await getOne(db, STORES.audio, id)) || null;
  } catch (e) {
    return null;
  }
}

/**
 * Keeps the waveform of a sound file, if the file is still there.
 * @param {string} id
 * @param {Uint8Array} peaks
 * @returns {Promise<void>}
 */
export async function savePeaks(id, peaks) {
  const sound = await loadSound(id);
  if (!sound) return;
  try {
    await write(db, { [STORES.audio]: { put: [{ ...sound, peaks }] } });
  } catch (e) {
    /* worked out again next time */
  }
}

/**
 * Every stored sound file. The files themselves are not read, only opened by whoever uses `blob`.
 * @returns {Promise<Array.<SoundFile>>}
 */
export async function listSounds() {
  if (!db) return [];
  try {
    return await getAll(db, STORES.audio);
  } catch (e) {
    return [];
  }
}

/**
 * Deletes sound files.
 * @param {Array.<string>} ids
 * @returns {Promise<void>}
 */
export async function deleteSounds(ids) {
  if (!db || !ids.length) return;
  try {
    await write(db, { [STORES.audio]: { del: ids } });
  } catch (e) {
    /* tried again at the next launch */
  }
}

/** Time a new sound is safe from {@link purgeSounds} (ms): another tab may be adding its block. */
const SOUND_GRACE = 3600000;

/**
 * Deletes the sounds that no note uses any more. To call when the app starts, never right after a
 * deletion: undo may bring the block back.
 * @param {Object.<string, module:model~Note>} notes The whole notebook.
 * @param {number} [now]
 * @returns {Promise<void>}
 */
export async function purgeSounds(notes, now = Date.now()) {
  const old = (await listSounds()).filter((s) => now - s.added > SOUND_GRACE).map((s) => s.id);
  await deleteSounds(unusedAudio(old, notes));
}

/**
 * Where the notebook is stored (for the Settings screen and tests).
 * @returns {'idb'|'local'}
 */
export function storageBackend() {
  return backend;
}

/**
 * Schedules a write (debounce of {@link SAVE_DELAY} ms).
 * @param {Object.<string, module:model~Note>} notes The notebook.
 * @param {string} [id] Changed note. Without an id, every note is compared.
 */
export function scheduleSave(notes, id) {
  if (id) dirty.add(id);
  else fullPending = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const ids = fullPending ? null : [...dirty];
    dirty.clear();
    fullPending = false;
    writeChanges(notes, ids, false);
  }, SAVE_DELAY);
}

/**
 * Writes everything that changed right away (comparing every note).
 * @param {Object.<string, module:model~Note>} notes
 * @param {boolean} [strict=false] Wait for the physical write to disk.
 * @returns {Promise<void>} Resolved when the write is done (or failed).
 */
export function flushSave(notes, strict = false) {
  clearTimeout(timer);
  dirty.clear();
  fullPending = false;
  return writeChanges(notes, null, strict);
}

/**
 * Writes the notes that differ from their last written version.
 *
 * Subtle point: IndexedDB copies each object **at the time** of `put`, and
 * `write` issues the `put`s immediately (before the first `await`). The
 * compared JSON and the written object therefore match exactly the same
 * state of the note, even if the user keeps typing during the write.
 *
 * @param {Object.<string, module:model~Note>} notes
 * @param {?Array.<string>} ids Notes to examine, or `null` for all (and to
 *   detect deletions).
 * @param {boolean} strict
 * @returns {Promise<void>}
 */
async function writeChanges(notes, ids, strict) {
  if (backend === 'local') {
    try {
      const json = JSON.stringify(notes);
      if (json !== savedLocal) localStorage.setItem(STORAGE_KEY, json);
      savedLocal = json;
    } catch (e) {
      /* storage unavailable: the user can export */
    }
    return;
  }
  /** @type {Map.<string, string>} */
  const changed = new Map();
  const put = [];
  (ids || Object.keys(notes)).forEach((id) => {
    const n = notes[id];
    if (!n) return;
    const json = JSON.stringify(n);
    if (saved.get(id) === json) return;
    changed.set(id, json);
    put.push(n);
  });
  // Deletions: notes written before and missing from the notebook.
  const del = (ids || [...saved.keys()]).filter((id) => !notes[id] && saved.has(id));
  if (!put.length && !del.length) return;
  try {
    await write(db, { [STORES.notes]: { put, del } }, strict);
    changed.forEach((json, id) => saved.set(id, json));
    del.forEach((id) => saved.delete(id));
  } catch (e) {
    /* quota exceeded, database closed…: these notes stay "different" and will be retried */
  }
}

/**
 * Requests persistent storage (no effect if unsupported).
 */
export function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) {
    /* ignored */
  }
}

/**
 * Saves the folders (right away: they change rarely and weigh little, so the
 * whole store is rewritten).
 * @param {Object.<string, module:folders~Folder>} folders
 * @returns {Promise<void>}
 */
export async function saveFolders(folders) {
  if (backend === 'local') {
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    } catch (e) {
      /* storage unavailable */
    }
    return;
  }
  try {
    await write(db, { [STORES.folders]: { clear: true, put: Object.values(folders) } });
  } catch (e) {
    /* retried on the next folder change */
  }
}

/**
 * Saves the practice programs (the whole store: a few small records).
 * @param {Object.<string, module:practice~Program>} programs
 * @returns {Promise<void>}
 */
export async function savePrograms(programs) {
  if (backend === 'local') return writeLocal(PROGRAMS_KEY, programs);
  try {
    await write(db, { [STORES.programs]: { clear: true, put: Object.values(programs) } });
  } catch (e) {
    /* retried on the next change */
  }
}

/**
 * Saves one practice session, or deletes it when it is no longer in
 * `sessions` (sessions add up: only the changed one is written).
 * @param {Object.<string, module:practice~Session>} sessions
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function saveSession(sessions, id) {
  if (backend === 'local') return writeLocal(SESSIONS_KEY, sessions);
  const s = sessions[id];
  try {
    await write(db, { [STORES.sessions]: s ? { put: [s] } : { del: [id] } });
  } catch (e) {
    /* kept in memory; written again with the next change */
  }
}

/**
 * Saves every practice session (after an import).
 * @param {Object.<string, module:practice~Session>} sessions
 * @returns {Promise<void>}
 */
export async function saveSessions(sessions) {
  if (backend === 'local') return writeLocal(SESSIONS_KEY, sessions);
  try {
    await write(db, { [STORES.sessions]: { clear: true, put: Object.values(sessions) } });
  } catch (e) {
    /* kept in memory */
  }
}

/**
 * Writes a value as JSON in `localStorage` (no IndexedDB).
 * @param {string} key
 * @param {*} value
 */
function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    /* storage unavailable: the user can export */
  }
}

/**
 * The practice notebook, as saved and restored with the notes (2.16).
 * @typedef {Object} PracticeData
 * @property {Object.<string, module:practice~Program>} programs
 * @property {Object.<string, module:practice~Session>} sessions
 */

/**
 * Content of a backup file (v3 format: notes, folders, practice notebook).
 * @param {Object.<string, module:model~Note>} notes
 * @param {Object.<string, module:folders~Folder>} [folders={}]
 * @param {PracticeData} [practice]
 * @returns {string} Indented JSON (readable and diffable).
 */
export function backupJson(notes, folders = {}, practice = { programs: {}, sessions: {} }) {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exported: Date.now(),
      notes,
      folders,
      programs: practice.programs,
      sessions: practice.sessions,
    },
    null,
    1,
  );
}

/**
 * Content of an `.inkline` file: a single note, to send to someone.
 * @param {module:model~Note} note
 * @returns {string}
 */
export function noteFileJson(note) {
  // Filing (folder, categories, pin, collapsed blocks) stays at home: it makes
  // no sense for the recipient.
  // eslint-disable-next-line no-unused-vars
  const { folder, cats, pinned, ...shared } = note;
  shared.blocks = note.blocks.map((b) => {
    // eslint-disable-next-line no-unused-vars
    const { fold, ...rest } = b;
    return rest;
  });
  return JSON.stringify({ app: NOTE_APP, kind: 'note', version: 1, note: shared }, null, 1);
}

/**
 * Result of an import.
 * @typedef {Object} ImportResult
 * @property {'note'|'backup'} kind Type of file recognized.
 * @property {number} count Number of notes added or updated.
 * @property {string|null} firstId Id of the imported note (to open it directly).
 */

/**
 * Imports a file into the notebook: shared note (`.inkline`) or full backup.
 *
 * - **Shared note**: it is **added** with new ids, never overwriting an
 *   existing note (receiving the same note twice creates two copies, on
 *   purpose: we cannot know which one to keep).
 * - **Backup**: merged by id, the most recent version (`updated`) wins.
 *   Importing the same backup twice has no effect. Folders of a v2 backup
 *   missing from the notebook are added; those already there (same id) are
 *   kept as they are. A v1 backup (no folders) stays readable. Programs of a
 *   v3 backup are merged the same way (most recent wins), sessions are added
 *   when missing.
 *
 * In both cases, everything goes through {@link module:sanitize|sanitize}.
 *
 * @param {Object.<string, module:model~Note>} notes Notebook (modified in place).
 * @param {string} text File content.
 * @param {Object.<string, module:folders~Folder>} [folders={}] Folders (modified in place).
 * @param {PracticeData} [practice] Practice notebook (modified in place).
 * @returns {ImportResult}
 * @throws {Error} If the file is neither JSON nor an Inkline format.
 */
export function importFile(notes, text, folders = {}, practice = { programs: {}, sessions: {} }) {
  const d = JSON.parse(text);
  if (d && d.kind === 'note' && d.note) {
    const n = sanitizeNote(d.note, { freshIds: true });
    if (!n) throw new Error('invalid note');
    // The received note keeps its original creation date; it is "modified"
    // now (it moves to the top of the list).
    n.updated = Date.now();
    notes[n.id] = n;
    return { kind: 'note', count: 1, firstId: n.id };
  }
  const incoming = sanitizeNotes(d && d.notes ? d.notes : d, OWN);
  // Refused before anything is added: a file is imported whole or not at all.
  const hasPractice = !!(d && (d.programs || d.sessions));
  if (!Object.keys(incoming).length && !hasPractice) throw new Error('no note');
  if (d && d.folders) {
    Object.values(sanitizeFolders(d.folders, OWN)).forEach((f) => {
      // Folder already there: add the categories it is missing (2.8.6),
      // so that imported notes keep theirs.
      const here = folders[f.id];
      if (here && f.cats) {
        const ids = new Set((here.cats || []).map((c) => c.id));
        const extra = f.cats.filter((c) => !ids.has(c.id));
        if (extra.length) here.cats = [...(here.cats || []), ...extra];
      }
      if (!here) folders[f.id] = f;
    });
  }
  if (hasPractice) mergePractice(practice, d);
  let count = 0;
  let firstId = null;
  Object.values(incoming).forEach((n) => {
    const cur = notes[n.id];
    if (!cur || n.updated >= cur.updated) {
      notes[n.id] = n;
      count++;
      firstId = firstId || n.id;
    }
  });
  return { kind: 'backup', count, firstId };
}

/**
 * Merges the practice notebook of a backup: a program replaces ours when it
 * is newer, a session is added when we do not have it.
 * @param {PracticeData} practice Modified in place.
 * @param {Object} d Parsed backup.
 */
function mergePractice(practice, d) {
  Object.values(sanitizePrograms(d.programs)).forEach((p) => {
    const cur = practice.programs[p.id];
    if (!cur || p.updated > cur.updated) {
      practice.programs[p.id] = p;
    }
  });
  Object.values(sanitizeSessions(d.sessions)).forEach((s) => {
    if (practice.sessions[s.id]) return;
    putSession(practice.sessions, s);
  });
}

/**
 * Notebook metadata, stored apart from the notes.
 * @typedef {Object} Meta
 * @property {number} [firstUse] Timestamp of the app's first opening.
 * @property {number} [lastExport] Timestamp of the last "Export notebook".
 * @property {'cards'|'mosaic'|'list'} [listView] List display chosen in Settings.
 * @property {string} [folder] Folder bar selection (`'all'`, `'none'` or folder id).
 * @property {Object.<string, string>} [sorts] Sort chosen for each folder bar selection.
 * @property {string} [lang] Interface language (2.9): `auto`, `en` or `fr`.
 * @property {Object.<string, string>} [catSel] Category chosen in each folder (2.8.6): `'all'`, `'none'` or id.
 * @property {Object.<string, boolean>} [catFold] Collapsed sections of home (2.8.6), keys `folder:category`.
 * @property {number} [dataVersion] Version of the local data format (2 since 2.0).
 * @property {'idb'} [storage] Present once the notebook has been migrated to IndexedDB (2.1).
 * @property {boolean} [autoFold] "Collapse long blocks automatically" option (2.2).
 * @property {'s'|'l'|'xl'} [staffSize] Size of the staves (2.24), replaced by `zoom` in 2.39 (still read).
 * @property {number} [zoom] Zoom of the staves in percent (2.39); absent: 100.
 * @property {'loose'|'tight'|'tighter'} [staffSpacing] Spacing of the notes (2.24); absent: normal.
 * @property {number} [perLine] Measures per line (2.24); absent: automatic.
 * @property {'full'} [anStyle] Degrees written with the chord quality (2.26); absent: minimal.
 * @property {false} [anExport] Analysis left out of PNG and PDF exports (2.26); absent: included.
 * @property {true} [pdBook] The public-domain tunebook was added to the sheets library (2.37), once.
 * @property {module:storage~DrillSettings} [drill] Last settings of Rhythm practice (2.3).
 * @property {module:storage~GenSettings} [gen] Last settings of random exercises (2.8).
 * @property {module:random-grid~RandomGridSettings} [rgrid] Last settings of random chord charts (2.18).
 * @property {module:scales~ScaleSettings} [scale] Last settings of the scales (2.19).
 * @property {module:ear~EarSettings} [ear] Last settings of the interval quiz (2.28).
 * @property {module:ear~EarStats} [earStats] Results of the interval quiz, by interval (2.28).
 * @property {module:ear-chords~ChordEarSettings} [earChords] Last settings of the chord quiz (2.29).
 * @property {module:ear~EarStats} [earChordStats] Results of the chord quiz, by quality (2.29).
 * @property {module:ear-grid~DictationSettings} [earGrid] Last settings of the chart dictation (2.30).
 * @property {Object.<string, number>} [earGridBest] Best score of each dictation level (2.30).
 * @property {module:cadences~CadenceSettings} [cadCard] Key, chain, tempo, analysis of the cadence cards (2.31).
 * @property {module:cadences~CadenceQuizSettings} [earCad] Last settings of the cadence quiz (2.31).
 * @property {module:ear~EarStats} [earCadStats] Results of the cadence quiz, by cadence (2.31).
 * @property {module:ear-bass~BassSettings} [earBass] Last settings of the fixed bass (2.32).
 * @property {module:ear~EarStats} [earBassStats] Results of the fixed bass, by role of the bass (2.32).
 * @property {module:ear-bass~BassBest} [earBassBest] Best score of each level of the fixed bass (2.32).
 * @property {module:metronome~MetroSettings} [metro] Metronome settings (2.11).
 * @property {Array.<module:metronome~MetroPreset>} [metroPresets] Metronome presets (2.11).
 * @property {Array.<module:metro-lists~MetroList>} [metroLists] Lists of presets (2.23).
 * @property {boolean} [youtube] The user accepted that videos are asked of YouTube (2.50). On this device only.
 * @property {string} [ytKey] The user's key for YouTube searches (2.51). Never in a backup nor a shared note.
 */

/**
 * Rhythm practice settings, shared by Placements and random exercises
 * (except `notes` and `meter`, specific to Placements).
 * @typedef {Object} DrillSettings
 * @property {number} notes Notes per measure (1 to the number of positions).
 * @property {string} meter Placements time signature (key of {@link module:placements.METERS|METERS}, 2.8).
 * @property {module:placements~Sub} sub Placements subdivision (2.36); in a
 *   time signature that does not allow it, eighths are used.
 * @property {number} tempo Tempo (quarter note).
 * @property {boolean} swing
 * @property {Object.<string, Array.<boolean>>} beats Beats where the metronome
 *   clicks, per time signature (2.8; an array of 4 before). Missing for a
 *   time signature: every beat.
 * @property {boolean} accent Accent on 1.
 * @property {boolean} countIn Count-in measure.
 * @property {boolean} mute Mute the rhythm (metronome only).
 * @property {boolean} loop Loop playback (random exercises, 2.8).
 */

/** Default Rhythm practice settings. */
export const DRILL_DEFAULTS = Object.freeze({
  notes: 1,
  meter: '4/4',
  sub: '8',
  tempo: 80,
  swing: false,
  beats: Object.freeze({}),
  accent: false,
  countIn: true,
  mute: false,
  loop: false,
});

const int = (v, lo, hi, def) => (Number.isInteger(v) && v >= lo && v <= hi ? v : def);
const bool = (v, def) => (typeof v === 'boolean' ? v : def);
const meterKey = (v) => (METERS.some((m) => m.key === v) ? v : '4/4');
const subKey = (v) => (SUBS.includes(v) ? v : '8');

/**
 * Validates the metronome beats per time signature. Accepts the old format
 * (2.3 to 2.7: an array of 4, for 4/4).
 * @param {*} r
 * @returns {Object.<string, Array.<boolean>>}
 */
function beatsOf(r) {
  if (Array.isArray(r)) r = { '4/4': r };
  const out = {};
  if (!r || typeof r !== 'object') return out;
  METERS.forEach((m) => {
    const v = r[m.key];
    if (Array.isArray(v) && v.length === m.groups.length && v.every((x) => typeof x === 'boolean'))
      out[m.key] = v.slice();
  });
  return out;
}

/**
 * Validates Rhythm practice settings (defaults for whatever is missing).
 * @param {*} r
 * @returns {DrillSettings|undefined}
 */
function drillOf(r) {
  if (!r || typeof r !== 'object') return undefined;
  const d = DRILL_DEFAULTS;
  const meter = meterKey(r.meter);
  const sub = subKey(r.sub);
  return {
    notes: int(r.notes, 1, slotsOf(meterOf(meter), sub), d.notes),
    meter,
    sub,
    tempo: int(r.tempo, 30, 300, d.tempo),
    swing: bool(r.swing, d.swing),
    beats: beatsOf(r.beats),
    accent: bool(r.accent, d.accent),
    countIn: bool(r.countIn, d.countIn),
    mute: bool(r.mute, d.mute),
    loop: bool(r.loop, d.loop),
  };
}

/**
 * Random exercise settings (2.8).
 * @typedef {Object} GenSettings
 * @property {string} meter Time signature (key of {@link module:placements.METERS|METERS}).
 * @property {number} measures Exercise length: 1, 2 or 4 measures (4, 8 or 12 in 2.8.0).
 * @property {number} min Notes per measure, at least.
 * @property {number} max Notes per measure, at most.
 * @property {module:placements~Sub} sub Subdivision (2.36).
 * @property {Object.<string, Array.<number>>} starts Allowed positions for the
 *   first note, per time signature and subdivision (key of
 *   {@link module:placements.gridKey|gridKey}). Missing: all.
 * @property {number} seed Number of the last exercise.
 */

/** Default random exercise settings. */
export const GEN_DEFAULTS = Object.freeze({
  meter: '4/4',
  sub: '8',
  measures: 4,
  min: 2,
  max: 3,
  starts: Object.freeze({}),
  seed: 1,
});

/**
 * Validates random exercise settings.
 * @param {*} r
 * @returns {GenSettings|undefined}
 */
function genOf(r) {
  if (!r || typeof r !== 'object') return undefined;
  const d = GEN_DEFAULTS;
  const meter = meterKey(r.meter);
  const sub = subKey(r.sub);
  const slots = slotsOf(meterOf(meter), sub);
  const min = int(r.min, 1, slots, Math.min(d.min, slots));
  const starts = {};
  if (r.starts && typeof r.starts === 'object')
    METERS.forEach((m) =>
      SUBS.filter((sb) => subOk(m, sb)).forEach((sb) => {
        const key = gridKey(m, sb);
        const v = r.starts[key];
        const n = slotsOf(m, sb);
        if (Array.isArray(v) && v.length && v.every((x) => Number.isInteger(x) && x >= 0 && x < n))
          starts[key] = [...new Set(v)].sort((a, b) => a - b);
      }),
    );
  return {
    meter,
    sub,
    measures: [1, 2, 4].includes(r.measures) ? r.measures : d.measures,
    min,
    max: int(r.max, min, slots, Math.max(min, Math.min(d.max, slots))),
    starts,
    seed: int(r.seed, 1, 9999, d.seed),
  };
}

/**
 * Keeps only the valid sorts of a `{ selection: sort }` object.
 * @param {*} r
 * @returns {Object.<string, string>|undefined}
 */
function sortsOf(r) {
  if (!r || typeof r !== 'object') return undefined;
  const out = {};
  Object.keys(r)
    .slice(0, 300)
    .forEach((k) => {
      if (isId(k) && SORT_KEYS.includes(r[k])) out[k] = r[k];
    });
  return out;
}

/**
 * Validates a small metadata dictionary: bounded keys and values.
 * @param {*} r
 * @param {RegExp} keyRe
 * @param {function(*): boolean} ok Accepted value.
 * @returns {Object|undefined}
 */
function dictOf(r, keyRe, ok) {
  if (!r || typeof r !== 'object') return undefined;
  const out = {};
  Object.keys(r)
    .slice(0, 500)
    .forEach((k) => {
      if (keyRe.test(k) && ok(r[k])) out[k] = r[k];
    });
  return out;
}

/**
 * Reads the metadata (empty object if missing or unreadable).
 * @returns {Meta}
 */
export function getMeta() {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || '{}') || {};
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
    const views = ['cards', 'mosaic', 'list'];
    return {
      firstUse: num(m.firstUse),
      lastExport: num(m.lastExport),
      listView: views.includes(m.listView) ? m.listView : undefined,
      folder: isId(m.folder) ? m.folder : undefined,
      sorts: sortsOf(m.sorts),
      lang: ['auto', 'en', 'fr'].includes(m.lang) ? m.lang : undefined,
      catSel: dictOf(m.catSel, /^[a-z0-9]{1,32}$/, isId),
      catFold: dictOf(m.catFold, /^[a-z0-9]{1,32}:[a-z0-9]{1,32}$/, (v) => v === true),
      dataVersion: num(m.dataVersion),
      storage: m.storage === 'idb' ? 'idb' : undefined,
      autoFold: m.autoFold === true ? true : undefined,
      staffSize: ['s', 'l', 'xl'].includes(m.staffSize) ? m.staffSize : undefined,
      zoom: Number.isInteger(m.zoom) && m.zoom >= 30 && m.zoom <= 200 ? m.zoom : undefined,
      staffSpacing: ['loose', 'tight', 'tighter'].includes(m.staffSpacing) ? m.staffSpacing : undefined,
      perLine: [2, 3, 4, 6, 8].includes(m.perLine) ? m.perLine : undefined,
      anStyle: m.anStyle === 'full' ? 'full' : undefined,
      anExport: m.anExport === false ? false : undefined,
      pdBook: m.pdBook === true ? true : undefined,
      drill: drillOf(m.drill),
      gen: genOf(m.gen),
      rgrid: sanitizeRandomGrid(m.rgrid),
      scale: sanitizeScale(m.scale),
      ear: m.ear ? sanitizeEar(m.ear) : undefined,
      earStats: m.earStats ? sanitizeEarStats(m.earStats) : undefined,
      earChords: m.earChords ? sanitizeChordEar(m.earChords) : undefined,
      earChordStats: m.earChordStats
        ? sanitizeEarStats(
            m.earChordStats,
            QUALITIES.map((q) => q.id),
          )
        : undefined,
      earGrid: m.earGrid ? sanitizeDictation(m.earGrid) : undefined,
      earGridBest: m.earGridBest ? sanitizeBest(m.earGridBest) : undefined,
      cadCard: m.cadCard ? sanitizeCadenceSettings(m.cadCard) : undefined,
      earCad: m.earCad ? sanitizeCadenceQuiz(m.earCad) : undefined,
      earCadStats: m.earCadStats
        ? sanitizeEarStats(
            m.earCadStats,
            CADENCES.map((c) => c.id),
          )
        : undefined,
      earBass: m.earBass ? sanitizeBass(m.earBass) : undefined,
      earBassStats: m.earBassStats ? sanitizeEarStats(m.earBassStats, BASS_ROLES) : undefined,
      earBassBest: m.earBassBest ? sanitizeBassBest(m.earBassBest) : undefined,
      metro: m.metro ? sanitizeMetro(m.metro) : undefined,
      metroPresets: sanitizePresets(m.metroPresets),
      metroLists: sanitizeLists(m.metroLists),
      youtube: m.youtube === true ? true : undefined,
      ytKey: cleanKey(m.ytKey) || undefined,
    };
  } catch (e) {
    return {};
  }
}

/**
 * Updates part of the metadata.
 * @param {Meta} patch
 */
export function setMeta(patch) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify({ ...getMeta(), ...patch }));
  } catch (e) {
    /* storage unavailable */
  }
}
