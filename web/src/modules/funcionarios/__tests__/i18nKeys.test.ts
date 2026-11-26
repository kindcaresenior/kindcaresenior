import { describe, it, expect, beforeEach } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

// Trava de regressão da TASK-605: uma chave digitada errada (`users.status.activ`)
// não quebra o build — o componente cai no fallback e renderiza a CHAVE em vez
// do texto. `locales.test.ts` garante paridade PT/EN, mas NÃO garante que a
// chave citada no código exista. Este teste varre o fonte do módulo e exige que
// toda chave ESTÁTICA exista nos DOIS idiomas.
//
// Chaves dinâmicas (template literal, ex.: `users.status.${status}`) não
// aparecem na varredura, então os valores de enum conhecidos são testados à mão
// no segundo `it`.
const NAMESPACE = "employees";

// `import.meta.glob` lê o fonte em build time (sem `node:fs`, que exigiria
// tipos de Node num projeto de browser).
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
        // `import.meta.glob` devolve o caminho relativo ao arquivo que chamou
        // (`./localeSwitch.test.ts`), então o filtro é por extensão: testes
        // guardam fixture e asserção, não texto de UI.
        .filter(([path]) => !/\.(test|spec)\.ts$/.test(path))
        .flatMap(([, source]) => source.match(pattern) ?? [])
        .map((match) => match.slice(1, -1)),
    ),
  ];
}

const missingIn = (keys: string[]): string[] => keys.filter((key) => !testI18n.global.te(key));

describe("chaves de catálogo citadas no módulo funcionarios", () => {
  beforeEach(() => setTestLocale(DEFAULT_LOCALE));

  it("toda chave estática citada no código existe em pt-BR e en", () => {
    const keys = staticKeys();

    expect(keys.length).toBeGreaterThan(40);
    expect(missingIn(keys)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(keys)).toEqual([]);
  });

  it("toda chave montada por template literal existe para cada valor de enum", () => {
    const dynamic = [
      ...["active", "inactive"].map((value) => `${NAMESPACE}.status.${value}`),
      ...["wing", "care_station"].map((value) => `${NAMESPACE}.wingType.${value}`),
    ];

    expect(missingIn(dynamic)).toEqual([]);
  });

  it("traduz o rótulo de status nos dois idiomas", () => {
    expect(testI18n.global.t("employees.status.active")).toBe("Ativo");
    expect(testI18n.global.t("employees.status.inactive")).toBe("Inativo");
    expect(testI18n.global.t("employees.wingType.wing")).toBe("Ala");
    expect(testI18n.global.t("employees.wingType.care_station")).toBe("Posto de Atendimento");

    setTestLocale("en");
    expect(testI18n.global.t("employees.status.active")).toBe("Active");
    expect(testI18n.global.t("employees.status.inactive")).toBe("Inactive");
    expect(testI18n.global.t("employees.wingType.care_station")).toBe("Care station");
  });
});