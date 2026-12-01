import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "fs";
import { join, relative, extname, dirname } from "path";
import { fileURLToPath } from "url";
import * as ts from "typescript";
import { parse as parseSfc } from "@vue/compiler-sfc";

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

// Atributo estático (TASK-745): precedido de espaço, então `:title`,
// `v-bind:title` e `@click` ficam de fora; o valor de um binding é código.
const STATIC_ATTRIBUTE = /(?<=\s)([A-Za-z][\w-]*)=(?:"([^"]*)"|'([^']*)')/g;

// Atributos e props que mostram texto ao usuário ou ao leitor de tela, em
// kebab-case (`emptyMessage` e `empty-message` são o mesmo prop).
const TEXT_ATTRIBUTES = new Set([
  "placeholder",
  "title",
  "alt",
  "aria-label",
  "aria-description",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "label",
  "hint",
  "caption",
  "subtitle",
  "description",
  "message",
  "error",
  "empty-message",
  "empty-text",
  "link-label",
  "confirm-text",
  "cancel-text",
]);

const toKebabCase = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const normalizeText = (raw: string) =>
  raw.replace(/&[a-z]+;|&#\d+;/g, " ").split(/\s+/).filter(Boolean).join(" ");
const hasWord = (text: string) => /[A-Za-zÀ-ÿ]{2,}/.test(text);
// Num atributo, um exemplo de formato sem letras também é texto regional
// (`"(11) 90000-0000"`). Valor vazio (`alt=""`) e máscara pura (`"0"`,
// `"00:00"`) não são.
const isAttributeText = (text: string) => hasWord(text) || /[()/-]/.test(text);

// Textos que não são traduzidos: marcas e siglas/unidades universais.
const TEMPLATE_TEXT_ALLOWLIST = new Set([
  "KindCareSenior", // marca do produto
  "SeniorNutri", // marca do módulo de nutrição
  "SOS", // sigla universal do alerta de emergência
  "+ ml", // `+{{ ml }}ml`: unidade de medida
]);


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
    const text = normalizeText(raw);
    if (previousTag !== null && !isIcon && hasWord(text)) {
      const leading = raw.length - raw.trimStart().length;
      found.push({ line: template.slice(0, position + leading).split("\n").length, text });
    }
    if (/^<[A-Za-z]/.test(tag[0])) {
      for (const attribute of tag[0].matchAll(STATIC_ATTRIBUTE)) {
        if (!TEXT_ATTRIBUTES.has(toKebabCase(attribute[1]))) continue;
        const value = normalizeText(attribute[2] ?? attribute[3] ?? "");
        if (!isAttributeText(value)) continue;
        found.push({ line: template.slice(0, tag.index + attribute.index).split("\n").length, text: value });
      }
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

  it("acusa atributos estáticos com texto (TASK-745)", () => {
    const source = `<template>
  <nav aria-label="Trilha de navegação">
    <AppTextField
      label="Telefone"
      placeholder="(11) 90000-0000"
      emptyMessage="Nada aqui"
    />
  </nav>
</template>`;

    expect(findTemplateTextLiterals(source)).toEqual([
      { line: 2, text: "Trilha de navegação" },
      { line: 4, text: "Telefone" },
      { line: 5, text: "(11) 90000-0000" },
      { line: 6, text: "Nada aqui" },
    ]);
  });

  it("aceita bindings, valor vazio, máscaras e atributos técnicos", () => {
    const source = `<template>
  <nav :aria-label="t('a.b')" v-bind:title="t('c.d')" class="flex items-center" data-test="nav-test">
    <img src="/logo.png" alt="" />
    <input placeholder="00:00" type="text" autocomplete="tel-national" />
    <AppTextField :placeholder="t('e.f')" icon="call" />
  </nav>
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

  it("não tem texto fixo nos templates", () => {
    const literals = findVueTemplateLiterals();
    expect(literals.map((l) => `${l.file}:${l.line} → ${l.text}`)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Texto fixo no <script> dos .vue e nos .ts (TASK-746). A varredura linha a
// linha só acusa strings com 8+ caracteres e pula `return`, `throw`, `case`
// e chamadas de método. Aqui os literais vêm do parser do TypeScript (o
// <script> dos .vue sai do @vue/compiler-sfc), então comentários e regex
// nunca viram string por engano.
// ---------------------------------------------------------------------------

type ScriptRule = "accent-or-words" | "displayed-list" | "portuguese-comparison" | "placeholder";
interface ScriptLiteral {
  file: string;
  line: number;
  rule: ScriptRule;
  text: string;
}

const ACCENT = /[À-ÿ]/;
// Duas ou mais palavras de 3+ letras, separadas por espaço: `snake_case`
// (`"restaurant_menu"`) é uma palavra só.
const hasSeveralWords = (text: string) =>
  text.trim().split(/\s+/).filter((word) => /[A-Za-zÀ-ÿ]{3,}/.test(word)).length >= 2;
const PLACEHOLDER = /\b(?:AJUSTAR|TODO|FIXME)\b|lorem|xxx/i;

// Valores técnicos: chave ou prefixo de chave de catálogo, URL, caminho ou
// query string, seletor, MIME, fuso, nome de classe PHP e listas de classes
// CSS (todas as palavras em minúsculas, alguma com `-` ou `:`).
function isTechnicalValue(text: string): boolean {
  const value = text.trim();
  const tokens = value.split(/\s+/);
  return (
    /^[\w-]+(?:\.[\w-]*)+$/.test(value) ||
    /^(?:https?:|mailto:|tel:|\/|\.\/|@\/|\?)/.test(value) ||
    /[[\]#>]|^[.:]/.test(value) ||
    /^[a-z]+\/[\w.+-]+$/.test(value) ||
    /^[A-Z][A-Za-z]+\/[A-Za-z_]+$/.test(value) ||
    value.includes("\\") ||
    (tokens.every((token) => /^[a-z0-9:!\[\]/.%_-]+$/.test(token)) && tokens.some((token) => /[-:]/.test(token)))
  );
}

// Chamadas cujo argumento é texto técnico ou não chega à tela.
function isInIgnoredCall(node: ts.Node): boolean {
  for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
    if (ts.isNewExpression(current) && current.expression.getText() === "Error") return true;
    if (ts.isCallExpression(current)) {
      const callee = current.expression.getText();
      if (/^console\.|querySelector|^Intl\.|^RegExp$|^CSS\./.test(callee)) return true;
    }
    if (ts.isNewExpression(current) && /^(?:Intl\.|RegExp$)/.test(current.expression.getText())) return true;
    if (ts.isStatement(current)) break;
  }
  return false;
}

function isComparisonOperand(node: ts.Node): boolean {
  const parent = node.parent;
  if (ts.isBinaryExpression(parent)) {
    const kind = parent.operatorToken.kind;
    return kind === ts.SyntaxKind.EqualsEqualsEqualsToken || kind === ts.SyntaxKind.ExclamationEqualsEqualsToken;
  }
  if (ts.isCaseClause(parent)) return parent.expression === node;
  if (ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression)) {
    return parent.expression.name.text === "includes" && parent.arguments.includes(node as ts.Expression);
  }
  return false;
}

// Nome do `const NOME = [ ... ]` que contém o literal diretamente.
function displayedListName(node: ts.Node, template: string, exported: (decl: ts.VariableDeclaration) => boolean): string | null {
  let array = node.parent;
  if (!ts.isArrayLiteralExpression(array)) return null;
  let holder: ts.Node = array.parent;
  while (ts.isAsExpression(holder) || ts.isSatisfiesExpression(holder) || ts.isParenthesizedExpression(holder)) holder = holder.parent;
  if (!ts.isVariableDeclaration(holder) || !ts.isIdentifier(holder.name)) return null;
  const name = holder.name.text;
  const usedInTemplate = new RegExp(`\\b${name}\\b`).test(template);
  return usedInTemplate || exported(holder) ? name : null;
}

function findScriptTextLiterals(source: string, file: string, template = ""): Omit<ScriptLiteral, "file">[] {
  const found: Omit<ScriptLiteral, "file">[] = [];
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const exported = (decl: ts.VariableDeclaration) => {
    const statement = decl.parent?.parent;
    return !!statement && ts.isVariableStatement(statement) &&
      !!statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
  };

  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isLiteralTypeNode(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const text = node.text;
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      const parent = node.parent;
      const isPropertyName = (ts.isPropertyAssignment(parent) && parent.name === node) || ts.isElementAccessExpression(parent);
      if (text.trim() && !isPropertyName) {
        if (PLACEHOLDER.test(text)) {
          found.push({ line, rule: "placeholder", text });
        } else if (isComparisonOperand(node)) {
          if (ACCENT.test(text) || /\S\s+\S/.test(text.trim())) found.push({ line, rule: "portuguese-comparison", text });
        } else if (displayedListName(node, template, exported) && /^[A-ZÀ-Ý]/.test(text) && text.length >= 3 && !isTechnicalValue(text)) {
          found.push({ line, rule: "displayed-list", text });
        } else if ((ACCENT.test(text) || hasSeveralWords(text)) && !isTechnicalValue(text) && !isInIgnoredCall(node)) {
          const labelKey = ts.isPropertyAssignment(parent) && parent.name.getText(sourceFile) === "labelKey";
          if (!labelKey) found.push({ line, rule: "accent-or-words", text });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function findProjectScriptLiterals(): ScriptLiteral[] {
  const results: ScriptLiteral[] = [];
  function scanDir(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && entry.name !== ".git") scanDir(fullPath);
        continue;
      }
      const ext = extname(entry.name);
      if (!entry.isFile() || (ext !== ".vue" && ext !== ".ts") || shouldIgnoreFile(fullPath)) continue;
      const file = relative(SRC_ROOT, fullPath);
      const content = readFileSync(fullPath, "utf-8");
      if (ext === ".ts") {
        for (const literal of findScriptTextLiterals(content, file)) results.push({ file, ...literal });
        continue;
      }
      const { descriptor } = parseSfc(content, { filename: file });
      const template = descriptor.template?.content ?? "";
      for (const block of [descriptor.script, descriptor.scriptSetup]) {
        if (!block) continue;
        const offset = block.loc.start.line - 1;
        for (const literal of findScriptTextLiterals(block.content, file, template)) {
          results.push({ file, ...literal, line: literal.line + offset });
        }
      }
    }
  }
  scanDir(SRC_ROOT);
  return results;
}

// Exceções da varredura de script. Cada uma diz por que o texto fica e o que a
// resolve; quando o texto some do arquivo, a exceção precisa sair também.
interface ScriptTextException {
  file: string;
  texts: string[];
  reason: string;
  resolves: string;
}

const SCRIPT_TEXT_EXCEPTIONS: ScriptTextException[] = [
  {
    file: "i18n/index.ts",
    texts: ["Português (BR)"],
    reason: "Nome do idioma escrito no próprio idioma; não se traduz.",
    resolves: "Permanente.",
  },
  {
    file: "modules/residentes/views/sections/AllergiesSection.vue",
    texts: ["Dipirona", "Penicilina", "Amendoim", "Leite", "Glúten", "Pólen", "Látex", "Frutos do mar"],
    reason: "Sugestões do campo de alergia: são o dado gravado no prontuário, não rótulo.",
    resolves: "Decisão pendente — relatório da TASK-744, seção 3.1.",
  },
  {
    file: "modules/residentes/views/sections/HealthRecordsSection.vue",
    texts: ["coraç", "demên"],
    reason: "Heurística de ícone por trecho do texto livre da condição.",
    resolves: "Decisão pendente — relatório da TASK-744, seção 3.2.",
  },
  {
    file: "modules/funcionarios/domain.ts",
    texts: ["enfermeiro chefe", "cuidador sênior"],
    reason: "Cor do selo escolhida pelo nome do cargo, texto livre da API.",
    resolves: "Decisão pendente — relatório da TASK-744, seção 3.3.",
  },
  {
    file: "modules/landing/views/LandingView.vue",
    texts: ["<AJUSTAR: URL do repositório no GitHub>"],
    reason: "URL do repositório ainda não definida.",
    resolves: "Decisão de produto — relatório da TASK-744, seção 5.",
  },
];

function compareWithExceptions(literals: ScriptLiteral[], exceptions: ScriptTextException[]) {
  const isException = (literal: ScriptLiteral) =>
    exceptions.some((exception) => exception.file === literal.file && exception.texts.includes(literal.text));
  const unexpected = literals
    .filter((literal) => !isException(literal))
    .map((l) => `${l.file}:${l.line} [${l.rule}] → ${l.text}`);
  const stale = exceptions.flatMap((exception) =>
    exception.texts
      .filter((text) => !literals.some((l) => l.file === exception.file && l.text === text))
      .map((text) => `${exception.file} → ${text}`),
  );
  return { unexpected, stale };
}

const rulesOf = (source: string, template = "") =>
  findScriptTextLiterals(source, "exemplo.ts", template).map((l) => [l.rule, l.text]);

describe("Guardrail: texto fixo no script e nos .ts (TASK-746)", () => {
  it("regra 2: acusa texto com acento ou várias palavras e ignora valores técnicos", () => {
    const source = `
const message = "Salvar alterações";
const answer = "Não";
const key = "medications.hub.title";
const classes = "text-primary bg-white";
const zone = "America/Sao_Paulo";
throw new Error("Resident changed");
`;

    expect(rulesOf(source)).toEqual([
      ["accent-or-words", "Salvar alterações"],
      ["accent-or-words", "Não"],
    ]);
  });

  it("regra 3: acusa a lista exibida no template, não a que fica só no script", () => {
    const source = "const options = [\"Ativo\", \"Inativo\"];";

    expect(rulesOf(source, "<option v-for=\"o in options\">{{ o }}</option>")).toEqual([
      ["displayed-list", "Ativo"],
      ["displayed-list", "Inativo"],
    ]);
    expect(rulesOf(source, "<p>{{ t(\"a.b\") }}</p>")).toEqual([]);
  });

  it("regra 4: acusa comparação com texto em português e aceita enums da API", () => {
    const source = `
switch (name) {
  case "cuidador sênior":
  case "administered":
    break;
}
const heart = lower.includes("demên");
const active = status === "active";
`;

    expect(rulesOf(source)).toEqual([
      ["portuguese-comparison", "cuidador sênior"],
      ["portuguese-comparison", "demên"],
    ]);
  });

  it("regra 6: acusa texto provisório em literal, não em comentário", () => {
    const source = `
// TODO revisar
const url = "TODO: texto";
`;

    expect(rulesOf(source)).toEqual([["placeholder", "TODO: texto"]]);
  });

  it("não confunde uma regex com aspas com o início de uma string", () => {
    const source = `
const quote = /['"]/;
const label = "Olá mundo";
`;

    expect(findScriptTextLiterals(source, "exemplo.ts")).toEqual([
      { line: 3, rule: "accent-or-words", text: "Olá mundo" },
    ]);
  });

  it("falha com exceção que sobrou depois que o texto saiu do arquivo", () => {
    const literals: ScriptLiteral[] = [{ file: "a.ts", line: 1, rule: "accent-or-words", text: "Olá" }];
    const exceptions = [{ file: "a.ts", texts: ["Olá", "Tchau"], reason: "teste", resolves: "teste" }];

    expect(compareWithExceptions(literals, exceptions)).toEqual({ unexpected: [], stale: ["a.ts → Tchau"] });
  });

  it("não tem texto fixo novo no script e nos .ts", () => {
    const { unexpected, stale } = compareWithExceptions(findProjectScriptLiterals(), SCRIPT_TEXT_EXCEPTIONS);

    expect(unexpected).toEqual([]);
    expect(stale).toEqual([]);
  });
});
