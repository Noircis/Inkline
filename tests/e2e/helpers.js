// Helpers shared by the interface tests.
//
// The tests tap the staff like a user (clicks at coordinates),
// but compute those coordinates with the app's own layout engine:
// they do not depend on exact pixels.

/**
 * Fills local storage before the first load (a notebook from an old
 * version, for example). Applies only once per context.
 * @param {import('@playwright/test').BrowserContext} context
 * @param {Object.<string, *>} entries localStorage keys → values (JSON).
 */
export async function seedStorage(context, entries) {
  await context.addInitScript((data) => {
    if (localStorage.getItem('__seeded')) return;
    Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
    localStorage.setItem('__seeded', '1');
  }, entries);
}

/** Opens the app and waits for home. */
export async function openApp(page) {
  await page.goto('./');
  await page.locator('#newNote').waitFor();
}

/** Creates an empty note and adds a block to it (`staff`, `rhythm`, `grid`, `text`). */
export async function newNoteWith(page, kind) {
  await page.click('#newNote');
  await page.click(`[data-add=${kind}]`);
  await page.locator('.block.active').waitFor();
}

/**
 * Screen coordinates of a target on the active staff (the staff being edited,
 * in a block with several staves), computed by the app's layout engine.
 * `clef`: the clef of staff `k` (opens the staff menu); `staff`: a point on
 * staff `k` (makes it the one being edited).
 * @param {import('@playwright/test').Page} page
 * @param {{t: 'append'|'insert'|'item'|'clef'|'staff', s?: number, i?: number, k?: number}} what
 */
export async function staffPoint(page, what) {
  return page.evaluate(async (w) => {
    const { state, blockById } = await import('/js/ui/state.js');
    const { layout, geom, yOfStep } = await import('/js/layout.js');
    const { staffFormat } = await import('/js/ui/staff-size.js');
    const b = blockById(state.activeId);
    const wrap = document.querySelector(`[data-staff="${b.id}"]`);
    const r = wrap.getBoundingClientRect();
    // The staff may be drawn larger than its layout (staff size, 2.24).
    const z = wrap.querySelector('svg').getBoundingClientRect().width / wrap._W;
    const L = layout(
      b,
      wrap._W,
      true,
      state.mode === 'write' ? state.cursor : null,
      state.part,
      staffFormat(),
    );
    const at = (sys, x, k = L.part) => ({
      x: r.left + z * x,
      y: r.top + z * yOfStep(L, geom(L, sys, k), w.s ?? 4),
    });
    if (w.t === 'clef') return at(0, L.left + 12, w.k ?? L.part);
    if (w.t === 'staff') return at(0, L.systems[0].start + 4, w.k);
    // The add zone is narrow when other staves go further: aim at its middle.
    if (w.t === 'append') return at(L.appendSys, L.appendX + (L.appendGap ? 0 : 10));
    if (w.t === 'insert') return at(L.insertSys, L.insertX);
    return at(L.pos[w.i].sys, L.pos[w.i].x);
  }, what);
}

/** Taps the active staff (add zone, insertion zone or a note). */
export async function tapStaff(page, what) {
  const p = await staffPoint(page, what);
  await page.mouse.click(p.x, p.y);
}

/**
 * Drags on the staff with the mouse: presses on `from`, goes through each
 * position of `through` (pitches `s`, computed with the layout at the start
 * of the gesture, like the app), then releases.
 * @param {import('@playwright/test').Page} page
 * @param {{t: 'append'|'insert'|'item', s?: number, i?: number}} from
 * @param {Array.<number>} through
 * @param {function(): Promise<void>} [during] Called before releasing.
 */
export async function dragStaff(page, from, through, during) {
  const start = await staffPoint(page, from);
  const points = [];
  for (const s of through) points.push(await staffPoint(page, { ...from, s }));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const p of points) await page.mouse.move(p.x, p.y, { steps: 4 });
  if (during) await during();
  await page.mouse.up();
}

/** Taps a button of the staff palette. */
export async function pal(page, selector) {
  await page.click(`#palette ${selector}`);
}

/**
 * State of the active staff, in compact notation: "q", "h.", "r8", "8³"
 * (triplet), "~" (tie), "+" (automatic piece).
 */
export async function staffState(page) {
  return page.evaluate(async () => {
    const { state, blockById } = await import('/js/ui/state.js');
    const { qlen } = await import('/js/model.js');
    const { partView } = await import('/js/parts.js');
    const b = partView(blockById(state.activeId), state.part);
    return {
      items: b.items
        .map(
          (i) =>
            (i.r ? 'r' : '') +
            i.d +
            (i.dot ? '.' : '') +
            (i.tup ? '³' : '') +
            (i.tie ? '~' : '') +
            (i.auto ? '+' : ''),
        )
        .join(' '),
      total: Math.round(b.items.reduce((t, i) => t + qlen(i), 0) * 1000) / 1000,
      mode: state.mode,
      cursor: state.cursor,
      sel: state.sel,
      steps: b.items.map((i) => (i.r ? null : (i.s ?? null))),
      chords: b.items.map((i) => (i.x ? [i.s, ...i.x.map((h) => h.s)].sort((p, q) => p - q) : null)),
      part: state.part,
      info: document.getElementById('palInfo').textContent,
    };
  });
}

/** Notebook content as stored in IndexedDB. */
export async function storedNotes(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const q = indexedDB.open('inkline');
        q.onsuccess = () => {
          const db = q.result;
          const t = db.transaction(['notes', 'folders']);
          const a = t.objectStore('notes').getAll();
          const f = t.objectStore('folders').getAll();
          t.oncomplete = () => {
            db.close();
            resolve({ notes: a.result, folders: f.result });
          };
        };
      }),
  );
}

/** JavaScript errors of the page (to check empty at the end of a test). */
export function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/**
 * Practice programs and sessions as written to IndexedDB (2.16).
 * @param {import('@playwright/test').Page} page
 */
export async function storedPractice(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const q = indexedDB.open('inkline');
        q.onsuccess = () => {
          const db = q.result;
          const t = db.transaction(['programs', 'sessions']);
          const p = t.objectStore('programs').getAll();
          const s = t.objectStore('sessions').getAll();
          t.oncomplete = () => {
            db.close();
            resolve({ programs: p.result, sessions: s.result });
          };
        };
      }),
  );
}

/** Long press on an element (mouse held down past the long-press delay). */
export async function longPress(page, selector) {
  // Into the middle of the screen: a bottom palette may cover the lower part.
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = await page.locator(selector).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
}
