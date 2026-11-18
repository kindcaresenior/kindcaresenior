import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "fs";
import { join, relative, extname, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SRC_ROOT = join(__dirname, "..");

const ALLOWLIST_FILES = [
  "shared/errors.ts",
  "shared/stores/main.ts",
  "test/literal-scan.test.ts",
];

function isTestFile(filepath: string): boolean {
  return filepath.includes("__tests__") || filepath.includes("/tests/") || filepath.endsWith(".test.ts") || filepath.endsWith(".spec.ts");
}

const ALLOWLIST_PATTERNS = [
  // Vue template directives and attributes
  /:(?:class|style|href|src|alt|title|aria-[a-z-]+|v-[a-z-]+|@[a-z-]+)/,
  // class attribute
  /class=("|')[^"']*?\1/,
  // autocomplete attribute: tokens do HTML (ex.: "tel-area-code tel-local"), não texto da UI
  /autocomplete=("|')[^"']*?\1/,
  // :class binding with string literal or array
  /:class=("|')/,
  // style attribute
  /style=("|')[^"']*?\1/,
  // Vue interpolation with t()/te()/d()/n()
  /\{\{\s*(?:t|te|d|n)\(/,
  // Import/export statements
  /^import\s+/m,
  /^export\s+/m,
  // Type definitions
  /^type\s+/m,
  /^interface\s+/m,
  // Comments
  /\/\/.*/,
  /\/\*[\s\S]*?\*\//,
  // Console/debug
  /console\.(log|warn|error|debug)/,
  // vite-env
  /declare\s+module/,
  // Regex patterns
  /RegExp\(/,
  // Empty strings
  /^["']["']$/,
  // Key mappings
  /^const\s+\w+\s*=\s*\{/m,
  /^\s+\w+:\s*\{/m,
  // Test files
  /__tests__/,
  /\.test\./,
  /\.spec\./,
  // Ternary operators with CSS classes or styles
  /\?\s*["'][^"']*["']\s*:/,
  /:\s*["'][^"']*["']\s*(?:\)|$|,)/,
  // Lines containing only ternary expressions with CSS classes
  /^\s*\?\s*["']/m,
  /^\s*:\s*["']/m,
  // Standalone CSS class strings in arrays/objects (common in :class="[...]")
  /^\s*["'][a-z0-9-]+(?:\s+[a-z0-9-]+)*["']\s*,?\s*$/m,
  // Common code patterns
  /^\s*}\s*(?:from|import)/m,
  /^\s*}\s*;/m,
  /^\s*\(\s*[\w$]+\s*\)\s*=>/m,
  /^\s*(?:const|let|var)\s+\w+\s*=/m,
  /return\s+/m,
  /throw\s+/m,
  /if\s*\(/m,
  /for\s*\(/m,
  /while\s*\(/m,
  /switch\s*\(/m,
  /case\s+/m,
  /catch\s*\(/m,
  /await\s+/m,
  /\.\w+\s*\(/m,
  /\.\w+\s*=/m,
  /\[\s*\w+\s*\]/m,
];

function shouldIgnoreFile(filepath: string): boolean {
  const rel = relative(SRC_ROOT, filepath);
  return ALLOWLIST_FILES.includes(rel) || isTestFile(filepath) || rel.includes("/i18n/catalogs/") || rel.endsWith("messages.ts") || rel.includes("test/setup.ts");
}

function shouldIgnoreLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  
  for (const pattern of ALLOWLIST_PATTERNS) {
    if (pattern.test(line)) return true;
  }
  
  return false;
}

function findVisibleLiterals(): { file: string; line: number; content: string }[] {
  const results: { file: string; line: number; content: string }[] = [];
  
  function scanDir(dir: string) {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && entry.name !== ".git") {
          scanDir(fullPath);
        }
      } else if (entry.isFile()) {
        const ext = extname(entry.name);
        if (ext === ".vue" || ext === ".ts" || ext === ".tsx") {
          if (shouldIgnoreFile(fullPath)) continue;
          const content = readFileSync(fullPath, "utf-8");
          const lines = content.split("\n");
          lines.forEach((line: string, idx: number) => {
            if (!shouldIgnoreLine(line)) {
              // Look for quoted strings that look like user-visible text
              // Must be a reasonably long string with spaces or accented chars
              const textMatches = line.match(/("|')([^"']{8,})[^"']*?(?:[áéíóúãõçàâêôûüÁÉÍÓÚÃÕÇÀÂÊÔÛÜ]|[a-z]{3,}\s+[a-z]{3,}|[A-Z][a-z]{2,}\s+[A-Z][a-z]{2,})[^"']*?\1/g);
              if (textMatches) {
                for (const match of textMatches) {
                  // Filter out code-like strings
                  if (!/^["'](?:true|false|null|undefined|\d+|[a-z_]+|[A-Z_]+)["']$/.test(match) &&
                      !match.includes("://") &&
                      !match.match(/^["']\w+["']$/)) {
                    results.push({
                      file: relative(SRC_ROOT, fullPath),
                      line: idx + 1,
                      content: line.trim(),
                    });
                  }
                }
              }
            }
          });
        }
      }
    }
  }
  
  scanDir(SRC_ROOT);
  return results;
}

describe("Guardrail: varredura de literais de texto visível", () => {
  it("não deve ter strings de texto visível fora dos catálogos i18n", () => {
    const literals = findVisibleLiterals();
    
    if (literals.length > 0) {
      const details = literals.map(l => `  ${l.file}:${l.line} → ${l.content}`).join("\n");
      throw new Error(
        `Encontrados ${literals.length} literais de texto visível fora dos catálogos i18n:\n${details}\n\n` +
        "Corrija movendo o texto para o catálogo apropriado (ex: modules/<feature>/messages.ts) " +
        "e usando t('chave') na view/store. Se for um falso positivo, adicione à allowlist em " +
        "src/test/literal-scan.test.ts com justificativa."
      );
    }
    
    expect(literals.length).toBe(0);
  });
});