// Guarda-corpo da TASK-600: é isto que torna "adicionar outro idioma"
// previsível. Sem este teste, um idioma poderia ficar incompleto e ninguém
// perceberia até a tela quebrar em produção.
import { describe, expect, it } from "vitest";
import { messages as en } from "@/i18n/catalogs/en";
import { messages as ptBR } from "@/i18n/catalogs/pt-BR";

// Listas (ex.: passos do guia) contam item a item: "a.b.0", "a.b.1".
type Messages = { [key: string]: string | Messages | (string | Messages)[] };

// Achata o catálogo em "a.b.c" -> "texto", para comparar idiomas por chave.
function flatten(source: Messages | (string | Messages)[], prefix = ""): Map<string, string> {
  const flat = new Map<string, string>();

  for (const [key, value] of Object.entries(source)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      flat.set(path, value);
    } else {
      for (const [nested, text] of flatten(value, path)) {
        flat.set(nested, text);
      }
    }
  }

  return flat;
}

const ptBRFlat = flatten(ptBR as Messages);
const enFlat = flatten(en as Messages);

describe("paridade dos catálogos de idioma", () => {
  it("tem as mesmas chaves em pt-BR e en", () => {
    const onlyPtBR = [...ptBRFlat.keys()].filter((key) => !enFlat.has(key));
    const onlyEn = [...enFlat.keys()].filter((key) => !ptBRFlat.has(key));

    expect({ onlyPtBR, onlyEn }).toEqual({ onlyPtBR: [], onlyEn: [] });
  });

  it("não deixa nenhum texto vazio", () => {
    const empty = [...ptBRFlat.entries()]
      .filter(([, value]) => value.trim() === "")
      .map(([key]) => key);

    expect(empty).toEqual([]);
  });

  it("não deixa valor idêntico à chave (texto não traduzido)", () => {
    // Sinais típicos de "esqueci de traduzir": o valor é o próprio valor do
    // enum/chave da API (`nurse: "nurse"`, `care_status: "care_status"`).
    // Só compara o último segmento da chave, e ignora os casos legítimos em
    // que a tradução é igual ao nome do campo (`email: "Email"`, `cnpj: "CNPJ"`).
    const untranslated = [...ptBRFlat.entries()]
      .filter(([key, value]) => {
        const leaf = key.split(".").pop() ?? key;
        if (leaf === value) return true;
        return leaf.includes("_") && leaf.toLowerCase() === value.toLowerCase();
      })
      .map(([key]) => key);

    expect(untranslated).toEqual([]);
  });

  it("mantém as chaves de rótulo alinhadas ao valor em inglês da API", () => {
    // Valores do enum UserRole (ver AGENTS.md: a API é English-only).
    const expected = ["admin", "caregiver", "familiar", "nurse"];

    for (const role of expected) {
      expect(ptBRFlat.has(`common.roles.${role}`)).toBe(true);
      expect(enFlat.has(`common.roles.${role}`)).toBe(true);
    }
  });
});
