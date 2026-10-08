import { describe, it, expect, beforeEach } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

// Trava de regressão da TASK-603/604: se alguém digitar
// `t("nutrition.dashboard.titel")`, o componente cai no fallback e renderiza
// a CHAVE — falha silenciosa em produção. A `locales.test.ts` garante paridade
// PT/EN, mas NÃO garante que a chave citada no código exista.
//
// Não há chaves dinâmicas por enum neste módulo (`incident_type` é string
// livre da API e exibe o valor cru), então só a varredura estática se aplica.

// `import.meta.glob` lê o fonte em build time (sem `node:fs`, que exigiria
// tipos de Node num projeto de browser).
const sources = import.meta.glob<string>("../**/*.{vue,ts}", {
  query: "?raw",
  import: "default",
  eager: true,
});

function staticKeys(): string[] {
  // Exige `nutrition.<ns>.<chave>`: assim nome de rota ("nutrition-dashboard"),
  // id de store ("nutritionDashboard") e texto solto em comentário não entram.
  const pattern =
    /["'`](nutrition\.[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)["'`]/g;

  return [
    ...new Set(
      Object.entries(sources)
        .filter(([path]) => !path.includes("__tests__/"))
        .flatMap(([, source]) => source.match(pattern) ?? [])
        .map((match) => match.slice(1, -1)),
    ),
  ];
}

const missingIn = (keys: string[]): string[] =>
  keys.filter((key) => !testI18n.global.te(key));

describe("chaves de catálogo citadas no módulo nutrition", () => {
  beforeEach(() => setTestLocale(DEFAULT_LOCALE));

  it("toda chave estática citada no código existe em pt-BR e en", () => {
    const keys = staticKeys();

    expect(keys.length).toBeGreaterThan(20);
    expect(missingIn(keys)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(keys)).toEqual([]);
  });
});
