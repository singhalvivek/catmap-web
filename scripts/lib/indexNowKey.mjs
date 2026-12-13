// indexNowKey.mjs — locates the IndexNow key file in public/ and holds the protocol's key format rule
//
// The key is public by design: search engines verify ownership by fetching /<key>.txt from the site
// root. The file in public/ is the only place the key is written down; the submit script and the test
// both read it from there.

import fs from "node:fs";
import path from "node:path";

// IndexNow: 8–128 characters from a-z, A-Z, 0-9 and "-".
export const KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;
export const KEY_FILE_EXTENSION = ".txt";

export const isValidKey = (key) => KEY_PATTERN.test(key);

/** Every `.txt` file in `publicDir` whose name has the shape of an IndexNow key, with its contents. */
export function findKeyFiles(publicDir) {
  return fs
    .readdirSync(publicDir)
    .filter((name) => name.endsWith(KEY_FILE_EXTENSION))
    .map((name) => ({ name, key: path.basename(name, KEY_FILE_EXTENSION) }))
    .filter(({ key }) => isValidKey(key))
    .map(({ name, key }) => ({ name, key, content: fs.readFileSync(path.join(publicDir, name), "utf8") }));
}

/** The one IndexNow key, after checking there is exactly one key file and it holds its own name. */
export function readKey(publicDir) {
  const files = findKeyFiles(publicDir);
  if (files.length !== 1) {
    throw new Error(`expected exactly one IndexNow key file in ${publicDir}, found ${files.length}`);
  }
  const [{ name, key, content }] = files;
  if (content !== key) throw new Error(`${name} must contain exactly "${key}" (no whitespace or newline)`);
  return key;
}
