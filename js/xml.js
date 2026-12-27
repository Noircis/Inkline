/**
 * @module xml
 * @description
 * **A small XML reader** (2.40), enough for MusicXML. Pure functions, no DOM: the import can be
 * tested under Node, and the browser's `DOMParser` (which would also accept HTML) is not needed.
 *
 * Reads elements, attributes, text, CDATA, character references and the five named entities.
 * Skips the declaration, processing instructions, comments and the DOCTYPE. Text that is only
 * whitespace between elements is dropped.
 *
 * ```js
 * const root = parseXml('<a x="1"><b>hi</b></a>');
 * root.name            // 'a'
 * root.attrs.x         // '1'
 * childText(root, 'b') // 'hi'
 * ```
 */

/**
 * An element.
 * @typedef {Object} XmlNode
 * @property {string} name
 * @property {Object.<string, string>} attrs
 * @property {Array.<XmlNode>} children Child elements, in order.
 * @property {string} text Its own text (concatenated), trimmed.
 */

/** Named entities of XML (no prototype: `&constructor;` is not one). */
const ENTITIES = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/**
 * Replaces entities and character references.
 * @param {string} s
 * @returns {string}
 */
function decode(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-z]+);/g, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[e] ?? m;
  });
}

/**
 * Reads the attributes of a start tag.
 * @param {string} s What follows the tag name.
 * @returns {Object.<string, string>}
 */
function attributes(s) {
  const out = {};
  const re = /([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(s))) out[m[1]] = decode(m[2] ?? m[3]);
  return out;
}

/**
 * End of the tag opened at `lt`: the first `>` outside the quotes of its attributes. A quote never
 * closed (damaged file) is ignored.
 * @param {string} s
 * @param {number} lt
 * @returns {number} Position of the `>`, -1 if there is none.
 */
function tagEnd(s, lt) {
  const re = /[>"']/g;
  re.lastIndex = lt + 1;
  let m;
  while ((m = re.exec(s)) && m[0] !== '>') {
    const close = s.indexOf(m[0], re.lastIndex);
    if (close < 0) return s.indexOf('>', lt);
    re.lastIndex = close + 1;
  }
  return m ? m.index : -1;
}

/**
 * Parses an XML document.
 *
 * A single pass over the text: each `<` opens a tag, a comment, a CDATA section or a declaration;
 * a stack holds the open elements.
 * @param {string} text
 * @returns {?XmlNode} The root element, `null` if there is none or the text is not XML.
 */
export function parseXml(text) {
  const s = String(text);
  /** @type {Array.<XmlNode>} */
  const stack = [];
  let root = null;
  let i = 0;
  const addText = (t) => {
    const top = stack[stack.length - 1];
    if (top) top.text += t;
  };
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) break;
    if (lt > i) addText(decode(s.slice(i, lt)));
    if (s.startsWith('<!--', lt)) {
      const e = s.indexOf('-->', lt + 4);
      i = e < 0 ? s.length : e + 3;
    } else if (s.startsWith('<![CDATA[', lt)) {
      const e = s.indexOf(']]>', lt + 9);
      addText(s.slice(lt + 9, e < 0 ? s.length : e));
      i = e < 0 ? s.length : e + 3;
    } else if (s.startsWith('<?', lt)) {
      const e = s.indexOf('?>', lt + 2);
      i = e < 0 ? s.length : e + 2;
    } else if (s.startsWith('<!', lt)) {
      // DOCTYPE, possibly with an internal subset in brackets.
      const bracket = s.indexOf('[', lt);
      const close = s.indexOf('>', lt);
      const e = bracket >= 0 && bracket < close ? s.indexOf(']>', bracket) + 1 : close;
      i = e <= 0 ? s.length : e + 1;
    } else {
      const e = tagEnd(s, lt);
      if (e < 0) break;
      const tag = s.slice(lt + 1, e);
      i = e + 1;
      if (tag[0] === '/') {
        const node = stack.pop();
        if (node) node.text = node.text.trim();
        continue;
      }
      const self = tag.endsWith('/');
      const body = self ? tag.slice(0, -1) : tag;
      const sp = body.search(/\s/);
      const name = sp < 0 ? body : body.slice(0, sp);
      /** @type {XmlNode} */
      const node = { name, attrs: sp < 0 ? {} : attributes(body.slice(sp)), children: [], text: '' };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(node);
      else if (!root) root = node;
      else continue;
      if (!self) stack.push(node);
    }
  }
  return root;
}

/**
 * First child element with a name.
 * @param {?XmlNode} node
 * @param {string} name
 * @returns {?XmlNode}
 */
export function child(node, name) {
  return node ? node.children.find((c) => c.name === name) || null : null;
}

/**
 * Every child element with a name.
 * @param {?XmlNode} node
 * @param {string} name
 * @returns {Array.<XmlNode>}
 */
export function children(node, name) {
  return node ? node.children.filter((c) => c.name === name) : [];
}

/**
 * Text of a descendant reached by a path of names (`'pitch/step'`).
 * @param {?XmlNode} node
 * @param {string} path
 * @returns {string} Empty if it is missing.
 */
export function childText(node, path) {
  let cur = node;
  for (const name of path.split('/')) cur = child(cur, name);
  return cur ? cur.text : '';
}
