// Ink of the signs of a staff, as the browser really draws them: the fonts, the thickness of the
// strokes and the shape of the glyphs count, which the layout alone does not know.

/**
 * Draws staves in the page and gives the pairs of signs that touch. Runs in the page
 * (`page.evaluate`), so it uses nothing from outside.
 *
 * Each sign is painted alone, at {@link SCALE} pixels per unit, then compared with the others
 * pixel by pixel. The staff lines are not signs: everything crosses them.
 * @param {{scenes: Array.<{b: Object, W: number, opt: Object}>}} arg
 * @returns {Promise<Array.<Array.<{a: string, b: string, x: number, y: number, n: number}>>>} For each
 *   scene, the pairs that touch, where, and on how many pixels.
 */
export async function touching({ scenes }) {
  const SCALE = 3;
  const { staffSvg } = await import('/js/render-staff.js');
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  const host = document.createElement('div');
  document.body.append(host);
  const canvas = document.createElement('canvas');
  const cx = canvas.getContext('2d', { willReadFrequently: true });

  /** Paints a shape on the canvas, as its style says. */
  const paint = (el) => {
    const st = getComputedStyle(el);
    if (el.tagName === 'text') {
      const chars = [];
      const walk = (node) =>
        node.childNodes.forEach((c) => {
          if (c.nodeType === 3) for (const ch of c.data) chars.push([ch, c.parentNode]);
          else walk(c);
        });
      walk(el);
      let at = 0;
      chars.forEach(([ch, parent], i) => {
        // Spaces are collapsed as SVG does: none at the start, one between words, none at the end.
        if (/\s/.test(ch) && (!at || /\s/.test(chars[i - 1][0]) || at >= el.getNumberOfChars())) return;
        const s = getComputedStyle(parent);
        cx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        const p = el.getStartPositionOfChar(at);
        cx.fillText(ch, p.x, p.y);
        at += ch.length;
      });
      return;
    }
    const num = (a) => +el.getAttribute(a);
    let path = new Path2D();
    if (el.tagName === 'path') path = new Path2D(el.getAttribute('d'));
    else if (el.tagName === 'line') {
      path.moveTo(num('x1'), num('y1'));
      path.lineTo(num('x2'), num('y2'));
    } else if (el.tagName === 'rect') path.rect(num('x'), num('y'), num('width'), num('height'));
    else if (el.tagName === 'circle') path.arc(num('cx'), num('cy'), num('r'), 0, 7);
    else if (el.tagName === 'polygon') path = new Path2D(`M${el.getAttribute('points')}Z`);
    else if (el.tagName === 'ellipse') {
      const angle = (+el.getAttribute('transform').match(/rotate\((\S+)/)[1] * Math.PI) / 180;
      path.ellipse(num('cx'), num('cy'), num('rx'), num('ry'), angle, 0, 7);
    } else throw new Error(`unknown shape ${el.tagName}`);
    cx.lineWidth = parseFloat(st.strokeWidth);
    cx.lineCap = st.strokeLinecap;
    if (st.fill !== 'none') cx.fill(path);
    if (st.stroke !== 'none') cx.stroke(path);
  };

  /** The signs of a drawing: a name and the shapes it is made of. */
  const signsOf = (svg) => {
    const out = [];
    const add = (name, ...els) => els.length && out.push({ name, els });
    const one = (sel, name) => svg.querySelectorAll(sel).forEach((el) => add(name, el));
    one('.clef', 'clef');
    svg.querySelectorAll('.ksig').forEach((g) => {
      const c = [...g.children];
      for (let i = 0; i < c.length; i += 2) add('key', c[i], c[i + 1]);
    });
    one('.t:not(.trtag)', 'time');
    one('.trtag', 'instrument');
    one('.mnum', 'number');
    one('.bar', 'bar');
    one('.brace', 'brace');
    svg.querySelectorAll('svg > polygon').forEach((el) => add('beam', el));
    svg.querySelectorAll('svg > path.f:not(.brace)').forEach((el) => add('tie', el));
    one('.volta, .volt', 'ending');
    one('.chord', 'chord');
    one('.tup', 'triplet');
    svg.querySelectorAll('.it').forEach((g) => {
      add('note', ...[...g.children].filter((el) => !el.matches('.chord, .selbg')));
    });
    return out;
  };

  const result = [];
  for (const { b, W, opt } of scenes) {
    const { svg, L } = staffSvg(b, W, opt);
    host.innerHTML = svg;
    host.style.cssText = `position:absolute;left:0;top:0;width:${W}px`;
    const w = Math.ceil(W * SCALE);
    const height = L.systems.length * L.SH;
    canvas.width = w;
    canvas.height = Math.ceil(height * SCALE);
    const owner = new Int16Array(canvas.width * canvas.height).fill(-1);
    const signs = signsOf(host.firstElementChild);
    const pairs = new Map();
    signs.forEach(({ els }, k) => {
      const boxes = els.map((el) => el.getBBox());
      const x0 = Math.max(0, Math.floor((Math.min(...boxes.map((r) => r.x)) - 4) * SCALE));
      const y0 = Math.max(0, Math.floor((Math.min(...boxes.map((r) => r.y)) - 4) * SCALE));
      const x1 = Math.min(w, Math.ceil((Math.max(...boxes.map((r) => r.x + r.width)) + 4) * SCALE));
      const y1 = Math.min(
        canvas.height,
        Math.ceil((Math.max(...boxes.map((r) => r.y + r.height)) + 4) * SCALE),
      );
      if (x1 <= x0 || y1 <= y0) return;
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.clearRect(x0, y0, x1 - x0, y1 - y0);
      cx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      els.forEach(paint);
      const { data } = cx.getImageData(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          if (data[((y - y0) * (x1 - x0) + x - x0) * 4 + 3] < 128) continue;
          const at = y * w + x;
          const j = owner[at];
          if (j >= 0) {
            const key = `${j},${k}`;
            const p = pairs.get(key);
            if (p) p.n++;
            else pairs.set(key, { a: signs[j].name, b: signs[k].name, x: x / SCALE, y: y / SCALE, n: 1 });
          }
          owner[at] = k;
        }
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.clearRect(x0, y0, x1 - x0, y1 - y0);
    });
    // A measure wider than the line alone is squeezed: its signs cannot all have their room.
    const tight = L.systems.map((s) => s.used > W - s.start - 4);
    result.push([...pairs.values()].filter((p) => !tight[Math.floor(p.y / L.SH)]));
  }
  host.remove();
  return result;
}
