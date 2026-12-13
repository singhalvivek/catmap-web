// indexNowKey.test — public/ holds exactly one IndexNow key file, named after the key it contains
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { KEY_FILE_EXTENSION, findKeyFiles, isValidKey, readKey } from "../../scripts/lib/indexNowKey.mjs";

const publicDir = join(process.cwd(), "public");

describe("IndexNow key file", () => {
  const files = findKeyFiles(publicDir);

  it("exists exactly once in public/", () => {
    expect(files).toHaveLength(1);
  });

  it("is named <key>.txt and contains only that key", () => {
    const [{ name, key, content }] = files;
    expect(name).toBe(`${key}${KEY_FILE_EXTENSION}`);
    expect(content).toBe(key);
    expect(readKey(publicDir)).toBe(key);
  });

  it("meets the protocol format: 8–128 of a-z, A-Z, 0-9, -", () => {
    expect(isValidKey(readKey(publicDir))).toBe(true);
    expect(isValidKey("short")).toBe(false);
    expect(isValidKey("a".repeat(129))).toBe(false);
    expect(isValidKey("has_underscore1")).toBe(false);
  });
});
