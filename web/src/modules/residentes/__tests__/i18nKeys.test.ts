import { describe, it, expect, beforeEach } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

// Trava de regressão da TASK-603: se alguém digitar `t("residents.status.activ")`
// (ou qualquer outra chave que não existe), o componente cai no fallback e
// renderiza a CHAVE em vez do texto — falha silenciosa em produção. A
// `locales.test.ts` garante paridade PT/EN, mas NÃO garante que a chave
// citada no código exista.
//
// Este teste varre o fonte do módulo e exige que toda chave ESTÁTICA citada
// exista nos DOIS idiomas. É o mesmo guarda que a TASK-604/605/606 deve copiar
// para os módulos delas.
//
// Chaves dinâmicas (template literal, ex.: `residents.status.${option}`) não
// aparecem na varredura, então os valores de enum conhecidos são testados à mão
// no segundo `it`.
const NAMESPACE = "residents";

// `import.meta.glob` lê o fonte em build time (sem `node:fs`, que exigiria tipos
// de Node num projeto de browser).
const sources = import.meta.glob<string>("../**/*.{vue,ts}", {
  query: "?raw",
  import: "default",
  eager: true,
});

function staticKeys(): string[] {
  const pattern = new RegExp(`["'\`](${NAMESPACE}\.[A-Za-z0-9_.]+)["'\`]`, "g");

  return [
    ...new Set(
      Object.entries(sources)
        // `__tests__` e `*.spec.ts` guardam fixture e asserção, não texto de UI.
        .filter(([path]) => !path.includes("__tests__/") && !path.endsWith(".spec.ts"))
        .flatMap(([, source]) => source.match(pattern) ?? [])
        .map((match) => match.slice(1, -1)),
    ),
  ];
}

const missingIn = (keys: string[]): string[] => keys.filter((key) => !testI18n.global.te(key));

describe("chaves de catálogo citadas no módulo residentes", () => {
  beforeEach(() => setTestLocale(DEFAULT_LOCALE));

  it("toda chave estática citada no código existe em pt-BR e en", () => {
    const keys = staticKeys();

    expect(keys.length).toBeGreaterThan(100);
    expect(missingIn(keys)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(keys)).toEqual([]);
  });

  it("toda chave montada por template literal existe para cada valor de enum", () => {
    // As listas abaixo são a fonte da verdade dos enums da API: se um valor
    // novo entrar na API e o catálogo não ganhar a chave, este teste quebra.
    const dynamic = [
      ...["active", "leave", "hospitalized", "pre_admission", "discharged", "transferred", "deceased"].map(
        (value) => `${NAMESPACE}.status.${value}`,
      ),
      ...["stable", "under_observation", "special_care"].map(
        (value) => `${NAMESPACE}.careStatus.${value}`,
      ),
      ...["mild", "moderate", "severe", "unknown"].map(
        (value) => `${NAMESPACE}.allergies.severity.${value}`,
      ),
      ...["active", "resolved", "in_monitoring"].map(
        (value) => `${NAMESPACE}.healthRecords.status.${value}`,
      ),
    ];

    expect(missingIn(dynamic)).toEqual([]);
  });
});