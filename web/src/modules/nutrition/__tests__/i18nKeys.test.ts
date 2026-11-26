import { describe, it, expect, beforeEach } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";
import {
  ADMINISTRATION_ROUTES,
  DIET_TYPES,
  INCIDENT_TYPES,
  INGESTION_STATUSES,
  MEAL_TYPES,
  THICKENING_LEVELS,
} from "../constants";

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

// As chaves DINÂMICAS (`` `nutrition.kitchen.dietTypes.${v}` ``) não entram na
// varredura estática acima. Sem este teste, um valor novo de enum — ou um
// label esquecido — renderizaria a chave crua (ex.: "Mole" viraria
// "nutrition.kitchen.dietTypes.soft") em vez de quebrar o build. Cobre também
// os enums que o cartão do cuidador lê do catálogo `clinical`.
describe("rótulos de enum usados dinamicamente existem em pt-BR e en", () => {
  const ENUM_NAMESPACES: Array<
    [prefix: string, values: readonly string[]]
  > = [
    // KDS (TASK-308)
    ["nutrition.kitchen.dietTypes", DIET_TYPES],
    ["nutrition.kitchen.thickeningLevels", THICKENING_LEVELS],
    ["nutrition.kitchen.routes", ADMINISTRATION_ROUTES],
    ["nutrition.kitchen.mealType.types", MEAL_TYPES],
    // Registro do Cuidador (TASK-309)
    ["nutrition.caregiver.meal.ingestionStatuses", INGESTION_STATUSES],
    ["nutrition.caregiver.meal.incidents", INCIDENT_TYPES],
    // Reutilizados dinamicamente pelo CaregiverResidentCard (TASK-309)
    ["nutrition.clinical.dietTypes", DIET_TYPES],
    ["nutrition.clinical.thickeningLevels", THICKENING_LEVELS],
  ];

  const missingLabels = (locale: "pt-BR" | "en"): string[] => {
    setTestLocale(locale);
    const missing: string[] = [];
    for (const [prefix, values] of ENUM_NAMESPACES) {
      for (const value of values) {
        const key = `${prefix}.${value}`;
        const label = testI18n.global.t(key);
        // `t()` devolve a própria chave quando ausente; valor vazio é igual falha.
        if (!testI18n.global.te(key) || label === key || label === "") {
          missing.push(key);
        }
      }
    }
    return missing;
  };

  it("pt-BR tem rótulo para todos os valores dos enums do backend", () => {
    expect(missingLabels(DEFAULT_LOCALE)).toEqual([]);
  });

  it("en tem rótulo para todos os valores dos enums do backend", () => {
    expect(missingLabels("en")).toEqual([]);
  });
});
