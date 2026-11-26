import { describe, it, expect, beforeEach } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

// Trava de regressão da TASK-604 (mesma regra da TASK-603, copiada para cá):
// se alguém digitar `t("medications.pharmacy.titel")`, o componente cai no
// fallback e renderiza a CHAVE — falha silenciosa em produção. A
// `locales.test.ts` garante paridade PT/EN, mas NÃO garante que a chave citada
// no código exista.
//
// Chaves dinâmicas (template literal, ex.: `medications.route.${v}`) não
// aparecem na varredura, então os valores de enum conhecidos são testados à mão
// no segundo `it`.
const NAMESPACE = "medications";

// `import.meta.glob` lê o fonte em build time (sem `node:fs`, que exigiria tipos
// de Node num projeto de browser).
const sources = import.meta.glob<string>("../**/*.{vue,ts}", {
  query: "?raw",
  import: "default",
  eager: true,
});

function staticKeys(): string[] {
  // Exige `medications.<ns>.<chave>`: assim nome de rota ("medications-hub"), id
  // de store ("medicationsModule") e texto solto no comentário não entram.
  // Exige `medications.<ns>.<chave>`: nome de rota ("medications-hub"), id de
  // store ("medicationsModule") e classe CSS não entram na varredura.
  const pattern =
    /["'`](medications\.[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)["'`]/g;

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

describe("chaves de catálogo citadas no módulo medications", () => {
  beforeEach(() => setTestLocale(DEFAULT_LOCALE));

  it("toda chave estática citada no código existe em pt-BR e en", () => {
    const keys = staticKeys();

    expect(keys.length).toBeGreaterThan(150);
    expect(missingIn(keys)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(keys)).toEqual([]);
  });

  it("toda chave montada por template literal existe para cada valor de enum", () => {
    // Fonte da verdade = enums da API (`MedicationForm`, `MedicationSchedule`,
    // `PrescriptionRoute`, `PrescriptionType`, `StockLevel`, ...). Se um valor
    // novo entrar na API e o catálogo não ganhar a chave, este teste quebra.
    const dynamic = [
      // MedicationForm::values()
      ...["oral", "injectable", "topical", "other"].map(
        (value) => `${NAMESPACE}.medicationForm.${value}`,
      ),
      // MedicationSchedule::status
      ...["pending", "administered", "late", "cancelled"].map(
        (value) => `${NAMESPACE}.scheduleStatus.${value}`,
      ),
      // PrescriptionRoute::values()
      ...[
        "oral",
        "ophthalmic",
        "topical",
        "inhalation",
        "nasal",
        "intravenous",
        "intramuscular",
        "subcutaneous",
        "intradermal",
        "sublingual",
        "buccal",
        "otic",
        "rectal",
        "vaginal",
        "transdermal",
        "other",
      ].map((value) => `${NAMESPACE}.route.${value}`),
      // MedicationStatus
      ...["active", "inactive", "discontinued"].map(
        (value) => `${NAMESPACE}.medicationStatus.${value}`,
      ),
      // StockLevel
      ...["regular", "low", "out"].map(
        (value) => `${NAMESPACE}.pharmacy.level${value[0].toUpperCase()}${value.slice(1)}`,
      ),
    ];

    expect(missingIn(dynamic)).toEqual([]);
  });
});