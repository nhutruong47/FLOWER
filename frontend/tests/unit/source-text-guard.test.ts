import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * BUG-031 (security review follow-up): no frontend source file holds a raw text-direction control character
 * (U+202A to U+202E, U+2066 to U+2069). Such a character makes code or text read differently from what the compiler
 * or the browser sees (Trojan Source, CVE-2021-42574). The backend has the same check in BidiControlCharactersTest.
 */
// npm test runs from frontend/ (vitest.config.ts).
const FRONTEND = process.cwd();
const FOLDERS = ["storefront/src", "storefront/public", "admin/src", "packages/shared/src", "tests"];
const TEXT_FILES = [".ts", ".tsx", ".js", ".mjs", ".css", ".html", ".json"];

function textFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      return textFiles(path);
    }
    return TEXT_FILES.some((extension) => name.endsWith(extension)) ? [path] : [];
  });
}

function isDirectionControl(code: number): boolean {
  return (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
}

describe("BUG-031: frontend source text", () => {
  it("holds no raw text-direction control character", () => {
    const files = FOLDERS.flatMap((folder) => textFiles(join(FRONTEND, folder)));
    expect(files.length).toBeGreaterThan(20);
    const found = files.filter((file) => {
      const text = readFileSync(file, "utf8");
      for (let i = 0; i < text.length; i++) {
        if (isDirectionControl(text.charCodeAt(i))) {
          return true;
        }
      }
      return false;
    });
    expect(found).toEqual([]);
  });
});
