import { describe, expect, it } from "vitest";
import { activityTitle, activityCategoryKey } from "@/modules/home/utils";
import type { DashboardActivity } from "@/modules/home/api";
import type { Translator } from "@/shared/errors";
import { messages } from "@/i18n/catalogs/pt-BR";

// Catalog-backed translator with the real keys loaded. The labels for the
// `models.*` keys are defined in `modules/home/messages.ts`; a model_type
// missing from that map must NOT leak as a raw class name.
const KNOWN_MODELS: Record<string, boolean> = {
  "App\\Models\\MedicationStockAlert": true,
  "App\\Models\\NutritionalPrescription": true,
  "App\\Models\\HydrationLog": true,
  "App\\Models\\MealIngestionLog": true,
};

const translator: Translator = {
  t: (key: string, named?: Record<string, string | number>) => {
    if (KNOWN_MODELS[key.split(".")[3] ?? ""]) {
      // return a friendly label rather than the class FQCN
      return key.includes("MedicationStockAlert")
        ? "Alerta de estoque"
        : "registro";
    }
    return named?.model ? `Acesso a ${named.model}` : key;
  },
  te: (key: string) => Boolean(KNOWN_MODELS[key.split(".")[3] ?? ""]),
};

/** Traduz com o catálogo PT-BR de verdade (para chaves que não são models). */
function catalogTranslator(): Translator {
  const valueAt = (key: string): unknown =>
    key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        messages,
      );

  return {
    t: (key, named) => {
      const value = valueAt(key);
      if (typeof value !== "string") return key;

      return Object.entries(named ?? {}).reduce(
        (text, [name, replacement]) => text.replace(`{${name}}`, String(replacement)),
        value,
      );
    },
    te: (key) => typeof valueAt(key) === "string",
  };
}

describe("activityTitle", () => {
  it("traz o rótulo amigável para MedicationStockAlert em vez do FQCN", () => {
    const item = {
      action: "view",
      model_type: "App\\Models\\MedicationStockAlert",
    } as DashboardActivity;

    const out = activityTitle(translator, item);
    expect(out).toBe("Acesso a Alerta de estoque");
    expect(out).not.toContain("App\\Models\\MedicationStockAlert");
  });

  it("traz o rótulo amigável para os modelos de nutrição", () => {
    for (const model of [
      "App\\Models\\NutritionalPrescription",
      "App\\Models\\HydrationLog",
      "App\\Models\\MealIngestionLog",
    ]) {
      const item = { action: "create", model_type: model } as DashboardActivity;
      const out = activityTitle(translator, item);
      expect(out).not.toContain("App\\Models\\");
    }
  });

  it("traduz a ação export dos relatórios sem vazar o valor da API", () => {
    const out = activityTitle(catalogTranslator(), {
      action: "export",
      model_type: "report",
    } as DashboardActivity);

    expect(out).toBe("Exportação de Relatório");
    expect(out).not.toContain("export");
  });

  it("classifica MedicationStockAlert como categoria medication", () => {
    expect(
      activityCategoryKey({ model_type: "App\\Models\\MedicationStockAlert" } as DashboardActivity),
    ).toBe("medication");
  });

  it("classifica os modelos de nutrição como categoria clinical", () => {
    for (const model of [
      "App\\Models\\NutritionalPrescription",
      "App\\Models\\HydrationLog",
      "App\\Models\\MealIngestionLog",
    ]) {
      expect(
        activityCategoryKey({ model_type: model } as DashboardActivity),
      ).toBe("clinical");
    }
  });
});
