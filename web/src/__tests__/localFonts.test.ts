import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const sourceRoot = resolve(currentDirectory, "..");
const stylesheet = readFileSync(resolve(sourceRoot, "style.css"), "utf8");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(vue|ts|tsx|css|html)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name) ? [path] : [];
  });
}

describe("locally served fonts", () => {
  it("loads every font face from bundled assets", () => {
    expect(stylesheet).not.toMatch(/@import\s+url\(/i);

    const fontFaces = stylesheet.match(/@font-face\s*\{[^}]*\}/gs) ?? [];
    expect(fontFaces).toHaveLength(5);
    for (const fontFace of fontFaces) {
      expect(fontFace).toContain("font-display: swap");
      expect(fontFace).toMatch(/src:\s*url\("\.\/assets\/fonts\/[^"]+\.woff2"\)/);
    }

    for (const fontFace of fontFaces) {
      const path = fontFace.match(/src:\s*url\("([^"]+)"\)/)?.[1];
      expect(path).toBeDefined();
      expect(existsSync(resolve(sourceRoot, path!))).toBe(true);
    }
    expect(stylesheet).toContain("font-family: \"Nunito Sans\"");
    expect(stylesheet).toContain("font-family: \"Material Symbols Outlined\"");
    expect(stylesheet).toContain("font-variation-settings: \"FILL\" 0, \"GRAD\" 0, \"opsz\" 24, \"wght\" 400");
  });

  it("does not reference remote font hosts in the app sources", () => {
    const hosts = ["fonts" + ".googleapis" + ".com", "fonts" + ".gstatic" + ".com"];
    const files = [resolve(sourceRoot, "../index.html"), ...sourceFiles(sourceRoot)];
    for (const file of files) {
      const contents = readFileSync(file, "utf8");
      for (const host of hosts) expect(contents, file).not.toContain(host);
    }
  });
});
