// Reading the project's own code for the static axioms (A17 to A21): the syntax tree and the scopes
// of every module, through ESLint, and a small analysis of what may reach the HTML. See AXIOMS.md.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { Linter } from 'eslint';

export const ROOT = resolve(import.meta.dirname, '../..');

/** Text of a file of the project. */
export const read = (path) => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');

/** Paths of the files under a folder, from the root, with `/`. */
export function filesIn(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? filesIn(`${dir}/${e.name}`)
      : [
          relative(ROOT, join(ROOT, dir, e.name))
            .split('\\')
            .join('/'),
        ],
  );
}

/**
 * A module of the app.
 * @typedef {Object} Module
 * @property {string} path
 * @property {string} code
 * @property {Object} ast Its syntax tree (ESTree), each node with its `parent`.
 * @property {Object} scopes ESLint's scope manager.
 * @property {Array.<Object>} nodes Every node, in order.
 * @property {Array.<{from: string, names: Object}>} imports Modules imported, by path.
 */

/** Every node of a tree, parents first; each one gets its `parent`. */
function walk(node, keys, out = [], parent = null) {
  node.parent = parent;
  out.push(node);
  for (const k of keys[node.type] || [])
    for (const c of [].concat(node[k])) if (c && c.type) walk(c, keys, out, node);
  return out;
}

/** Reads a module. */
function readModule(path) {
  const linter = new Linter();
  const code = read(path);
  const fatal = linter.verify(code, { languageOptions: { ecmaVersion: 2022, sourceType: 'module' } });
  const src = linter.getSourceCode();
  if (!src) throw new Error(`${path}: ${fatal[0]?.message}`);
  const nodes = walk(src.ast, src.visitorKeys);
  const imports = nodes
    .filter((n) => /^(Import|ExportNamed|ExportAll)/.test(n.type) && n.source)
    .map((n) => ({
      from: posix.join(dirname(path).split('\\').join('/'), String(n.source.value)),
      line: n.loc.start.line,
    }));
  return {
    path,
    code,
    ast: src.ast,
    scopes: src.scopeManager,
    comments: src.getAllComments(),
    nodes,
    imports,
  };
}

/** Every module of `js/`, by path. @type {Map.<string, Module>} */
export const MODULES = new Map(filesIn('js').map((p) => [p, readModule(p)]));

/** `file:line` of a node. */
export const where = (m, n) => `${m.path}:${n.loc.start.line}`;
/** Source text of a node. */
export const textOf = (m, n) => m.code.slice(n.range[0], n.range[1]);
