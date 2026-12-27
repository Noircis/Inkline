// Axioms A11 to A13: what is drawn, what is tapped and the width of the screen agree. See
// AXIOMS.md. The same taps are made in a real browser by tests/e2e/axioms.spec.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forAll, staff, grid, okStaff, wellFormed, NASTY } from './gen.js';
import { layout, geom, yOfStep, stepFromY, hitAt, SPACINGS, PER_LINE } from '../../js/layout.js';
import { staffSvg } from '../../js/render-staff.js';
import { gridSvg, gridHtml } from '../../js/grid.js';
import { partsOf, partView } from '../../js/parts.js';
import { staffInk } from '../../js/stems.js';
import { headsOf } from '../../js/noteheads.js';
import { esc } from '../../js/util.js';
import { scoreMeasures } from '../../js/score.js';

/** Zooms of the staves (`ZOOMS` in ui/staff-size, which needs a browser). */
const ZOOMS = [50, 60, 70, 85, 100, 120, 140];

/** Layout width of a phone screen at a zoom (`staffWidth` in ui/staff-size). */
const widthAt = (zoom) => Math.max(220, Math.round(366 / (zoom / 100)));

/** A staff block, a zoom, a format, a staff being edited and a cursor. */
const scene = (r) => {
  const b = staff(r, { max: r.pick([3, 12, 24, 60]) });
  const part = r.int(0, (b.more || []).length);
  const count = partsOf(b)[part].items.length;
  return {
    b,
    zoom: r.pick(ZOOMS),
    fmt: { spacing: r.pick(SPACINGS).spacing, perLine: r.chance(0.5) ? 0 : r.pick(PER_LINE) },
    part,
    cursor: count && r.chance(0.6) ? r.int(0, count - 1) : null,
  };
};
const okScene = ({ b, zoom, fmt, part, cursor }) =>
  okStaff(b) &&
  ZOOMS.includes(zoom) &&
  fmt &&
  fmt.spacing > 0 &&
  part >= 0 &&
  part < partsOf(b).length &&
  (cursor == null || cursor < partsOf(b)[part].items.length);

const layoutOf = ({ b, zoom, fmt, part, cursor }) => layout(b, widthAt(zoom), true, cursor, part, fmt);

test('A11 A13: at every zoom, a tap on a note finds that note, its staff and its pitch', () => {
  forAll(
    'A11',
    scene,
    (sc) => {
      const L = layoutOf(sc);
      partsOf(sc.b).forEach((p, k) =>
        p.items.forEach((it, i) => {
          const at = L.parts[k].pos[i];
          const g = geom(L, at.sys, k);
          const steps = it.r ? [4] : headsOf(it).map((h) => h.s ?? 4);
          steps.forEach((s) => {
            const y = yOfStep(L, g, s);
            const ht = hitAt(L, at.x, y);
            assert.deepEqual([ht.sys, ht.k], [at.sys, k], `note ${i} of staff ${k}: wrong line or staff`);
            if (!L.parts[k].rh) assert.equal(stepFromY(g, y), s, 'wrong pitch');
            if (k !== L.part) return assert.ok(!ht.mine && ht.hit === -1);
            assert.deepEqual(ht.g, g);
            assert.equal(ht.hit, i, `tap on note ${i}: ${ht.hit}`);
            assert.ok(!ht.inInsert, `tap on note ${i}: would insert a note`);
            assert.ok(!ht.onClef, `tap on note ${i}: would open the staff menu`);
          });
        }),
      );
    },
    { valid: okScene },
  );
});

test('A11: a tap in the zones that write a note finds them, and no note', () => {
  forAll(
    'A11 zones',
    scene,
    (sc) => {
      const L = layoutOf(sc);
      const y = (sys) => geom(L, sys).mid;
      if (L.insertX != null) {
        const ht = hitAt(L, L.insertX, y(L.insertSys));
        assert.ok(ht.inInsert && ht.mine, 'insertion zone');
      } else assert.equal(sc.cursor, null, 'the cursor is not drawn');
      if (L.appendX == null) assert.ok(L.ended);
      else {
        const ht = hitAt(L, L.appendX + (L.appendGap ? 0 : 10), y(L.appendSys));
        assert.ok(ht.inAppend && ht.mine, 'add zone');
        if (!L.appendGap) assert.equal(ht.hit, -1);
      }
    },
    { valid: okScene },
  );
});

test('A13: at every zoom, nothing goes past the width, in order from left to right', () => {
  forAll(
    'A13',
    scene,
    (sc) => {
      const L = layoutOf(sc);
      const W = widthAt(sc.zoom);
      const inside = (x, what) => assert.ok(x >= 0 && x <= W + 0.01, `${what}: ${x} of ${W}`);
      L.systems.forEach((s, k) => inside(s.end, `line ${k}`));
      L.bars.forEach((x) => inside(x.x, 'barline'));
      L.starts.forEach((x) => inside(x.x, 'start repeat'));
      L.voltas.forEach((v) => [v.x0, v.x1].forEach((x) => inside(x, 'ending')));
      assert.equal(L.mrects.length, scoreMeasures(sc.b).length);
      partsOf(sc.b).forEach((p, k) => {
        const pos = L.parts[k].pos;
        assert.equal(pos.length, p.items.length);
        pos.forEach((q, i) => {
          [q.x0, q.x, q.x1].forEach((x) => inside(x, `note ${i}`));
          assert.ok(q.x0 < q.x && q.x < q.x1, `note ${i} outside its zone`);
          const prev = pos[i - 1];
          if (prev)
            assert.ok(
              prev.sys < q.sys || (prev.sys === q.sys && prev.x1 <= q.x0 + 0.01),
              `note ${i} overlaps`,
            );
        });
      });
    },
    { valid: okScene },
  );
});

test('A12: a staff is always drawn, as well-formed SVG', () => {
  forAll(
    'A12 staff',
    scene,
    ({ b, zoom, fmt, part, cursor }) => {
      const W = widthAt(zoom);
      [
        { fmt },
        { fmt, part, cursor: true, insertAt: cursor },
        { fmt, part, sel: 0, selEnd: 1, selHead: 4, play: [0, 1], maxSystems: 2 },
      ].forEach((opt) => wellFormed(staffSvg(b, W, opt).svg));
    },
    { valid: okScene },
  );
});

test('A12: a chart is always drawn, as well-formed HTML and SVG', () => {
  forAll(
    'A12 chart',
    grid,
    (b) => {
      [null, { style: 'min' }, { style: 'full', edit: true, sel: { m: 0, j: 0 } }].forEach((an) => {
        wellFormed(gridHtml(b, 0, 1, 0, an));
        wellFormed(`<svg>${gridSvg(b, 360, an).svg}</svg>`);
      });
    },
    {
      valid: (b) =>
        Array.isArray(b.measures) && b.measures.every((m) => Array.isArray(m.ch)) && !!b.time && !!b.key,
    },
  );
});

test('A12: the text of the user stays text', () => {
  const q = { d: 'q', s: 4 };
  for (const x of NASTY.filter(Boolean)) {
    const texts = (svg) => wellFormed(svg).join('');
    const staffOf = { type: 'staff', clef: 'treble', time: '4/4', items: [{ ...q, c: x }] };
    const { svg } = staffSvg(staffOf, 360);
    const plain = staffSvg({ ...staffOf, items: [{ ...q, c: 'X' }] }, 360).svg;
    const tags = (s) => (s.match(/<[a-z]+/g) || []).join();
    if (!/[♭♯A-G]/.test(x)) assert.equal(tags(svg), tags(plain), JSON.stringify(x));
    assert.ok(!svg.includes('<script') && !svg.includes('<img'), svg);
    texts(svg);
    const chart = { type: 'grid', time: '4/4', key: 'C', measures: [{ ch: [x], sec: 'A' }] };
    texts(gridHtml(chart, null, null));
    texts(`<svg>${gridSvg(chart, 360).svg}</svg>`);
    texts(`<p title="${esc(x)}">${esc(x)}</p>`);
  }
});

test('A25: the accidentals of a key signature are on the lines of their notes, in both clefs', () => {
  const LETTERS = 'CDEFGAB';
  for (const [clef, bottom] of [
    ['treble', 2], // E
    ['bass', 4], // G
  ])
    for (let ks = -7; ks <= 7; ks++) {
      const b = { type: 'staff', clef, ks, time: '4/4', items: [{ d: 'q', s: 4 }] };
      const { svg, L } = staffSvg(b, 366);
      const g = geom(L, 0);
      const group = svg.match(/<g class="ksig">(.*?)<\/g>/)?.[1] || '';
      // First stroke of a sign: from 9 above the note for a sharp, 13 for a flat.
      const ys = [...group.matchAll(/d="M[\d.]+ ([\d.]+)V/g)].map((m) => +m[1] + (ks > 0 ? 9 : 13));
      const names = ys.map((y) => LETTERS[(bottom + stepFromY(g, y) + 7) % 7]).join('');
      const want = ks > 0 ? 'FCGDAEB'.slice(0, ks) : 'BEADGCF'.slice(0, -ks);
      assert.equal(names, want, `${clef}, ${ks}`);
      ys.forEach((y) => assert.ok(y >= g.staffTop - 5 && y <= g.staffBottom + 5, 'far from the staff'));
    }
});

test('A27: whatever the notes, the staff keeps the room of its stems, beams and accidentals', () => {
  forAll(
    'A27',
    scene,
    (sc) => {
      const L = layoutOf(sc);
      partsOf(sc.b).forEach((p, k) => {
        const g = geom(L, 0, k);
        const pos = L.parts[k].pos;
        const { items } = staffInk(partView(sc.b, k), pos, () => g);
        items.forEach((it, i) => {
          assert.ok(it.top >= g.top, `note ${i} of staff ${k} goes ${g.top - it.top} above its band`);
          assert.ok(it.bottom <= g.top + L.parts[k].H, `note ${i} of staff ${k} goes below its band`);
          if (p.items[i].c) assert.ok(it.top > g.chordY, `note ${i} is under its chord symbol`);
        });
      });
    },
    { valid: okScene },
  );
});
