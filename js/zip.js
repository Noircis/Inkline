/**
 * @module zip
 * @description
 * **Reading a ZIP archive** (2.40), for compressed MusicXML (`.mxl`). Pure functions: this module
 * finds the files and their raw data; inflating ("deflate" method) is left to the caller, which
 * in the browser uses `DecompressionStream('deflate-raw')` and in tests `node:zlib`.
 *
 * The central directory, at the end of the archive, lists every file with its sizes and the
 * place of its local header; the data follows that header. Archives split over several disks
 * and ZIP64 are not read (an `.mxl` is small).
 */

/**
 * A file of the archive.
 * @typedef {Object} ZipEntry
 * @property {string} name Path inside the archive.
 * @property {number} method 0: stored, 8: deflated.
 * @property {Uint8Array} data Raw data (compressed when `method` is 8).
 */

/** Signature of the end of central directory record. */
const EOCD = 0x06054b50;
/** Signature of a central directory header. */
const CEN = 0x02014b50;
/** Signature of a local file header. */
const LOC = 0x04034b50;

/**
 * Lists the files of a ZIP archive.
 * @param {Uint8Array} bytes
 * @returns {?Array.<ZipEntry>} `null` if it is not a ZIP archive.
 */
export function readZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end record is in the last 64 KiB (it may be followed by a comment).
  let end = -1;
  for (let p = bytes.length - 22; p >= Math.max(0, bytes.length - 65557); p--) {
    if (v.getUint32(p, true) === EOCD) {
      end = p;
      break;
    }
  }
  if (end < 0) return null;
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const names = new TextDecoder();
  const out = [];
  for (let k = 0; k < count; k++) {
    if (p + 46 > bytes.length || v.getUint32(p, true) !== CEN) return null;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = names.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (local + 30 > bytes.length || v.getUint32(local, true) !== LOC) return null;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    out.push({ name, method, data: bytes.subarray(start, start + size) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

/**
 * The score inside a compressed MusicXML archive: the file named by `META-INF/container.xml`,
 * or else the first `.xml`/`.musicxml` file outside `META-INF`.
 * @param {Array.<ZipEntry>} entries
 * @param {?string} rootPath Path read from `container.xml`, if any.
 * @returns {?ZipEntry}
 */
export function mxlScore(entries, rootPath) {
  if (rootPath) {
    const e = entries.find((x) => x.name === rootPath);
    if (e) return e;
  }
  return entries.find((x) => !x.name.startsWith('META-INF/') && /\.(xml|musicxml)$/i.test(x.name)) || null;
}
