import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { messages } from "../catalogs/pt-BR";

/**
 * Guarda contra chaves de i18n "cruas" na UI: qualquer chave literal usada em
 * `t()`/`te()` (ou em mapas `*Key: "namespace.key"`) precisa existir no
 * catálogo PT-BR. Sem isso, um erro de digitação aparece na tela como
 * `F.residentPlaceholder` em vez do texto traduzido.
 *
 * O teste de paridade (`locales.test.ts`) garante pt-BR × en; este garante
 * código × catálogo.
 */

function flatten(obj: unknown, prefix = "", out: string[] = []): string[] {
  if (obj && typeof obj === "object") {
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const full = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === "object") flatten(value, full, out);
      else out.push(full);
    }
  }
  return out;
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(full, out);
    else if (
      /\.(vue|ts)$/.test(entry.name) &&
      !/\.(test|spec)\.ts$/.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

const USAGE_PATTERNS = [
  // t("a.b"), $t('a.b'), te(`a.b`) — sem interpolação/template.
  /(?<![\w$])(?:\$t|t|te)\(\s*["'`]([A-Za-z0-9_.-]+)["'`]/g,
  // Mapas de chaves consumidos depois por t(key).
  /(?:labelKey|hintKey|crumbKey|subKey|titleKey|descriptionKey|placeholderKey):\s*["']([A-Za-z0-9_.-]+)["']/g,
];

describe("i18n used keys", () => {
  it("only references keys that exist in the PT-BR catalog", () => {
    const known = new Set(flatten(messages));
    const missing = new Map<string, Set<string>>();
    const root = path.resolve(process.cwd(), "src");

    for (const file of sourceFiles(root)) {
      if (file.includes(`${path.sep}i18n${path.sep}catalogs${path.sep}`)) {
        continue;
      }

      const source = fs.readFileSync(file, "utf8");
      for (const pattern of USAGE_PATTERNS) {
        pattern.lastIndex = 0;
        for (const match of source.matchAll(pattern)) {
          const key = match[1];
          // Só chaves de namespace; ignora falsos positivos como split(".").
          if (!key.includes(".")) continue;
          if (known.has(key)) continue;

          const relative = path.relative(process.cwd(), file);
          if (!missing.has(key)) missing.set(key, new Set());
          missing.get(key)!.add(relative);
        }
      }
    }

    const report = [...missing.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, files]) => `${key} (${[...files].join(", ")})`)
      .join("\n");

    expect(report, `Chaves inexistentes no catálogo PT-BR:\n${report}`).toBe("");
  });
});
