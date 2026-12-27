/**
 * Fetches the OpenEWLD corpus (about 500 lead sheets in compressed MusicXML) for axiom A15.
 *
 *   node scripts/fetch-corpus.mjs
 *
 * The files go to `tests/corpus/openewld/`, which git ignores: the corpus is never committed, and
 * the test that reads it is skipped when it is missing. Many of its paths hold characters
 * Windows forbids, so the repository is cloned without a checkout and each score is written under
 * a number, with its original path in `index.json`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const URL = 'https://github.com/00sapo/OpenEWLD';
const ROOT = join(import.meta.dirname, '..', 'tests', 'corpus');
const REPO = join(ROOT, 'openewld.git');
const OUT = join(ROOT, 'openewld');

const git = (...args) => execFileSync('git', args, { maxBuffer: 1 << 28 });

rmSync(REPO, { recursive: true, force: true });
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
git('clone', '--bare', '--depth', '1', URL, REPO);

/** `mode type sha<TAB>path`, separated by NUL characters. */
const entries = git('-C', REPO, 'ls-tree', '-r', '-z', 'HEAD')
  .toString('utf8')
  .split('\0')
  .map((l) => /^\d+ blob ([0-9a-f]+)\t(.+)$/s.exec(l))
  .filter((m) => m && /\.(mxl|musicxml)$/i.test(m[2]));

const index = {};
entries.forEach(([, sha, path], k) => {
  const name = String(k + 1).padStart(3, '0') + path.slice(path.lastIndexOf('.')).toLowerCase();
  writeFileSync(join(OUT, name), git('-C', REPO, 'cat-file', 'blob', sha));
  index[name] = path;
});
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 1));
rmSync(REPO, { recursive: true, force: true });
console.log(`${entries.length} scores in ${OUT}`);
