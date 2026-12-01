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
  return ALLOWLIST_FILES.includes(rel) || isTestFile(filepath) || rel.startsWith("i18n/catalogs/") || rel.endsWith("messages.ts") || rel.includes("test/setup.ts");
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
// ---------------------------------------------------------------------------
// Texto visível nos templates .vue (TASK-740). A varredura acima só olha
// strings entre aspas e pula linhas com `class=`, então um texto solto entre
// tags (ex.: `<span class="...">icone</span> Perfil de Acesso &amp; Papel`)
// passava. Aqui o template é lido como nós de texto entre tags.
// ---------------------------------------------------------------------------

// Tag de abertura ou fechamento; atributos entre aspas podem conter `>`.
const TEMPLATE_TAG = /<\/?[A-Za-z][^\s/>]*(?:"[^"]*"|'[^']*'|[^'">])*>/g;

// Textos que não são traduzidos: marcas e siglas/unidades universais.
const TEMPLATE_TEXT_ALLOWLIST = new Set([
  "KindCareSenior", // marca do produto
  "SeniorNutri", // marca do módulo de nutrição
  "SOS", // sigla universal do alerta de emergência
  "+ ml", // `+{{ ml }}ml`: unidade de medida
]);

// Débito conhecido: textos fixos que já existiam quando a varredura passou a
// ler os templates. Saem daqui na TASK-743. Um texto novo nunca entra nesta lista.
const KNOWN_TEMPLATE_LITERALS: Record<string, string[]> = {
  "modules/medications/views/MedicationsView.vue": ["Próximas Horas"],
  "modules/medications/views/MedicationsHubView.vue": ["Pendentes Hoje", "alertas", "Fármacos Ativos"],
};

function findTemplateTextLiterals(source: string): { line: number; text: string }[] {
  const root = /<template>([\s\S]*)<\/template>/.exec(source);
  if (!root) return [];

  // Apagar trechos trocando cada caractere por espaço mantém o número da linha.
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  const template = (blank(source.slice(0, root.index + "<template>".length)) + root[1])
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\{\{[\s\S]*?\}\}/g, blank);

  const found: { line: number; text: string }[] = [];
  let previousTag: string | null = null;
  let position = 0;
  for (const tag of template.matchAll(TEMPLATE_TAG)) {
    const raw = template.slice(position, tag.index);
    // O nome do ícone dentro de um elemento material-symbols não é texto.
    const isIcon = previousTag !== null && /^<[A-Za-z]/.test(previousTag) && previousTag.includes("material-symbols");
    const text = raw.replace(/&[a-z]+;|&#\d+;/g, " ").split(/\s+/).filter(Boolean).join(" ");
    if (previousTag !== null && !isIcon && /[A-Za-zÀ-ÿ]{2,}/.test(text)) {
      const leading = raw.length - raw.trimStart().length;
      found.push({ line: template.slice(0, position + leading).split("\n").length, text });
    }
    previousTag = tag[0];
    position = tag.index + tag[0].length;
  }
  return found;
}

function findVueTemplateLiterals(): { file: string; line: number; text: string }[] {
  const results: { file: string; line: number; text: string }[] = [];
  function scanDir(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && entry.name !== ".git") scanDir(fullPath);
      } else if (entry.isFile() && extname(entry.name) === ".vue" && !shouldIgnoreFile(fullPath)) {
        const file = relative(SRC_ROOT, fullPath);
        for (const literal of findTemplateTextLiterals(readFileSync(fullPath, "utf-8"))) {
          if (!TEMPLATE_TEXT_ALLOWLIST.has(literal.text)) results.push({ file, ...literal });
        }
      }
    }
  }
  scanDir(SRC_ROOT);
  return results;
}

describe("Guardrail: texto visível nos templates .vue", () => {
  it("acusa o título antigo escrito depois de um ícone na mesma linha", () => {
    const source = `<template>
  <h2 class="headline-sm">
    <span class="material-symbols-outlined">admin_panel_settings</span> Perfil de Acesso &amp; Papel
  </h2>
</template>`;

    expect(findTemplateTextLiterals(source)).toEqual([{ line: 3, text: "Perfil de Acesso Papel" }]);
  });

  it("aceita o mesmo trecho com o título vindo de t()", () => {
    const source = `<template>
  <h2 class="headline-sm">
    <span class="material-symbols-outlined">admin_panel_settings</span> {{ t("users.form.accessProfile") }}
  </h2>
</template>`;

    expect(findTemplateTextLiterals(source)).toEqual([]);
  });

  it("ignora atributos com `>`, comentários e o bloco de script", () => {
    const source = `<script setup lang="ts">
const label = "fora do template";
</script>
<template>
  <!-- Comentário com texto -->
  <p v-if="items.length > 0" :title="t('a.b')">{{ count > 1 ? t("x") : t("y") }}</p>
</template>`;

    expect(findTemplateTextLiterals(source)).toEqual([]);
  });

  it("não tem texto fixo novo nos templates", () => {
    const literals = findVueTemplateLiterals();
    const isKnown = (literal: { file: string; text: string }) =>
      KNOWN_TEMPLATE_LITERALS[literal.file]?.includes(literal.text) ?? false;

    const unexpected = literals.filter((literal) => !isKnown(literal));
    expect(unexpected.map((l) => `${l.file}:${l.line} → ${l.text}`)).toEqual([]);

    // Quando um texto conhecido sai do template, ele precisa sair da lista também.
    const stale = Object.entries(KNOWN_TEMPLATE_LITERALS).flatMap(([file, texts]) =>
      texts.filter((text) => !literals.some((l) => l.file === file && l.text === text)).map((text) => `${file} → ${text}`),
    );
    expect(stale).toEqual([]);
  });
});
